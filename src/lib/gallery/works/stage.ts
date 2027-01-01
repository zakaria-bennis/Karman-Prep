/*
 * One sculpture's own place in the hall: loads its shapes, lights them with the hall around them, and lets go of all of
 * it again. The sculptures themselves are the scripts beside this file; index.ts says which study each belongs to.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  EqualStencilFunc,
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ReplaceStencilOp,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector4,
  type IUniform,
  type Object3D,
  type Texture,
} from "three";
import { CAST, HALO_FRAG, HALO_VERT, MOTE_FRAG, MOTE_VERT, VERT } from "./form";
import { BEHIND, MIDDLE, OPENING, emerge, swell, window_, type Framed } from "../emerge";
import { canvasShape } from "../still";
import { MADE, V, row, type Made, type Reel } from "./kit";
import { FRAG } from "./paint";
import { film, gives, shape, type Soft } from "./shapes";

type Uniforms = Record<string, IUniform>;
/** What of a sculpture's light the hall has to know too (paint.ts): its glow, the painting's light, where it stands. */
export const SEEN = [
  "uWell",
  "uGlowAt",
  "uGlowIs",
  "uGlowAt2",
  "uGlowIs2",
  "uPaneAt",
  "uPaneSun",
  "uPaneSky",
  "uDim",
  "uFit",
] as const;
/** The same for a bay with nothing in it. */
export const dark = (): Uniforms => ({
  uWell: { value: 0 },
  uDim: { value: 1 },
  uFit: { value: new Vector4(0, 0, 0, 1) },
  ...Object.fromEntries(
    SEEN.filter((k) => k.startsWith("uGlow") || k.startsWith("uPane")).map((k) => [
      k,
      { value: V(0, 0, 0) },
    ])
  ),
});

/** What the hall gives a stage. */
export interface Surroundings {
  small: boolean;
  /** The hour, the lamp and its shadows, and what the metal mirrors. */
  uniforms: Uniforms;
  /** A photograph of a material, shared by all. */
  skin: (name: string) => Texture;
  /** The picture's height in pixels. */
  tall: () => number;
  /** Resolves once the visitor stands. */
  calm: () => Promise<void>;
  signal: AbortSignal;
}

/** A sculpture that is ready to play. */
export interface Exhibit {
  /** Seconds until it has told its story. */
  long: number;
  /** After that its own play() goes on quietly; without this the story starts again. */
  once?: boolean;
  /** The moment its photograph is taken. */
  still?: number;
  /** How much of its glow reaches the wall. */
  wall?: number;
  /** How it sits in its frame while it is still a picture; FRAMED if it says nothing. */
  framed?: Framed;
  /** `t` seconds into the story, `all` since it came to life. */
  play: (t: number, day: number, all: number) => void;
}

export class Stage {
  readonly group = new Group();
  /** All of it that comes out of the frame: everything but the painted sky. */
  private front = new Group();
  /** What is painted in the sky but has a shape of its own: a moon, clouds. */
  private back = new Group();
  /** The still ends where this window does. */
  private window = new Mesh(
    new PlaneGeometry(...OPENING),
    new MeshBasicMaterial({
      side: DoubleSide,
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilZPass: ReplaceStencilOp,
    })
  );
  private inside: Material[] = [];
  private breath = 0;
  private canvas: BufferGeometry | null = null;
  /** What throws shadows. */
  readonly casters = new Group();
  readonly small: boolean;
  readonly shared: Uniforms;
  readonly dust: Uniforms;
  private pictures: Texture[] = [];
  private kept: { dispose(): void }[] = [];

  constructor(private around: Surroundings) {
    this.small = around.small;
    this.shared = {
      ...around.uniforms,
      ...dark(),
      uEyeAt: { value: V(0, 1.5, 5) },
      uTime: { value: 0 },
      uWater: { value: 0 },
      uKey: { value: 1 },
      uTrail: { value: 0 },
    };
    this.dust = this.motes();
    this.front.matrixAutoUpdate = this.back.matrixAutoUpdate = false;
    this.window.position.set(MIDDLE[0], MIDDLE[1], 0.02);
    this.window.renderOrder = -100;
    this.window.frustumCulled = false;
  }

  get tall() {
    return this.around.tall();
  }

  /** A shape; a phone gets the lighter one. */
  shape = async (name: string) => {
    const g = await shape(this.small ? `${name}-s` : name, this.around.signal);
    /* for whoever measures it (scripts/dev/museum/works/clip.py) */
    g.name = name;
    return g;
  };
  film = (name: string): Promise<Record<string, Reel>> => film(name, this.around.signal);
  picture = async (name: string): Promise<Texture> => {
    const t = await new TextureLoader().loadAsync(`/gallery/works/${name}`);
    t.anisotropy = 8;
    this.pictures.push(t);
    return t;
  };

  /** A photograph of a material, shared by all. */
  skin = (name: string) => this.around.skin(name);

  /** Something else to let go of with the sculpture. */
  keep<T extends { dispose(): void }>(thing: T): T {
    this.kept.push(thing);
    return thing;
  }

  private material(kind: string | Made, own: Uniforms = {}, defines: Record<string, unknown> = {}) {
    const k = typeof kind === "string" ? MADE[kind] : kind;
    return new ShaderMaterial({
      defines: { ...k.defines, ...defines },
      side: DoubleSide,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        ...this.shared,
        uMove: { value: new Matrix4() },
        uBase: { value: k.base },
        uDeep: { value: k.deep ?? k.base },
        uSpec: { value: V(1, 1, 1) },
        uRough: { value: new Vector2(...k.rough) },
        uBump: { value: k.bump },
        uGrain: { value: k.grain },
        uScale: { value: k.scale ?? 1 },
        uSkin: { value: k.skin ? this.around.skin(k.skin) : null },
        uEmber: { value: 0 },
        uGone: { value: 0 },
        ...own,
      },
    });
  }

  /** Sets the whole scene a little smaller and to the side, on the same floor. */
  fit(x: number, z: number, size: number) {
    this.shared.uFit.value.set(x, 0, z, size);
  }

  /** Stands a shape in the scene, and lets it throw a shadow. */
  put(
    geometry: BufferGeometry,
    kind: string | Made,
    {
      own,
      defines,
      casts = true,
    }: { own?: Uniforms; defines?: Record<string, unknown>; casts?: boolean } = {}
  ) {
    const m = new Mesh(geometry, this.material(kind, own, defines));
    m.frustumCulled = false;
    this.group.add(m);
    if (casts) {
      const c = new Mesh(
        geometry,
        new ShaderMaterial({
          defines: m.material.defines,
          uniforms: m.material.uniforms,
          vertexShader: VERT,
          fragmentShader: CAST,
          side: DoubleSide,
        })
      );
      c.frustumCulled = false;
      this.casters.add(c);
      m.userData.caster = c;
    }
    return m;
  }

  /** The painting's own canvas, filling the frame; its place on it is in `tone`. */
  pane(): BufferGeometry {
    const g = canvasShape();
    const { position, uv } = g.attributes;
    const tone = new Uint8Array(uv.count * 4).fill(255);
    const { x, y, z, w } = this.shared.uFit.value as Vector4;
    for (let i = 0; i < position.count; i++) {
      const [across, up, deep] = [position.getX(i), position.getY(i), position.getZ(i)];
      position.setXYZ(i, (across - x) / w, (up - y) / w, (deep - z) / w);
      tone[i * 4] = uv.getX(i) * 255;
      tone[i * 4 + 1] = uv.getY(i) * 255;
    }
    g.setAttribute("tone", new BufferAttribute(tone, 4));
    this.canvas = g;
    return g;
  }

  /** Something with bones: twelve numbers each, in `userData.bones`. If it gives as it moves, `userData.gives` takes how
   *  much there is of each of its shapes. */
  body(
    geometry: BufferGeometry,
    kind: string | Made,
    own: Uniforms = {},
    count = 16,
    defines: Record<string, unknown> = {}
  ) {
    const bones = { value: new Float32Array(count * 12) };
    const soft = geometry.userData.soft as Soft | undefined;
    const much = { value: new Float32Array((soft?.once ?? 0) * 8) };
    const pick = { value: new Int32Array(soft?.once ?? 0) };
    const m = this.put(geometry, kind, {
      own: {
        uBones: bones,
        ...(soft && {
          tSoft: { value: soft.picture },
          uSoft: much,
          uPick: pick,
          uRows: { value: soft.picture.image.height / soft.many / 2 },
        }),
        ...own,
      },
      defines: { SKIN: "", BONES: count * 3, ...(soft && { SOFT: soft.once }), ...defines },
    });
    m.userData.bones = bones.value;
    m.userData.gives = (each: ArrayLike<number>) => gives(soft!, each, pick.value, much.value);
    return m;
  }

  /** Someone dressed: what is hard of them, and the clothes they wear through a film. Gives what puts them into picture `f` of it. */
  person(
    parts: [BufferGeometry, string | Made, Uniforms?, Record<string, unknown>?][],
    bones: Reel,
    soft: Reel
  ) {
    const all = parts.map(
      ([g, kind, own, defines]) => this.body(g, kind, own, bones.dims[1], defines).userData
    );
    const worn = all.filter((_, i) => parts[i][0].userData.soft);
    const much = new Float32Array(soft.row);
    return (f: number) => {
      row(bones, f, all[0].bones);
      for (const m of all.slice(1)) m.bones.set(all[0].bones);
      row(soft, f, much);
      for (const m of worn) m.gives(much);
    };
  }

  /** A soft shine round something bright. */
  halo(size: number) {
    const m = new Mesh(
      new PlaneGeometry(size, size),
      new ShaderMaterial({
        uniforms: { uHalo: { value: V(0, 0, 0) } },
        vertexShader: HALO_VERT,
        fragmentShader: HALO_FRAG,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    );
    m.renderOrder = 5;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  /** The dust that rises as the picture comes to life. */
  private motes(): Uniforms {
    const n = 90;
    const g = new BufferGeometry();
    const seed = Float32Array.from({ length: n * 4 }, (_, i) => {
      const x = Math.sin(i * 91.7 + 4.1) * 43758.5;
      return x - Math.floor(x);
    });
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("seed", new BufferAttribute(seed, 4));
    const uniforms: Uniforms = {
      uClock: { value: 0 },
      uMuch: { value: 0 },
      uTall: { value: 900 },
      uFit: this.shared.uFit,
      uDay: this.shared.uDay,
    };
    const m = new Points(
      g,
      new ShaderMaterial({
        uniforms,
        vertexShader: MOTE_VERT,
        fragmentShader: MOTE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    this.group.add(m);
    return uniforms;
  }

  /** Between two pieces of long work: lets the page draw its next picture when this has gone on for a while, and waits
   *  out a visitor who is on the way. */
  async breathe() {
    if (performance.now() - this.breath < 5) return;
    await new Promise((on) => setTimeout(on));
    await this.around.calm();
    this.breath = performance.now();
  }

  /** This belongs to the painted sky: it does not come out of the frame. */
  behind<T extends Object3D>(o: T): T {
    this.back.add(o);
    return o;
  }

  /** Sends its pictures to the graphics card before anyone sees it, and takes apart what stays in the frame and what
   *  comes out of it. `nth`: every exhibit has a window of its own, one of the eight bits. */
  async ready(send: (t: Texture) => void, nth: number) {
    for (const t of this.pictures) {
      send(t);
      await this.breathe();
    }
    for (const o of [...this.group.children])
      if (!(o instanceof Mesh && o.geometry === this.canvas)) this.front.add(o);
    this.group.add(this.window, this.back, this.front);
    for (const part of [this.back, this.front])
      part.traverse((o) => {
        if (!(o instanceof Mesh || o instanceof Points)) return;
        const m = o.material as Material;
        m.stencilFunc = EqualStencilFunc;
        m.stencilRef = m.stencilFuncMask = 1 << nth;
        m.stencilWriteMask = 0;
        this.inside.push(m);
      });
    const own = this.window.material;
    own.stencilRef = own.stencilWriteMask = 1 << nth;
  }

  /** How far it has come out of its frame: 0 a picture, 1 the thing itself. */
  come(out: number, framed: Framed) {
    emerge(swell(out), framed, this.front.matrix);
    emerge(swell(out), BEHIND, this.back.matrix);
    this.front.matrixWorldNeedsUpdate = this.back.matrixWorldNeedsUpdate = true;
    /* once it is well out, nothing holds it any more */
    const held = out < 0.55;
    this.window.visible = held;
    this.window.scale.setScalar(window_(out));
    for (const m of this.inside) m.stencilWrite = held;
  }

  /** Lets go of it all. With `spare` its materials are handed back, emptied: as long as they are there, the graphics card
   *  keeps the programs that were built for them. */
  dispose(spare = false): Material[] | undefined {
    const used: ShaderMaterial[] = [];
    for (const root of [this.group, this.casters])
      root.traverse((o) => {
        if (!(o instanceof Mesh || o instanceof Points)) return;
        o.geometry.dispose();
        used.push(o.material as ShaderMaterial);
      });
    for (const t of [...this.pictures, ...this.kept]) t.dispose();
    if (!spare) return void used.forEach((m) => m.dispose());
    for (const { uniforms } of used) for (const name in uniforms) delete uniforms[name];
    return used;
  }
}

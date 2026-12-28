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
  Group,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector4,
  type IUniform,
  type Object3D,
  type Texture,
} from "three";
import { CAST, HALO_FRAG, HALO_VERT, MOTE_FRAG, MOTE_VERT, VERT } from "./form";
import { MADE, V, type Made, type Reel } from "./kit";
import { FRAG } from "./paint";
import { film, shape } from "./shapes";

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
  /** `t` seconds into the story, `all` since it woke; `wake` is 0 asleep, 1 awake. */
  play: (t: number, day: number, all: number, wake: number) => void;
}

export class Stage {
  readonly group = new Group();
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
      uWake: { value: 0 },
      uSpan: { value: new Vector2(0.6, 2.6) },
      uTrail: { value: 0 },
    };
    this.dust = this.motes();
  }

  get tall() {
    return this.around.tall();
  }

  /** A shape; a phone gets the lighter one. */
  shape = (name: string) => shape(this.small ? `${name}-s` : name, this.around.signal);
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

  /** Something with bones: twelve numbers each, in `userData.bones`. */
  body(
    geometry: BufferGeometry,
    kind: string | Made,
    own: Uniforms = {},
    count = 16,
    defines: Record<string, unknown> = {}
  ) {
    const bones = { value: new Float32Array(count * 12) };
    const m = this.put(geometry, kind, {
      own: { uBones: bones, ...own },
      defines: { SKIN: "", SLEEP: "", BONES: count * 3, ...defines },
    });
    m.userData.bones = bones.value;
    return m;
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

  /** The dust that rises as the stone wakes. */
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

  /** Sends its pictures to the graphics card before anyone sees it. */
  ready(send: (t: Texture) => void) {
    this.pictures.forEach(send);
  }

  dispose() {
    const drop = (o: Object3D) => {
      if (!(o instanceof Mesh || o instanceof Points)) return;
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    };
    this.group.traverse(drop);
    this.casters.traverse(drop);
    for (const t of [...this.pictures, ...this.kept]) t.dispose();
  }
}

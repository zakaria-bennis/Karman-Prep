/*
 * What stands in the research gallery: a hall of stone, oak and linen whose bays repeat, a doorway onto the valley at
 * its far end, and the eight works. The hall loads first; each work follows as the visitor comes near. Where the
 * works hang is plan.ts, how it is painted paint.ts; engine.ts decides when it draws.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { round, sheet, solid, type Solid } from "./files";
import { lettering } from "./lettering";
import { automaton, type Machine, type Site } from "./machine";
import { Sand } from "./sand";
import { Slates } from "./slates";
import { Tops } from "./tops";
import { DUST_FRAG, DUST_VERT, FRAG, VERT, WORD_FRAG, WORD_VERT } from "./paint";
import { DOOR_IN, END_BAY, PITCH, WORKS, standing, type Pose, type WorkKey } from "./plan";

type Hour = "day" | "dusk";
type Uniforms = Record<string, IUniform>;

const SCANS = ["floor", "plaster", "stone", "oak", "pale", "walnut", "linen", "cloth"] as const;
/** What a surface needs besides its scan. */
const TRAITS: Record<string, Record<string, string>> = {
  floor: { FLOOR: "" },
  brass: { METAL: "" },
  glaze: { GLOSS: "0.6" },
  pale: { GLOSS: "4.0" },
  walnut: { GLOSS: "3.6" },
  oak: { GLOSS: "4.4" },
};

/** The works that move, and what plays them. */
const MACHINES: Partial<Record<WorkKey, { load(site: Site): Promise<Machine> }>> = {
  retrieval: Sand,
  spacing: Tops,
  mixed: automaton("mixed"),
  steps: automaton("steps"),
  ai: Slates,
};

/** One moment of the walk. */
export interface Moment {
  pose: Pose;
  /** Stops into the walk. */
  p: number;
  /** 1 by day, 0 at dusk. */
  day: number;
  time: number;
  /** Where the pointer leans the view, -1 to 1 each way. */
  lean: [number, number];
  /** One exact second of what moves, for the picture scripts. */
  hold?: number;
}

export class GalleryScene {
  private scene = new Scene();
  private hall = new Group();
  private camera = new PerspectiveCamera(40, 1, 0.12, 130);
  private mirror: WebGLRenderTarget;
  private mirrored = "";
  private shared: Uniforms;
  private scans: Partial<Record<(typeof SCANS)[number], Texture>> = {};
  private works = new Map<WorkKey, Group>();
  private machines = new Map<WorkKey, Machine>();
  private asked = new Set<WorkKey>();
  /** Every sheet of light on show, by file name, so a change of hour can fetch the other. */
  private lights: { name: string; into: Uniforms }[] = [];
  private lent = new Set<Hour>();
  private notInMirror: Mesh[] = [];
  private dust: Points;
  private shade: Solid | null = null;
  private gone = new AbortController();

  private constructor(
    private renderer: WebGLRenderer,
    private small: boolean,
    private family: string
  ) {
    this.shared = {
      uEye: { value: new Vector3() },
      uDay: { value: 1 },
      uTime: { value: 0 },
      uHere: { value: 0 },
      uRaw: { value: 0 },
      uDim: { value: 1 },
      uAroundDay: { value: null },
      uAroundDusk: { value: null },
      uMirror: { value: null },
      uSize: { value: new Vector2(1, 1) },
      uPixels: { value: 1 },
    };
    this.mirror = new WebGLRenderTarget(8, 8, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    this.shared.uMirror.value = this.mirror.texture;
    this.scene.add(this.hall);
    this.dust = this.specks(small ? 70 : 150);
    this.scene.add(this.dust);
  }

  static async load(
    canvas: HTMLCanvasElement,
    small: boolean,
    soft: boolean,
    family: string,
    hour: Hour
  ): Promise<GalleryScene> {
    const renderer = makeRenderer(canvas, small, soft, true, true);
    const it = new GalleryScene(renderer, small, family);
    try {
      await it.build(hour);
    } catch (e) {
      it.dispose();
      throw e;
    }
    return it;
  }

  private async build(hour: Hour) {
    const { signal } = this.gone;
    const [bay, door, shade] = await Promise.all([
      solid("bay", signal),
      solid("door", signal),
      solid("shade", signal),
      ...SCANS.map(async (n) => {
        this.scans[n] = await this.fetch(n, true);
      }),
      this.lend(hour),
    ]);
    this.shade = shade;
    const stone = await this.dress("bay", bay, hour);
    for (let k = -1; k <= END_BAY; k++) this.hall.add(this.place(bay, stone, k * PITCH));
    const end = this.place(door, await this.dress("door", door, hour), END_BAY * PITCH - DOOR_IN);
    /* its sill lies on the floor */
    end.position.y += 0.004;
    this.hall.add(end);
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /** The view all round, for what shines, in one hour's light. */
  private async lend(hour: Hour) {
    if (this.lent.has(hour)) return;
    const t = await round(`around-${hour}`);
    this.shared[hour === "day" ? "uAroundDay" : "uAroundDusk"].value = t;
    this.lent.add(hour);
  }

  private async lightUp(name: string, into: Uniforms, hour: Hour) {
    into[hour === "day" ? "uLitDay" : "uLitDusk"].value = await this.fetch(`${name}-${hour}`);
  }

  /** A sheet, already on the graphics card: sent there while the visitor walks, it would make the walk stutter. */
  private async fetch(name: string, repeats = false) {
    const t = await sheet(name, repeats);
    if (!this.gone.signal.aborted) this.renderer.initTexture(t);
    return t;
  }

  /** The materials of one mesh, in the order of its groups. */
  private async dress(
    name: string,
    s: Solid,
    hour: Hour,
    edgeless = false,
    more: Record<string, string> = {},
    known: Uniforms = {}
  ) {
    const moves = "MOVES" in more;
    const corners = s.geometry.hasAttribute("day");
    const own: Uniforms = {
      uGrain: { value: s.grain },
      uLitDay: { value: null },
      uLitDusk: { value: null },
    };
    if (!corners && !moves) {
      await this.lightUp(name, own, hour);
      this.lights.push({ name, into: own });
    }
    return s.made.map((what) => {
      const scan = this.scans[what as (typeof SCANS)[number]];
      const defines: Record<string, string> = { ...TRAITS[what], ...more };
      /* the tops are the one painted thing that turns: turned wood under lacquer */
      if ("uSkin" in known && what === "plain") Object.assign(defines, { SKIN: "", GLOSS: "2.6" });
      if (scan) defines.SCAN = "";
      if (corners) defines.CORNERS = "";
      if (edgeless) defines.EDGELESS = "";
      if (what === "linen" && name === "bay") defines.CURTAIN = "";
      return new ShaderMaterial({
        defines,
        uniforms: {
          ...this.shared,
          ...own,
          ...known,
          uScan: { value: scan ?? null },
          /* at dusk the wall keeps back, so the works and the words come forward */
          uDim: { value: what === "plaster" ? 0.17 : 1 },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: edgeless,
        depthWrite: !edgeless,
      });
    });
  }

  private place(s: Solid, materials: ShaderMaterial[], x: number): Mesh {
    const m = new Mesh(s.geometry, materials);
    m.position.set(s.mid[0] + x, s.mid[1], s.mid[2]);
    m.scale.set(...s.half);
    return m;
  }

  private specks(count: number): Points {
    const seed = new Float32Array(count * 4);
    let r = 7;
    for (let i = 0; i < seed.length; i++) {
      r = (r * 16807) % 2147483647;
      seed[i] = r / 2147483647;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("seed", new BufferAttribute(seed, 4));
    const p = new Points(
      g,
      new ShaderMaterial({
        uniforms: this.shared,
        vertexShader: DUST_VERT,
        fragmentShader: DUST_FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      })
    );
    p.frustumCulled = false;
    p.renderOrder = 5;
    return p;
  }

  /** Hangs a work, once. True when it is up. */
  async hang(key: WorkKey, hour: Hour): Promise<boolean> {
    if (this.asked.has(key) || !this.shade) return false;
    this.asked.add(key);
    const { signal } = this.gone;
    const x = (WORKS.indexOf(key) + 1) * PITCH;
    try {
      const names = ["flat", "round"];
      const parts = await Promise.all(names.map((n) => solid(`${key}-${n}`, signal)));
      const kind = MACHINES[key];
      const wall = kind ? await solid(`${key}-shade`, signal) : this.shade;
      const machine = await kind?.load({
        x,
        small: this.small,
        dress: (n, s, defines, uniforms) => this.dress(n, s, hour, false, defines, uniforms),
        hall: this.shared,
        signal,
      });
      const by: [Record<string, string>?, Uniforms?] = machine
        ? [{ SHADED: "" }, machine.shared]
        : [];
      const dressed = await Promise.all([
        this.dress(`${key}-shade`, wall, hour, true, ...by),
        ...parts.map((s, i) => this.dress(`${key}-${names[i]}`, s, hour, false, ...by)),
      ]);
      if (signal.aborted) return false;
      const group = new Group();
      const shade = this.place(wall, dressed[0], x);
      shade.renderOrder = 1;
      this.notInMirror.push(shade);
      group.add(shade, ...parts.map((s, i) => this.place(s, dressed[i + 1], x)));
      const words = lettering(key, this.family);
      if (words) {
        const m = new Mesh(
          words.geometry,
          new ShaderMaterial({
            uniforms: { ...this.shared, uWords: { value: words.picture } },
            vertexShader: WORD_VERT,
            fragmentShader: WORD_FRAG,
            transparent: true,
            depthWrite: false,
          })
        );
        m.position.x = x;
        m.renderOrder = 2;
        this.notInMirror.push(m);
        group.add(m);
      }
      /* its paint is mixed before it is looked at, for the same reason */
      await this.renderer.compileAsync(group, this.camera, this.scene);
      if (signal.aborted) return false;
      this.works.set(key, group);
      this.hall.add(group);
      if (machine) {
        this.machines.set(key, machine);
        this.hall.add(machine.group);
        await this.renderer.compileAsync(machine.group, this.camera, this.scene);
      }
      this.mirrored = "";
      return true;
    } catch (e) {
      this.asked.delete(key);
      if (signal.aborted) return false;
      throw e;
    }
  }

  /** Fetches the other hour's light for all that hangs, before the light turns. */
  async turnTo(hour: Hour) {
    await Promise.all([
      this.lend(hour),
      ...this.lights
        .filter(({ into }) => !into[hour === "day" ? "uLitDay" : "uLitDusk"].value)
        .map(({ name, into }) => this.lightUp(name, into, hour)),
    ]);
    this.mirrored = "";
  }

  /** True while something on the walls is moving by itself. */
  get busy() {
    return [...this.machines.values()].some((m) => m.busy);
  }

  size(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.shared.uSize.value.set(w, h);
    this.shared.uPixels.value = h;
    const s = this.small ? 0.3 : 0.45;
    this.mirror.setSize(Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s)));
    this.mirrored = "";
  }

  draw({ pose, p, day, time, lean, hold }: Moment) {
    const { camera, shared, renderer } = this;
    const { width, height } = renderer.domElement;
    const near = 0.12;
    const up = pose.tall * near;
    const side = (up * width) / height;
    const shift = pose.lift * up;
    camera.projectionMatrix.makePerspective(-side, side, up + shift, -up + shift, near, 130);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.position.set(pose.x + lean[0] * 0.13, pose.y - lean[1] * 0.06, pose.z);
    /* the view stays on what the visitor is looking at while it leans */
    camera.rotation.set(0, -pose.yaw + (lean[0] * 0.13) / Math.max(3, pose.z), 0);
    camera.updateMatrixWorld();
    shared.uEye.value.copy(camera.position);
    shared.uDay.value = day;
    shared.uTime.value = time;
    shared.uHere.value = pose.x + (pose.yaw < 0.2 ? 0 : 1.5);

    for (const [key, g] of this.works) {
      const x = (WORKS.indexOf(key) + 1) * PITCH;
      g.visible = x > pose.x - 7 && x < pose.x + (pose.yaw > 0.1 ? 60 : 11);
    }

    for (const [key, machine] of this.machines) {
      machine.group.visible = !!this.works.get(key)?.visible;
      const away = Math.abs(p - WORKS.indexOf(key) - 1);
      if (machine.group.visible) machine.update(renderer, time, away, day, hold);
    }

    /* the floor's picture of the hall, only when the visitor has moved, the light has turned or a work is moving */
    const beat = this.busy ? Math.floor(time * 20) : 0;
    const now = [pose.x, pose.z, pose.yaw, pose.tall, pose.lift, day, ...lean, beat]
      .map((v) => v.toFixed(3))
      .join();
    if (now !== this.mirrored) {
      this.mirrored = now;
      this.hall.scale.y = -1;
      this.dust.visible = false;
      for (const m of this.notInMirror) m.visible = false;
      shared.uRaw.value = 1;
      shared.uMirror.value = null;
      renderer.setRenderTarget(this.mirror);
      /* where a window is, the sky */
      const [r, g, b] = [0, 1, 2].map(
        (i) => [1.3, 0.75, 0.62][i] * (1 - day) + [2.6, 2.9, 3.3][i] * day
      );
      renderer.setClearColor(0x000000, 1);
      renderer.getContext().clearColor(r, g, b, 1);
      renderer.autoClear = false;
      renderer.getContext().clear(16384 | 256);
      renderer.render(this.scene, camera);
      renderer.autoClear = true;
      renderer.setRenderTarget(null);
      shared.uMirror.value = this.mirror.texture;
      shared.uRaw.value = 0;
      this.hall.scale.y = 1;
      for (const m of this.notInMirror) m.visible = true;
    }
    this.dust.visible = day > 0.05;
    renderer.setClearColor(0x000000, 0);
    renderer.render(this.scene, camera);
    renderer.domElement.style.opacity = String(standing(p));
  }

  finish() {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  dispose() {
    this.gone.abort();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as ShaderMaterial[]) {
        for (const u of Object.values(m.uniforms)) (u.value as Texture | null)?.dispose?.();
        m.dispose();
      }
    });
    for (const m of this.machines.values()) m.dispose();
    this.mirror.dispose();
    this.renderer.dispose();
  }
}

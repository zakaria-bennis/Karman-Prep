/*
 * A sculpture that moves. How its parts move was worked out once as real motion (scripts/dev/gallery) and is played
 * back here, so any moment of it can be drawn. It starts when the visitor arrives and is wound up again when they have
 * walked away. What is particular to one sculpture is in its own file: tops.ts, sand.ts, slates.ts.
 */
import {
  Group,
  HalfFloatType,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  Quaternion,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { solid, unzip, type Solid } from "./files";
import { CAST_FRAG, VERT } from "./paint";

export type Uniforms = Record<string, IUniform>;
export type Spot = [number, number, number];
type Rgb = [number, number, number];
export type Light = Record<"day" | "dusk", Rgb[]>;

export interface Run {
  fps: number;
  frames: number;
  /** Everything that changes, frame by frame, by name. */
  tracks: Record<string, Float32Array>;
  /** The light from all round at a few places in the sculpture. */
  light: Record<string, Light>;
}
/** A run whose parts are only moved and turned: each part's place and turn, and what its tracks change of them. */
export interface PartsRun extends Run {
  parts: Record<string, { mesh: string; lit: string; at: number[]; vary: number[] }>;
}

export function unpackRun<T extends Run>(raw: ArrayBuffer): T {
  const long = new DataView(raw).getUint32(0, true);
  const { reach, names, ...head } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(raw, 4, long))
  ) as Omit<T, "tracks"> & { reach: number[]; names: string[]; frames: number };
  const steps = new Int16Array(raw, 4 + long);
  const tracks: Run["tracks"] = {};
  names.forEach((name, k) => {
    const t = new Float32Array(head.frames);
    let sum = 0;
    for (let i = 0; i < head.frames; i++) {
      /* each number is kept as its step from the one before, in sixteen bits that wrap round */
      sum = ((sum + steps[k * head.frames + i]) << 16) >> 16;
      t[i] = (sum / 32767) * reach[k];
    }
    tracks[name] = t;
  });
  return { ...head, tracks } as unknown as T;
}

/** How long it runs, in seconds. */
export const lasts = (run: Run) => (run.frames - 1) / run.fps;

/** One track at a moment. */
export function read(run: Run, name: string, sec: number) {
  const t = run.tracks[name];
  const f = Math.min(run.frames - 1, Math.max(0, sec * run.fps));
  const i = Math.min(run.frames - 2, Math.floor(f));
  return t[i] + (t[i + 1] - t[i]) * (f - i);
}

/** Where a part is and how it is turned: x, y, z, then a quaternion. */
export function placed(run: PartsRun, name: string, sec: number): number[] {
  const { at, vary } = run.parts[name];
  const now = [...at];
  for (const k of vary) now[k] = read(run, `${name}.${k}`, sec);
  return now;
}

/** The lamp over the work, as in scripts/dev/gallery/kit.py: where it hangs, from the bay's middle. */
const LAMP: Spot = [-1.35, 4.8, 2.7];

/** Dresses one mesh in the hall's paint: scene.ts does it, as it does for all that stands still. */
export type Dress = (
  name: string,
  s: Solid,
  defines: Record<string, string>,
  uniforms: Uniforms
) => Promise<ShaderMaterial[]>;

export interface Site {
  /** Where the bay's middle is along the hall. */
  x: number;
  small: boolean;
  dress: Dress;
  /** What every material of the hall knows: the eye, the hour, the time. */
  hall: Uniforms;
  signal: AbortSignal;
}

export abstract class Machine {
  readonly group = new Group();
  /** What the parts that stay need to know to be shaded by the ones that move. */
  readonly shared: Uniforms;
  protected pivots = new Map<string, Group>();
  private meshes: { mesh: Mesh; paint: ShaderMaterial[]; cast: ShaderMaterial[] }[] = [];
  private began: number | null = null;
  private map: WebGLRenderTarget;
  private lamp = new PerspectiveCamera(36, 1, 1, 9);
  private sec = 0;

  /** `around`: the light where the parts that stay lose the lamp. */
  protected constructor(
    protected site: Site,
    protected long: number,
    around: Light
  ) {
    const { x, small } = site;
    const size = small ? 640 : 1024;
    this.map = new WebGLRenderTarget(size, size, {
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
    });
    this.lamp.position.set(LAMP[0] + x, LAMP[1], LAMP[2]);
    this.lamp.lookAt(LAMP[0] + x, 1.72, 0.2);
    this.lamp.updateMatrixWorld();
    this.shared = {
      uLamp: { value: this.lamp.position },
      uLampTo: { value: new Vector3(LAMP[0] + x, 1.75, 0).sub(this.lamp.position).normalize() },
      uCast: { value: this.map.texture },
      uCastFrom: {
        value: new Matrix4().multiplyMatrices(
          this.lamp.projectionMatrix,
          this.lamp.matrixWorldInverse
        ),
      },
      /* up to three things that keep the sky off what lies under them: where, how they lean, how wide */
      uTops: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uLeans: { value: [new Vector3(0, 1, 0), new Vector3(0, 1, 0), new Vector3()] },
      uWide: { value: [0, 0, 0] },
      uSkyDusk: { value: around.dusk.map((c) => new Vector3(...c)) },
      /* a wide thing close to the wall: its middle, and how much day it keeps off */
      uBehind: { value: new Vector3() },
    };
    this.group.position.x = x;
  }

  protected async part(
    name: string,
    s: Solid,
    light: Light,
    defines: Record<string, string> = {},
    own: Uniforms = {}
  ) {
    const uniforms: Uniforms = {
      ...this.shared,
      ...own,
      uTurn: { value: new Matrix3() },
      uSkyDay: { value: light.day.map((c) => new Vector3(...c)) },
      uSkyDusk: { value: light.dusk.map((c) => new Vector3(...c)) },
    };
    this.stand(name, s, await this.site.dress(name, s, { MOVES: "", ...defines }, uniforms));
  }

  /** Puts a painted mesh on its pivot. `casts`: false for what throws no shadow of its own. */
  protected stand(name: string, s: Solid, paint: ShaderMaterial[], casts = true) {
    const mesh = new Mesh(s.geometry, paint);
    mesh.frustumCulled = false;
    if (!paint.some((m) => "HANG" in m.defines)) {
      mesh.position.set(...s.mid);
      mesh.scale.set(...s.half);
    }
    const cast = casts
      ? paint.map(
          (m) =>
            new ShaderMaterial({
              defines: { ...m.defines, CASTS: "" },
              uniforms: m.uniforms,
              vertexShader: VERT,
              fragmentShader: CAST_FRAG,
            })
        )
      : [];
    const pivot = new Group();
    pivot.userData.turn = paint[0].uniforms.uTurn?.value;
    pivot.add(mesh);
    this.pivots.set(name, pivot);
    this.meshes.push({ mesh, paint, cast });
    this.group.add(pivot);
  }

  protected set(name: string, at: Spot, turn: Quaternion) {
    const p = this.pivots.get(name);
    if (!p) return;
    p.position.set(...at);
    p.quaternion.copy(turn);
    const way = p.userData.turn as Matrix3 | undefined;
    way?.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(turn));
  }

  /** Puts every part where it is `sec` seconds into the run. */
  protected abstract pose(sec: number): void;

  /** True while its parts are still on their way. */
  get busy() {
    return this.began !== null && this.sec < this.long;
  }

  /**
   * Draws nothing yet: sets the moment, and the shadow it throws under the evening's lamp.
   * `away`: how far the visitor is from it, in stops. `hold`: one exact second, for the picture scripts.
   */
  update(renderer: WebGLRenderer, time: number, away: number, day: number, hold?: number) {
    if (away > 0.9) this.began = null;
    else if (this.began === null && away < 0.35) this.began = time;
    this.sec = hold ?? (this.began === null ? 0 : Math.max(0, time - this.began));
    this.pose(this.sec);
    if (day > 0.99) return;
    for (const { mesh, cast } of this.meshes) {
      if (cast.length) mesh.material = cast;
      else mesh.visible = false;
    }
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(this.map);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(this.group, this.lamp);
    renderer.setRenderTarget(was);
    for (const { mesh, paint } of this.meshes) {
      mesh.material = paint;
      mesh.visible = true;
    }
  }

  dispose() {
    this.map.dispose();
    for (const { cast } of this.meshes) for (const m of cast) m.dispose();
  }
}

/** A sculpture whose parts are only moved and turned, as its file says. */
export class Automaton extends Machine {
  constructor(
    site: Site,
    protected run: PartsRun,
    around: Light
  ) {
    super(site, lasts(run), around);
  }

  /** Puts every part together from the shapes in its file. */
  async build(made: Map<string, Solid>) {
    await Promise.all(
      Object.entries(this.run.parts).map(([name, p]) => {
        const s = made.get(p.mesh);
        return s && this.part(name, s, this.run.light[p.lit]);
      })
    );
    this.pose(0);
  }

  protected pose(sec: number) {
    for (const name of Object.keys(this.run.parts)) {
      const [x, y, z, ...q] = placed(this.run, name, sec);
      this.set(name, [x, y, z], new Quaternion(q[0], q[1], q[2], q[3]).normalize());
    }
  }
}

/** A sculpture that is nothing but such parts: two crows, two tortoises. `key`: its work. */
export const automaton = (key: string) => ({
  async load(site: Site): Promise<Machine> {
    const run = unpackRun<PartsRun>(await unzip(`${key}-run`, site.signal));
    const names = [...new Set(Object.values(run.parts).map((p) => p.mesh))];
    const solids = await Promise.all(names.map((n) => solid(`${key}-${n}`, site.signal)));
    const made = new Map(names.map((n, i) => [n, solids[i]]));
    const it = new Automaton(site, run, Object.values(run.light)[0]);
    await it.build(made);
    return it;
  },
});

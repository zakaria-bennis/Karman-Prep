/*
 * The moving parts of the spacing sculpture: a falling stone turns a wheel, pegs on the wheel lift two arms, and each
 * arm flicks a top. How they move was worked out once as real motion (scripts/dev/gallery/tops.py) and is played back
 * here, so any moment of it can be drawn. It starts when the visitor arrives and is wound up again when they have
 * walked away.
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
  type Texture,
  type WebGLRenderer,
} from "three";
import { sheet, solid, unzip, type Solid } from "./files";
import { CAST_FRAG, VERT } from "./paint";

type Uniforms = Record<string, IUniform>;
type Side = "left" | "right";
type Spot = [number, number, number];
type Rgb = [number, number, number];

export interface Run {
  fps: number;
  frames: number;
  /** What each part does, frame by frame: see `NAMES`. */
  tracks: Record<string, Float32Array>;
  where: Record<string, Spot> & { tied: number; hub: number; drum: number };
  light: Record<"wheel" | Side, Record<"day" | "dusk", Rgb[]>>;
}

/** The order of the tracks in the file (scripts/dev/gallery/pack.py). */
const NAMES = ["wheel", ...(["left", "right"] as const).flatMap((s) => parts(s))];
function parts(s: Side) {
  return [`${s}-arm`, `${s}-tassel`, `${s}-x`, `${s}-y`, `${s}-spin`, `${s}-rate`];
}

export function unpackRun(raw: ArrayBuffer): Run {
  const long = new DataView(raw).getUint32(0, true);
  const { reach, ...head } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(raw, 4, long))
  ) as Omit<Run, "tracks"> & { reach: number[] };
  const steps = new Int16Array(raw, 4 + long);
  const tracks: Run["tracks"] = {};
  NAMES.forEach((name, k) => {
    const t = new Float32Array(head.frames);
    let sum = 0;
    for (let i = 0; i < head.frames; i++) {
      /* each number is kept as its step from the one before, in sixteen bits that wrap round */
      sum = ((sum + steps[k * head.frames + i]) << 16) >> 16;
      t[i] = (sum / 32767) * reach[k];
    }
    tracks[name] = t;
  });
  return { ...head, tracks };
}

/** How long the machine runs, in seconds. After that one top lies still and the other spins on. */
export const lasts = (run: Run) => (run.frames - 1) / run.fps;

/** Where a top's axis points and how far it has turned, at a moment. */
export function topAt(run: Run, side: Side, sec: number) {
  const at = (name: string) => read(run, `${side}-${name}`, sec);
  let [x, y] = [at("x"), at("y")];
  let spin = at("spin");
  const rate = at("rate");
  const past = sec - lasts(run);
  if (past > 0 && Math.abs(rate) > 5) {
    /* it spins on, its axis going slowly round, as a fast top's does */
    const lean = Math.hypot(x, y);
    const round = Math.atan2(y, x) + past * 3.2;
    const calm = lean + (0.04 - lean) * (1 - Math.exp(-past / 2));
    [x, y] = [calm * Math.cos(round), calm * Math.sin(round)];
    spin += past * rate;
  }
  return { x, y, spin, rate };
}

function read(run: Run, name: string, sec: number) {
  const t = run.tracks[name];
  const f = Math.min(run.frames - 1, Math.max(0, sec * run.fps));
  const i = Math.min(run.frames - 2, Math.floor(f));
  return t[i] + (t[i + 1] - t[i]) * (f - i);
}

/** The lamp over the work, as in scripts/dev/gallery/kit.py: where it hangs, from the bay's middle. */
const LAMP: Spot = [-1.35, 4.8, 2.7];
const TINT: Record<Side, Rgb> = { left: [0.27, 0.026, 0.02], right: [0.02, 0.13, 0.2] };
const FRONT = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

/** Dresses one mesh in the hall's paint: scene.ts does it, as it does for all that stands still. */
export type Dress = (
  name: string,
  s: Solid,
  defines: Record<string, string>,
  uniforms: Uniforms
) => Promise<ShaderMaterial[]>;

export class Sculpture {
  readonly group = new Group();
  /** What the parts that stay need to know to be shaded by the ones that move. */
  readonly shared: Uniforms;
  private pivots = new Map<string, Group>();
  private meshes: { mesh: Mesh; paint: ShaderMaterial[]; cast: ShaderMaterial[] }[] = [];
  private began: number | null = null;
  private map: WebGLRenderTarget;
  private lamp = new PerspectiveCamera(36, 1, 1, 9);
  private skins: Partial<Record<Side, Uniforms>> = {};

  private constructor(
    private run: Run,
    x: number,
    small: boolean
  ) {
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
      uTops: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uLeans: { value: [new Vector3(0, 1, 0), new Vector3(0, 1, 0), new Vector3()] },
      uSkyDusk: { value: run.light.wheel.dusk.map((c) => new Vector3(...c)) },
      uWheel: { value: new Vector3(run.where.wheel[0] + x, run.where.wheel[1], 0) },
    };
    this.group.position.x = x;
  }

  static async load(x: number, small: boolean, dress: Dress, signal: AbortSignal) {
    const names = ["wheel", "arm-left", "arm-right", "tassel", "top", "stone", "cord"] as const;
    const [raw, left, right, ...solids] = await Promise.all([
      unzip("spacing-run", signal),
      sheet("spacing-skin-left", true),
      sheet("spacing-skin-right", true),
      ...names.map((n) => solid(`spacing-${n}`, signal)),
    ]);
    const run = unpackRun(raw);
    const it = new Sculpture(run, x, small);
    const made = Object.fromEntries(names.map((n, i) => [n, solids[i]])) as Record<
      (typeof names)[number],
      Solid
    >;
    const skin: Record<Side, Texture> = { left, right };
    const { wheel, left: byLeft, right: byRight } = run.light;
    await Promise.all([
      it.part("wheel", made.wheel, dress, wheel),
      it.part("arm-left", made["arm-left"], dress, wheel),
      it.part("arm-right", made["arm-right"], dress, wheel),
      it.part("stone", made.stone, dress, byLeft),
      it.part("cord", made.cord, dress, wheel, { CLIP: "" }, { uDrum: { value: run.where.drum } }),
      ...(["left", "right"] as const).flatMap((side) => {
        const light = side === "left" ? byLeft : byRight;
        const spin = { uSkin: { value: skin[side] }, uBlur: { value: 0 } };
        it.skins[side] = spin;
        const hang = {
          uBend: { value: 0 },
          uMid: { value: new Vector3(...made.tassel.mid) },
          uHalf: { value: new Vector3(...made.tassel.half) },
          uTint: { value: new Vector3(...TINT[side]) },
          uOver: { value: side === "left" ? 0 : 1 },
        };
        return [
          it.part(`top-${side}`, made.top, dress, light, {}, spin),
          it.part(`tassel-${side}`, made.tassel, dress, light, { HANG: "" }, hang),
        ];
      }),
    ]);
    it.pose(0);
    return it;
  }

  private async part(
    name: string,
    s: Solid,
    dress: Dress,
    light: Record<"day" | "dusk", Rgb[]>,
    defines: Record<string, string> = {},
    own: Uniforms = {}
  ) {
    const turn = new Matrix3();
    const uniforms: Uniforms = {
      ...this.shared,
      ...own,
      uTurn: { value: turn },
      uSkyDay: { value: light.day.map((c) => new Vector3(...c)) },
      uSkyDusk: { value: light.dusk.map((c) => new Vector3(...c)) },
    };
    const paint = await dress(name, s, { MOVES: "", ...defines }, uniforms);
    const cast = paint.map(
      (m) =>
        new ShaderMaterial({
          defines: { ...m.defines, CASTS: "" },
          uniforms: m.uniforms,
          vertexShader: VERT,
          fragmentShader: CAST_FRAG,
        })
    );
    const mesh = new Mesh(s.geometry, paint);
    mesh.frustumCulled = false;
    if (!("HANG" in defines)) {
      mesh.position.set(...s.mid);
      mesh.scale.set(...s.half);
    }
    const pivot = new Group();
    pivot.userData.turn = turn;
    pivot.add(mesh);
    this.pivots.set(name, pivot);
    this.meshes.push({ mesh, paint, cast });
    this.group.add(pivot);
  }

  /** Puts every part where it is `sec` seconds into the run. */
  private pose(sec: number) {
    const { run, pivots, shared } = this;
    const { where } = run;
    const x = this.group.position.x;
    const set = (name: string, at: Spot, turn: Quaternion) => {
      const p = pivots.get(name);
      if (!p) return;
      p.position.set(...at);
      p.quaternion.copy(turn);
      (p.userData.turn as Matrix3).setFromMatrix4(new Matrix4().makeRotationFromQuaternion(turn));
    };
    const about = (angle: number) => new Quaternion().setFromAxisAngle(FRONT, angle);
    const turned = read(run, "wheel", sec);
    set("wheel", where.wheel, about(turned));
    (["left", "right"] as const).forEach((side, k) => {
      const lift = read(run, `${side}-arm`, sec);
      const arm = about(-lift);
      const shoulder = where[`arm-${side}`];
      set(`arm-${side}`, shoulder, arm);
      const wrist = new Vector3(...where[`wrist-${side}`]).applyQuaternion(arm);
      set(
        `tassel-${side}`,
        [shoulder[0] + wrist.x, shoulder[1] + wrist.y, shoulder[2] + wrist.z],
        arm
      );
      const threads = pivots.get(`tassel-${side}`)?.children[0] as Mesh | undefined;
      for (const m of [threads?.material ?? []].flat() as ShaderMaterial[])
        m.uniforms.uBend.value = lift - read(run, `${side}-tassel`, sec);

      const top = topAt(run, side, sec);
      const lean = new Vector3(
        top.x,
        Math.sqrt(Math.max(0, 1 - top.x * top.x - top.y * top.y)),
        -top.y
      );
      const at = where[`top-${side}`];
      set(
        `top-${side}`,
        at,
        new Quaternion()
          .setFromUnitVectors(UP, lean)
          .multiply(new Quaternion().setFromAxisAngle(UP, top.spin))
      );
      (shared.uTops.value as Vector3[])[k].set(at[0] + x, at[1], at[2]);
      (shared.uLeans.value as Vector3[])[k].copy(lean);
      const skin = this.skins[side];
      /* what the eye runs together: about a twenty-fifth of a second */
      if (skin) skin.uBlur.value = Math.abs(top.rate) / 25 / (2 * Math.PI);
    });
    const still = about(0);
    const [sx, floor, sz] = where.stone;
    const low = floor + where.hub * (run.tracks.wheel[run.frames - 1] - turned);
    set("stone", [sx, low, sz], still);
    set("cord", [sx, low + where.tied + 1, sz], still);
    (shared.uTops.value as Vector3[])[2].set(sx + x, low, sz);
  }

  /** True while its parts are still on their way. */
  get busy() {
    return this.began !== null && this.sec < lasts(this.run);
  }
  private sec = 0;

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
    for (const { mesh, cast } of this.meshes) mesh.material = cast;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(this.map);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(this.group, this.lamp);
    renderer.setRenderTarget(was);
    for (const { mesh, paint } of this.meshes) mesh.material = paint;
  }

  dispose() {
    this.map.dispose();
    for (const { cast } of this.meshes) for (const m of cast) m.dispose();
  }
}

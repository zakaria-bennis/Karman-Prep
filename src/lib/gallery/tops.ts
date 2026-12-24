/*
 * The spacing sculpture: a falling stone turns a wheel, pegs on the wheel lift two arms, and each arm flicks a top.
 * How it moves is scripts/dev/gallery/tops.py; machine.ts plays it back.
 */
import { Quaternion, Vector3, type Mesh, type ShaderMaterial, type Texture } from "three";
import { sheet, solid, unzip, type Solid } from "./files";
import {
  Machine,
  lasts,
  read,
  unpackRun,
  type Light,
  type Run,
  type Site,
  type Spot,
  type Uniforms,
} from "./machine";

type Side = "left" | "right";

export interface TopsRun extends Run {
  where: Record<string, Spot> & { tied: number; hub: number; drum: number };
  light: Record<"wheel" | Side, Light>;
}

/** Where a top's axis points and how far it has turned, at a moment. */
export function topAt(run: TopsRun, side: Side, sec: number) {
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

const TINT: Record<Side, Spot> = { left: [0.27, 0.026, 0.02], right: [0.02, 0.13, 0.2] };
const FRONT = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

export class Tops extends Machine {
  private skins: Partial<Record<Side, Uniforms>> = {};

  private constructor(
    site: Site,
    private run: TopsRun
  ) {
    super(site, lasts(run), run.light.wheel);
    this.shared.uWide.value = [0.19, 0.19, 0.06];
    const [x, y] = run.where.wheel;
    (this.shared.uBehind.value as Vector3).set(x + site.x, y, 0.13);
  }

  static async load(site: Site) {
    const { signal } = site;
    const names = ["wheel", "arm-left", "arm-right", "tassel", "top", "stone", "cord"] as const;
    const [raw, left, right, ...solids] = await Promise.all([
      unzip("spacing-run", signal),
      sheet("spacing-skin-left", true),
      sheet("spacing-skin-right", true),
      ...names.map((n) => solid(`spacing-${n}`, signal)),
    ]);
    const run = unpackRun<TopsRun>(raw);
    const it = new Tops(site, run);
    const made = Object.fromEntries(names.map((n, i) => [n, solids[i]])) as Record<
      (typeof names)[number],
      Solid
    >;
    const skin: Record<Side, Texture> = { left, right };
    const { wheel, left: byLeft, right: byRight } = run.light;
    await Promise.all([
      it.part("wheel", made.wheel, wheel),
      it.part("arm-left", made["arm-left"], wheel),
      it.part("arm-right", made["arm-right"], wheel),
      it.part("stone", made.stone, byLeft),
      it.part("cord", made.cord, wheel, { CLIP: "" }, { uDrum: { value: run.where.drum } }),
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
          it.part(`top-${side}`, made.top, light, {}, spin),
          it.part(`tassel-${side}`, made.tassel, light, { HANG: "" }, hang),
        ];
      }),
    ]);
    it.pose(0);
    return it;
  }

  /** Puts every part where it is `sec` seconds into the run. */
  protected pose(sec: number) {
    const { run, pivots, shared } = this;
    const { where } = run;
    const x = this.group.position.x;
    const about = (angle: number) => new Quaternion().setFromAxisAngle(FRONT, angle);
    const turned = read(run, "wheel", sec);
    this.set("wheel", where.wheel, about(turned));
    (["left", "right"] as const).forEach((side, k) => {
      const lift = read(run, `${side}-arm`, sec);
      const arm = about(-lift);
      const shoulder = where[`arm-${side}`];
      this.set(`arm-${side}`, shoulder, arm);
      const wrist = new Vector3(...where[`wrist-${side}`]).applyQuaternion(arm);
      this.set(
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
      this.set(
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
    this.set("stone", [sx, low, sz], still);
    this.set("cord", [sx, low + where.tied + 1, sz], still);
    (shared.uTops.value as Vector3[])[2].set(sx + x, low, sz);
  }
}

/* What every sculpture is made with: materials, a rope, a film's rows and a few plain curves. */
import * as THREE from "three";

export { THREE };
/** The films run at this many pictures a second. */
export const FPS = 30;
export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
/** 0 before `a`, 1 after `b`, soft at both ends. */
export const smooth = (x: number, a: number, b: number) => ease((x - a) / (b - a));

/** What a thing is made of: its color, the color of its hollows, how rough it is, and its grain. */
export interface Made {
  defines: Record<string, string>;
  base: THREE.Vector3;
  deep?: THREE.Vector3;
  rough: [number, number];
  bump: number;
  grain: number;
  /** A photograph of the material, and how large it lies. */
  skin?: "stone" | "marble";
  scale?: number;
}
/** The materials more than one sculpture uses; each adds its own. */
export const MADE: Record<string, Made> = {
  bronze: {
    defines: { BRONZE: "" },
    base: V(0.4, 0.225, 0.11),
    deep: V(0.085, 0.048, 0.03),
    rough: [0.36, 0.6],
    bump: 0.16,
    grain: 55,
  },
  gold: {
    defines: { GOLD: "" },
    base: V(1.0, 0.7, 0.27),
    deep: V(0.42, 0.19, 0.045),
    rough: [0.24, 0.5],
    bump: 0.12,
    grain: 50,
  },
  stone: {
    defines: { STONE: "" },
    base: V(0.98, 0.88, 0.72),
    rough: [0.86, 0.9],
    bump: 0.6,
    grain: 60,
    skin: "stone",
    scale: 0.9,
  },
  rock: {
    defines: { ROCK: "" },
    base: V(1, 1, 1),
    rough: [0.86, 0.9],
    bump: 0.9,
    grain: 45,
    skin: "stone",
    scale: 1.3,
  },
  /** The cloaks of the two climbers and the two readers. */
  scarlet: {
    defines: { GOLD: "" },
    base: V(0.92, 0.36, 0.17),
    deep: V(0.3, 0.07, 0.03),
    rough: [0.46, 0.6],
    bump: 0,
    grain: 4,
  },
  silk: {
    defines: { GOLD: "" },
    base: V(1.0, 0.66, 0.22),
    deep: V(0.42, 0.19, 0.045),
    rough: [0.46, 0.6],
    bump: 0,
    grain: 4,
  },
  /** Something printed: a page of a book. */
  picture: { defines: { PICTURE: "" }, base: V(1, 1, 1), rough: [0.5, 0.5], bump: 0, grain: 1 },
  bark: { defines: { BARK: "" }, base: V(1, 1, 1), rough: [0.82, 0.9], bump: 0.9, grain: 60 },
};

/** Numbers over time: `row` of them for each picture. */
export interface Reel {
  a: Float32Array;
  dims: number[];
  row: number;
}
/** One moment of a film, between two of its rows, into `out`. */
export function row<T extends Float32Array>(reel: Reel, f: number, out: T): T {
  const last = reel.dims[0] - 1;
  const i = Math.min(last, Math.floor(f));
  const j = Math.min(last, i + 1);
  const t = Math.min(1, f - i);
  const { row: n, a } = reel;
  for (let k = 0; k < n; k++) out[k] = a[i * n + k] * (1 - t) + a[j * n + k] * t;
  return out;
}

/** A tube that follows a line of points. */
export class Tube {
  readonly geometry = new THREE.BufferGeometry();
  private curve: THREE.CatmullRomCurve3 | null = null;

  constructor(
    private n: number,
    private sides: number,
    private radius: (t: number) => number
  ) {
    const v = n * (sides + 1);
    const g = this.geometry;
    for (const [k, s] of [
      ["position", 3],
      ["normal", 3],
      ["along", 2],
    ] as const)
      g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v * s), s));
    g.setAttribute("tone", new THREE.BufferAttribute(new Uint8Array(v * 4).fill(235), 4));
    const corners: number[] = [];
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        corners.push(a, b, a + 1, a + 1, b, b + 1);
      }
    g.setIndex(corners);
  }

  /** `line` is 3 numbers a point; `slip` is how far the rope has run. */
  lay(line: Float32Array, count: number, slip: number) {
    const { position, normal, along } = this.geometry.attributes;
    const curve = (this.curve ??= new THREE.CatmullRomCurve3(
      Array.from({ length: count }, () => V(0, 0, 0)),
      false,
      "centripetal"
    ));
    for (let i = 0; i < count; i++) curve.points[i].fromArray(line, i * 3);
    const [c, d, x, y, last, out] = Array.from({ length: 6 }, () => V(0, 0, 0));
    let run = 0;
    for (let i = 0; i < this.n; i++) {
      const t = i / (this.n - 1);
      curve.getPoint(t, c);
      curve.getTangent(t, d);
      if (i) run += last.distanceTo(c);
      last.copy(c);
      x.set(0, 0, 1).cross(d);
      if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
      x.normalize();
      y.crossVectors(d, x);
      for (let j = 0; j <= this.sides; j++) {
        const a = (j / this.sides) * TAU;
        const k = i * (this.sides + 1) + j;
        out.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
        normal.setXYZ(k, out.x, out.y, out.z);
        out.multiplyScalar(this.radius(t)).add(c);
        position.setXYZ(k, out.x, out.y, out.z);
        along.setXY(k, j / this.sides, run + slip);
      }
    }
    for (const a of [position, normal, along]) a.needsUpdate = true;
  }
}

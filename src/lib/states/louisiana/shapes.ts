/*
 * What lives over Louisiana's marsh: the brown pelican, built here joint by joint and feather by feather, on a glide
 * with its head drawn back; and one tuft of cordgrass. How they are lit, colored and moved is in shaders.ts.
 */
import {
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type BufferAttribute,
} from "three";
import { dice, mix, smooth } from "../numbers";
import { put, skin, type Joint, type V } from "../pieces";

/** What a piece is made of, for the shader. */
const FEATHERS = 0;
const HEAD = 1;
const BILL = 2;
const COVERTS = 3;
const FLIGHT = 4;
const EYE = 5;

const BODY: readonly Joint[] = [
  [-0.6, 0.05, 0, 0.012, 0.006],
  [-0.5, 0.05, 0, 0.066, 0.016],
  [-0.38, 0.04, 0, 0.088, 0.045],
  [-0.2, 0.015, 0, 0.122, 0.098],
  [0, 0, 0, 0.14, 0.128],
  [0.16, 0.01, 0, 0.122, 0.12],
  [0.29, 0.03, 0, 0.082, 0.09],
  [0.37, 0.05, 0, 0.03, 0.036],
];
/** The neck doubles back on itself, so the head rests on the shoulders. */
const NECK: readonly Joint[] = [
  [0.18, 0.01, 0, 0.082, 0.09],
  [0.31, 0.01, 0, 0.066, 0.072],
  [0.4, 0.045, 0, 0.05, 0.054],
  [0.42, 0.11, 0, 0.042, 0.046],
  [0.385, 0.165, 0, 0.041, 0.043],
  [0.385, 0.215, 0, 0.046, 0.044],
  [0.43, 0.24, 0, 0.05, 0.05],
  [0.49, 0.23, 0, 0.04, 0.041],
  [0.53, 0.215, 0, 0.026, 0.028],
];
const UPPER: readonly Joint[] = [
  [0.49, 0.232, 0, 0.03, 0.022],
  [0.6, 0.2, 0, 0.024, 0.013],
  [0.76, 0.145, 0, 0.021, 0.009],
  [0.9, 0.095, 0, 0.018, 0.009],
  [0.935, 0.075, 0, 0.007, 0.012],
];
const POUCH: readonly Joint[] = [
  [0.45, 0.175, 0, 0.02, 0.026],
  [0.55, 0.165, 0, 0.028, 0.042],
  [0.68, 0.132, 0, 0.024, 0.036],
  [0.81, 0.1, 0, 0.016, 0.02],
  [0.91, 0.078, 0, 0.006, 0.006],
];

/** Collects smooth skins and flat feathers into one shape. */
class Made {
  pos: number[] = [];
  nor: number[] = [];
  tint: number[] = [];
  index: number[] = [];
  corner(p: V, n: V, tint: V) {
    this.pos.push(...p);
    this.nor.push(...n);
    this.tint.push(...tint);
    return this.pos.length / 3 - 1;
  }
  skin(joints: readonly Joint[], along: number, around: number, kind: number) {
    const g = skin(joints, along, around);
    const base = this.pos.length / 3;
    const all = (name: string) => (g.getAttribute(name) as BufferAttribute).array as Float32Array;
    this.pos.push(...all("position"));
    this.nor.push(...all("normal"));
    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= around; i++) this.tint.push(kind, j / along, i / around);
    for (const v of g.index!.array) this.index.push(v + base);
    g.dispose();
  }
  /** A sheet, `at(u, v)`: across it and along it, each 0 to 1. */
  sheet(us: number, vs: number, kind: number, at: (u: number, v: number) => V, one = -1) {
    const base = this.pos.length / 3;
    for (let j = 0; j <= vs; j++)
      for (let i = 0; i <= us; i++) {
        const [u, v] = [i / us, j / vs];
        const [a, b, c, d] = [
          at(u - 0.01, v),
          at(u + 0.01, v),
          at(u, Math.max(0, v - 0.01)),
          at(u, v + 0.01),
        ];
        const x = b.map((n, k) => n - a[k]);
        const y = d.map((n, k) => n - c[k]);
        const n: V = [
          x[1] * y[2] - x[2] * y[1],
          x[2] * y[0] - x[0] * y[2],
          x[0] * y[1] - x[1] * y[0],
        ];
        const l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1);
        // a feather says which one it is; the sheet of small ones says where on the wing
        this.corner(
          at(u, v),
          [n[0] / l, n[1] / l, n[2] / l],
          [kind, one < 0 ? u : one + u * 0.9, v]
        );
      }
    for (let j = 0; j < vs; j++)
      for (let i = 0; i < us; i++) {
        const a = base + j * (us + 1) + i;
        this.index.push(a, a + us + 1, a + 1, a + 1, a + us + 1, a + us + 2);
      }
  }
}

/** The front edge of the wing, by how far out: forward to the wrist, then back to the tip. */
const front = (z: number) => 0.13 + 0.17 * smooth(0.08, 0.5, z) - 0.16 * smooth(0.52, 1.12, z);
const rear = (z: number) => -0.1 + 0.03 * smooth(0.1, 0.5, z) + 0.12 * smooth(0.5, 1.02, z);

/** On a glide, its bill along +x and its wings along z. The shader beats them. */
export function pelican(fine: boolean): BufferGeometry {
  const made = new Made();
  const n = fine ? 1 : 0.55;
  const steps = (v: number) => Math.max(5, Math.round(v * n));
  made.skin(BODY, steps(26), steps(20), FEATHERS);
  made.skin(NECK, steps(34), steps(18), HEAD);
  made.skin(UPPER, steps(12), steps(12), BILL);
  made.skin(POUCH, steps(14), steps(12), BILL);
  for (const side of [1, -1]) {
    made.skin(
      [
        [0.42, 0.247, side * 0.044, 0.002, 0.002],
        [0.432, 0.247, side * 0.044, 0.009, 0.011],
        [0.445, 0.247, side * 0.043, 0.002, 0.002],
      ],
      6,
      8,
      EYE
    );
    // the small feathers: one curved sheet from the front edge back
    made.sheet(steps(14), steps(26), COVERTS, (u, v) => {
      const z = mix(0.06, 1.0, v);
      const [a, b] = [front(z), rear(z)];
      const deep = 0.055 * (1 - v * 0.75);
      return [
        mix(a, b, u),
        0.045 + deep * Math.sin(Math.min(1, u * 1.35 + 0.12) * Math.PI) * 0.9 - 0.012 * v,
        side * z,
      ];
    });
    // the long ones behind them: short along the arm, then the fingers of the hand
    const [arm, hand] = [fine ? 15 : 10, 8];
    for (let i = 0; i < arm + hand; i++) {
      const out = i < arm ? i / arm : (i - arm) / (hand - 1);
      const z = i < arm ? mix(0.08, 0.6, out) : mix(0.62, 0.99, out);
      const [x, y] = [rear(z) + 0.05, 0.04 - i * 0.0011];
      const long = i < arm ? 0.17 + 0.02 * Math.sin(i * 2.1) : mix(0.3, 0.4, Math.sin(out * 2.2));
      // from straight back at the elbow to almost straight out at the tip
      const turn = i < arm ? 0.1 + out * 0.16 : mix(0.34, 1.32, out ** 0.85);
      const wide = i < arm ? 0.03 : mix(0.034, 0.024, out);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      made.sheet(
        2,
        5,
        FLIGHT,
        (u, v) => {
          const w = wide * (u - 0.5) * 2 * Math.min(1, Math.sqrt(Math.max(0, 1 - v ** 5)) + 0.04);
          return [
            x - c * long * v + s * w,
            y - 0.012 * v * v + 0.004 * Math.cos((u - 0.5) * 3) + (u - 0.5) * 0.008,
            side * (z + s * long * v + c * w),
          ];
        },
        i
      );
    }
  }
  // the tail, a short fan
  for (let i = 0; i < 7; i++) {
    const turn = (i - 3) * 0.13;
    made.sheet(
      2,
      3,
      FLIGHT,
      (u, v) => {
        const w = 0.026 * (u - 0.5) * 2 * Math.sqrt(Math.max(0, 1 - v ** 6));
        return [-0.46 - 0.2 * v, 0.052 + 0.002 * i, Math.sin(turn) * 0.2 * v + (i - 3) * 0.012 + w];
      },
      40 + i
    );
  }
  const g = new BufferGeometry();
  put(g, "position", made.pos, 3);
  put(g, "normal", made.nor, 3);
  put(g, "tint", made.tint, 3);
  g.setIndex(made.index);
  return g;
}

/** Tufts of cordgrass, each standing anywhere in a square that goes with the visitor (the shader puts it there). */
export function tufts(count: number, blades: number): InstancedBufferGeometry {
  const next = dice(77);
  const pos: number[] = [];
  const tip: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 6.283 + next();
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = 0.05 + next() * 0.24;
    const high = 0.62 + next() * 0.5;
    const lean = 0.16 + next() * 0.4;
    const w = 0.021 + next() * 0.014;
    const at = (t: number, off: number): V => [
      c * (r + lean * t * t) - s * off,
      high * t * (1 - 0.18 * t * t),
      s * (r + lean * t * t) + c * off,
    ];
    const shade = next();
    const put3 = (t: number, off: number) => {
      pos.push(...at(t, off));
      tip.push(t, shade);
    };
    // two steps up, then the point
    put3(0, -w);
    put3(0, w);
    put3(0.55, -w * 0.8);
    put3(0, w);
    put3(0.55, w * 0.8);
    put3(0.55, -w * 0.8);
    put3(0.55, -w * 0.8);
    put3(0.55, w * 0.8);
    put3(1, 0);
  }
  const g = new InstancedBufferGeometry();
  put(g, "position", pos, 3);
  put(g, "tip", tip, 2);
  const at = Float32Array.from({ length: count * 4 }, next);
  g.setAttribute("at", new InstancedBufferAttribute(at, 4));
  g.instanceCount = count;
  return g;
}

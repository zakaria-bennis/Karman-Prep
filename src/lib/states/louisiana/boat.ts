/*
 * A Gulf shrimp boat, the kind that works out of Grand Isle: a white wooden hull, the wheelhouse forward, a mast
 * with two long outriggers raised either side of it, and the green nets hung up from them to dry. Its bow is at
 * +x and the water is at 0. `tint` says what each piece is made of; how it is painted is in creatures.ts. A
 * skiff, tied at the pier, is here too.
 */
import { BufferGeometry } from "three";
import { loft, type Ring } from "../loft";
import { put, type V } from "../pieces";
import { Wood } from "./shapes";

export const HULL = 10;
export const CABIN = 11;
export const GLASS = 12;
export const STEEL = 13;
export const NET = 14;
export const GEAR = 15;
export const SKIFF = 16;
export const RING = 17;
export const BASKET = 18;

/** Where its lamps are: the mast head, two floods over the deck, and the red and green at its sides. */
export const BOAT_LAMPS: readonly (readonly [...V, kind: number])[] = [
  [0.9, 8.45, 0, 0],
  [0.95, 3.45, 0.95, 1],
  [0.95, 3.45, -0.95, 1],
  [3.2, 3.2, 1.38, 2],
  [3.2, 3.2, -1.38, 3],
];

const RINGS: readonly Ring[] = [
  [-6.55, 0.4, 0.05, 0.05, 0.05],
  [-6.48, 0.15, 1.5, 0.95, 0.9],
  [-6.0, 0.12, 1.85, 0.98, 1.0],
  [-3.5, 0.1, 2.08, 0.98, 1.0],
  [0, 0.1, 2.14, 1.02, 1.05],
  [3.0, 0.25, 1.96, 1.1, 1.2],
  [5.0, 0.5, 1.34, 1.2, 1.3],
  [6.2, 0.82, 0.55, 1.2, 1.4],
  [6.75, 1.05, 0.05, 1.1, 1.3],
];

/** Adds a lofted skin to a pile of wood. Its grain is how far along it a point is, and how far round. */
function hull(
  made: Wood,
  rings: readonly Ring[],
  kind: number,
  along: number,
  around: number,
  round: number
) {
  const g = loft(rings, { along, around, round });
  const base = made.pos.length / 3;
  const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
  for (let i = 0; i < p.count; i++) {
    made.pos.push(p.getX(i), p.getY(i), p.getZ(i));
    made.nor.push(n.getX(i), n.getY(i), n.getZ(i));
    made.tint.push(kind, 1, 0);
    made.grain.push(p.getX(i), (i % (around + 1)) / around);
  }
  made.index.push(...Array.from(g.index!.array, (v) => v + base));
}

export function boat(): BufferGeometry {
  const made = new Wood();
  hull(made, RINGS, HULL, 40, 28, 3.4);
  const deck = 1.08;
  // the wheelhouse: its roof with a brow over the windows, the glass, a door, and a band of green under the eaves
  made.box([2.8, deck + 1.1, 0], [3.2, 2.2, 2.5], CABIN, 1, 0);
  made.box([2.8, deck + 2.06, 0], [3.24, 0.2, 2.54], CABIN, 0.86, 0);
  made.box([2.95, deck + 2.26, 0], [3.9, 0.12, 2.9], CABIN, 0.8, 1);
  for (const z of [-0.78, 0, 0.78])
    made.box([4.41, deck + 1.42, z], [0.03, 0.74, 0.62], GLASS, 1, z);
  for (const side of [-1, 1]) {
    for (const x of [2.45, 3.5])
      made.box([x, deck + 1.42, side * 1.26], [0.8, 0.66, 0.03], GLASS, 1, x);
    made.box([1.62, deck + 0.95, side * 1.255], [0.66, 1.76, 0.02], CABIN, 0.86, 2);
    made.box([1.62, deck + 1.45, side * 1.27], [0.36, 0.4, 0.02], GLASS, 1, 3);
    // a life ring by the door, and old tires down the side for fenders
    made.ring([0.86, deck + 1.25, side * 1.27], 0.26, 0.065, RING, 1, 0);
    for (const x of [-4.2, -1.6, 1.0, 3.4])
      made.ring(
        [x, 0.78 + Math.max(0, x) * 0.05, side * (2.16 - Math.max(0, x - 2) * 0.09)],
        0.3,
        0.115,
        RING,
        0,
        x
      );
  }
  made.box([1.19, deck + 1.42, 0.45], [0.03, 0.62, 0.74], GLASS, 1, 9);
  // on the roof: a radar, a horn, and a whip of an aerial
  made.post([3.3, deck + 2.32, 0], [3.3, deck + 2.62, 0], 0.05, STEEL, 1, 1, 6);
  made.post([3.3, deck + 2.62, 0], [3.3, deck + 2.76, 0], 0.3, CABIN, 1, 5, 12, 0.24);
  made.post([2.0, deck + 2.32, -0.9], [1.85, deck + 4.6, -0.9], 0.012, STEEL, 0.6, 2, 4);
  made.box([4.3, deck + 2.42, 0.6], [0.3, 0.14, 0.14], GEAR, 0.7, 3);
  // the working deck: the winch, a hatch, baskets, and the gallows over the stern
  made.box([-0.2, deck + 0.42, 0], [0.9, 0.85, 1.5], GEAR, 0.7, 1);
  made.post([-0.2, deck + 0.75, -0.9], [-0.2, deck + 0.75, 0.9], 0.2, GEAR, 0.7, 2, 10, 0.2);
  made.box([-2.9, deck + 0.14, 0], [1.7, 0.3, 1.7], GEAR, 1, 2);
  for (const [x, z] of [
    [-4.3, 0.7],
    [-4.5, -0.5],
    [-3.9, -1.2],
  ])
    made.post([x, deck, z], [x, deck + 0.42, z], 0.3, BASKET, 1, x, 10, 0.36);
  for (const z of [-1.35, 1.35])
    made.post([-5.5, deck - 0.1, z], [-5.5, deck + 2.3, z * 0.92], 0.06, STEEL, 1, z);
  made.box([-5.5, deck + 2.3, 0], [0.1, 0.1, 2.6], STEEL, 1, 3);
  // the mast, its crosstree, the two outriggers, and the wires that hold them
  const top: V = [0.9, 8.3, 0];
  made.post([0.9, deck, 0], top, 0.085, STEEL, 1, 0, 8, 0.05);
  made.box([0.9, 6.6, 0], [0.08, 0.08, 1.5], STEEL, 1, 4);
  const tips: V[] = [];
  for (const side of [-1, 1]) {
    const tip: V = [0.35, 7.25, side * 5.5];
    tips.push(tip);
    made.post([0.8, deck + 0.5, side * 1.1], tip, 0.06, STEEL, 1, side, 8, 0.04);
    made.post(top, tip, 0.014, STEEL, 0.6, 5, 4);
    made.post(tip, [-5.5, deck + 2.3, side * 1.2], 0.014, STEEL, 0.6, 6, 4);
    made.post(top, [-6.3, deck + 0.05, side * 1.3], 0.012, STEEL, 0.6, 7, 4);
    made.post([0.9, 6.6, side * 0.75], [0.6, 3.6, side * 2.4], 0.012, STEEL, 0.6, 8, 4);
    // an otter board, hung part way out
    made.box([0.52, 4.25, side * 3.3], [1.25, 0.8, 0.07], GEAR, 0.9, 5, 0, [0, side * 0.25]);
  }
  made.post(top, [6.6, 2.15, 0], 0.012, STEEL, 0.6, 8, 4);
  const g = made.done();
  nets(g, tips, deck);
  return g;
}

/** The nets, hung from each outrigger's tip to the gallows to dry: a long green drape, gathered in folds. */
function nets(g: BufferGeometry, tips: readonly V[], deck: number) {
  const pos = Array.from(g.getAttribute("position").array);
  const nor = Array.from(g.getAttribute("normal").array);
  const tint = Array.from(g.getAttribute("tint").array);
  const grain = Array.from(g.getAttribute("grain").array);
  const index = Array.from(g.index!.array);
  const [across, down] = [22, 6];
  for (const tip of tips) {
    const side = Math.sign(tip[2]);
    const end: V = [-5.5, deck + 2.3, side * 1.2];
    const base = pos.length / 3;
    for (let i = 0; i <= across; i++) {
      const t = i / across;
      // the top hangs in a curve between the tip and the gallows, and the net falls from it in folds
      const head: V = [0, 1, 2].map((k) => tip[k] + (end[k] - tip[k]) * t) as V;
      head[1] -= Math.sin(t * Math.PI) * 1.1;
      const long = 0.25 + 1.55 * Math.sin(t ** 0.8 * Math.PI) ** 0.7;
      for (let j = 0; j <= down; j++) {
        const s = j / down;
        const fold = Math.sin(t * 34) * 0.1 * (0.3 + s);
        pos.push(head[0] + fold * 0.5, head[1] - long * s, head[2] - side * (0.2 * s * s) + fold);
        nor.push(0.2 + Math.cos(t * 34) * 0.5, 0.1, side);
        tint.push(NET, 0.55 + 0.45 * Math.cos(t * 34), 0);
        grain.push(t * 12, s * long);
      }
    }
    for (let i = 0; i < across; i++)
      for (let j = 0; j < down; j++) {
        const a = base + i * (down + 1) + j;
        const b = a + down + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "tint", tint, 3);
  put(g, "grain", grain, 2);
  g.setIndex(index);
}

/** A flat-bottomed aluminum skiff with an outboard, 4 long and open, its bow at +x. */
export function skiff(): BufferGeometry {
  const made = new Wood();
  // along it: where, half its width, how deep it is, and how high its bottom is
  const ribs: readonly [number, number, number, number][] = [
    [-2.0, 0.68, 0.42, 0.04],
    [-1.0, 0.72, 0.42, 0.03],
    [0.3, 0.72, 0.43, 0.03],
    [1.2, 0.6, 0.45, 0.06],
    [1.8, 0.37, 0.47, 0.14],
    [2.15, 0.1, 0.46, 0.25],
  ];
  const steps = 20;
  const across = [-1, -0.82, -0.4, 0, 0.4, 0.82, 1];
  const at = (t: number) => {
    const f = Math.min(ribs.length - 1.001, t * (ribs.length - 1));
    const [a, b] = [ribs[Math.floor(f)], ribs[Math.floor(f) + 1]];
    const k = f - Math.floor(f);
    const e = k * k * (3 - 2 * k);
    return a.map((v, i) => v + (b[i] - v) * (i === 0 ? k : e));
  };
  const point = (t: number, i: number): V => {
    const [x, wide, deep, keel] = at(t);
    const side = Math.abs(across[i]) === 1;
    return [
      x,
      keel + (side ? deep : 0) - (across[i] === 0 ? 0.02 : 0),
      across[i] * wide * (side ? 1 : 1.02),
    ];
  };
  const base = made.pos.length / 3;
  for (let j = 0; j <= steps; j++)
    for (let i = 0; i < across.length; i++) {
      const p = point(j / steps, i);
      // the way the skin faces: across the two ways it runs
      const [a, b] = [
        point(Math.min(1, j / steps + 0.02), i),
        point(Math.max(0, j / steps - 0.02), i),
      ];
      const [c, d] = [
        point(j / steps, Math.min(across.length - 1, i + 1)),
        point(j / steps, Math.max(0, i - 1)),
      ];
      const [u, v] = [a.map((n, k) => n - b[k]), c.map((n, k) => n - d[k])];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n) || 1;
      made.pos.push(...p);
      made.nor.push(n[0] / l, n[1] / l, n[2] / l);
      made.tint.push(SKIFF, 1, 0);
      made.grain.push(p[0], i / (across.length - 1));
    }
  for (let j = 0; j < steps; j++)
    for (let i = 0; i < across.length - 1; i++) {
      const a = base + j * across.length + i;
      const b = a + across.length;
      made.index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  // its square stern, two seats, the outboard with its tiller, and a red fuel can
  made.box([-2.0, 0.25, 0], [0.03, 0.42, 1.34], SKIFF, 0.9, 1);
  for (const x of [-0.85, 0.55]) made.box([x, 0.36, 0], [0.3, 0.04, 1.42], GEAR, 1.05, 4);
  made.box([1.75, 0.5, 0], [0.7, 0.03, 0.74], GEAR, 1.05, 5);
  made.box([-2.2, 0.62, 0], [0.3, 0.22, 0.2], GEAR, 0.7, 6);
  made.box([-2.2, 0.75, 0], [0.26, 0.05, 0.17], GEAR, 0.35, 6);
  made.box([-2.17, 0.2, 0], [0.1, 0.64, 0.1], STEEL, 0.8, 6);
  made.post([-2.05, 0.6, 0], [-1.5, 0.72, 0.12], 0.02, STEEL, 0.6, 7, 6);
  made.box([-1.5, 0.19, -0.3], [0.34, 0.27, 0.22], GEAR, 0.1, 8);
  return made.done();
}

/*
 * The lie of the marsh: where the two banks run beside the water the visitor drifts down, the mud at their edge,
 * and where each clump of cordgrass stands. The left bank ends in a point before the pier does, and past it the
 * Gulf is open.
 */
import { BufferGeometry } from "three";
import { dice, smooth } from "../numbers";
import { put, type Spot } from "../pieces";

/** A bank: which side of the water it is on, where it starts and where its point is. */
type Bank = { side: -1 | 1; from: number; to: number; edge: (z: number) => number };
const BANKS: readonly Bank[] = [
  {
    side: -1,
    from: 14,
    to: -39,
    edge: (z) => -3.5 - 1.25 * Math.sin(z * 0.13 + 1) - 0.5 * Math.sin(z * 0.37 + 2),
  },
  {
    side: 1,
    from: 14,
    to: -27,
    edge: (z) => 8.2 + 1.2 * Math.sin(z * 0.11) + 0.5 * Math.sin(z * 0.29 + 1),
  },
];
/** How far from the water's middle a bank's edge is at `z`: it turns away to its point over its last few steps. */
const edgeAt = (bank: Bank, z: number) =>
  bank.edge(z) + bank.side * 14 * smooth(bank.to + 7, bank.to - 0.5, z) ** 2;

/** Mud at the water's edge and the flat behind it, for both banks. `tint` is how far in from the water. */
export function banks(): BufferGeometry {
  const pos: number[] = [];
  const tint: number[] = [];
  const index: number[] = [];
  // how far in from the edge, and how high the ground is there
  const across: readonly [number, number][] = [
    [-0.7, -0.2],
    [-0.15, -0.02],
    [0.12, 0.07],
    [0.5, 0.15],
    [1.4, 0.2],
    [6, 0.22],
    [26, 0.22],
  ];
  for (const bank of BANKS) {
    const first = pos.length / 3;
    const steps = Math.round((bank.from - bank.to) / 0.5);
    for (let j = 0; j <= steps; j++) {
      const z = bank.from - j * 0.5;
      const e = edgeAt(bank, z);
      for (const [d, y] of across) {
        const ragged = d < 1 ? Math.sin(z * 2.3 + d * 5) * 0.07 + Math.sin(z * 5.1) * 0.035 : 0;
        pos.push(e + bank.side * (d + ragged), y, z);
        tint.push(d, 0, 0);
      }
    }
    const row = across.length;
    for (let j = 0; j < steps; j++)
      for (let i = 0; i < row - 1; i++) {
        const a = first + j * row + i;
        const b = a + row;
        if (bank.side > 0) index.push(a, a + 1, b, a + 1, b + 1, b);
        else index.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "tint", tint, 3);
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Every clump of cordgrass: thick along both banks, shorter at the water's edge and taller behind. `sway` is 1
 *  for the ones near enough the water to be seen in it, and a little less for the rest. */
export function grass(small: boolean): Spot[] {
  const next = dice(1803);
  const spots: Spot[] = [];
  for (const bank of BANKS) {
    const near = bank.side < 0;
    const along = (near ? 0.34 : 0.5) * (small ? 1.35 : 1);
    const rows = near ? 12 : 8;
    for (let z = bank.from; z > bank.to - 0.4; z -= along)
      for (let r = 0; r < rows; r++) {
        const d = 0.22 + r * (near ? 0.4 : 0.55) + next() * 0.3;
        const at = z + (next() - 0.5) * along * 1.6;
        const x = edgeAt(bank, at) + bank.side * d;
        const height = (0.74 + 0.55 * smooth(0, 2.2, d) + next() * 0.3) * (near ? 1 : 1.12);
        spots.push({
          at: [x, 0.05 + 0.15 * smooth(0, 1.2, d), at],
          size: height,
          turn: next() * 6.28,
          seed: next(),
          sway: r < 5 ? 1 : 0.9,
        });
      }
  }
  return spots;
}

/** The crab-trap floats: a line of them between the visitor's way and the pier. */
export function floats(): Spot[] {
  const next = dice(88);
  return [-13.5, -15.6, -18.1, -20.2, -22.9].map((z, i) => ({
    at: [1.35 + Math.sin(i * 1.7) * 0.5, 0.02, z + (next() - 0.5) * 0.4],
    size: 1,
    turn: next() * 6.28,
    seed: i % 2 ? 0.2 : 0.7,
    sway: 1,
  }));
}

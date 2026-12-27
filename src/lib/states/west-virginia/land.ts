/*
 * The ground at Blackwater Falls: a ledge of sandstone bent like a horseshoe, the river that comes over it, the
 * pool under it, and the slopes to both sides. Everything that stands here asks this file how high the ground is.
 */
import { BufferAttribute, BufferGeometry } from "three";
import { mix, smooth } from "../numbers";
import { put } from "../pieces";

/** The middle of the falls, how high the ledge is, and half the width of the river that comes over it. */
export const MID = 3.1;
export const LIP = 6.6;
export const HALF = 3.5;
/** Where the ledge is farthest back. */
const BACK = -14.5;

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth lumps, 0 to 1. */
export function lumps(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j].map((v) => v * v * (3 - 2 * v));
  const row = (k: number) => hash(i, k) * (1 - f) + hash(i + 1, k) * f;
  return row(j) * (1 - g) + row(j + 1) * g;
}

/** How far back the top of the ledge is at x: the sides of the horseshoe come forward past the visitor. */
export const edge = (x: number) =>
  BACK +
  0.062 * (x - MID) ** 2 +
  (lumps(x * 0.9, 3) - 0.5) * 0.7 +
  (lumps(x * 2.7, 8) - 0.5) * 0.25;

/** How far the rock stands out from the edge at a height v (0 the pool, 1 the lip): beds of stone, each a step. */
function steps(x: number, v: number): number {
  const beds = 5.5;
  const at = (1 - v) * beds + (lumps(x * 0.35, 21) - 0.5) * 0.9;
  const bed = Math.floor(at);
  const f = at - bed;
  // each bed is a face that hardly leans, then a shelf
  const lean = (bed + 0.16 * f + 0.84 * smooth(0.76, 0.98, f)) / beds;
  const broken = (lumps(x * 1.5 + bed * 7.3, bed * 3.1) - 0.5) * 0.5;
  return Math.max(0, lean) * 1 + broken * Math.min(1, (1 - v) * 4) * 0.55;
}
const side = (x: number) => smooth(HALF - 0.4, HALF + 3.5, Math.abs(x - MID));

/** The rock face: at x, and v of the way up it. */
export function face(x: number, v: number): [number, number, number] {
  const wide = 1.7 + side(x) * 3.4;
  const y = v * (LIP - 0.14 + side(x) * 0.84) - (1 - v) * 0.5;
  return [x, y, edge(x) + steps(x, v) * wide + (lumps(x * 5, v * 16) - 0.5) * 0.13];
}
/** The water's own way down: it clears the small steps and breaks on the big ones. */
export function fall(x: number, v: number): [number, number, number] {
  // the farthest the rock stands out around here, so that no knob of it comes through the water
  const y = v * LIP + 0.02;
  const beside = (y + 0.5) / (LIP + 0.36);
  let z = -99;
  for (const dx of [-0.16, 0, 0.16])
    for (const dv of [-0.045, -0.02, 0, 0.02])
      z = Math.max(z, face(x + dx, Math.min(1, Math.max(0, beside + dv)))[2]);
  const free = edge(x) + 0.12 + Math.sqrt(Math.max(0, 1 - v)) * 1.35;
  return [x, y, Math.max(z + 0.12, free)];
}
/** The ground above the ledge, `back` behind its edge: the river's bed, and banks that climb away from it. */
export function top(x: number, back: number): [number, number, number] {
  const bend = Math.sin(back * 0.12) * 0.9 * smooth(3, 16, back);
  const off = Math.abs(x - MID - bend);
  const bank = smooth(HALF - 0.5, HALF + 1, off) * 0.7 + Math.max(0, off - HALF - 0.6) * 0.24;
  const y = LIP - 0.3 + bank + (lumps(x * 0.7, back * 0.6) - 0.4) * 0.35 * smooth(0, 1, bank);
  return [x, mix(face(x, 1)[1], y, smooth(0, 0.9, back)), edge(x) - back];
}

/** A cloth of points over (0..1, 0..1). */
export function cloth(
  across: number,
  up: number,
  at: (u: number, v: number) => [number, number, number]
): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      pos.push(...at(i / across, j / up));
      uv.push(i / across, j / up);
    }
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "uv", uv, 2);
  g.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
  g.computeVertexNormals();
  return g;
}

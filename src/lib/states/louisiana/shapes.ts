/*
 * What stands in the marsh behind Grand Isle: the fishing pier, plank by plank, the old pilings the pelican sits
 * on, cordgrass, the mud bank it grows from, the crab-trap floats and the skiff. All of them are built here, point
 * by point; the pelican is in pelican.ts and the shrimp boat in boat.ts. How they are lit and colored is in
 * things.ts.
 */
import { BufferGeometry, SphereGeometry } from "three";
import { dice } from "../numbers";
import { put, type V } from "../pieces";

/** What a piece is made of. The shader reads it from the first number of `tint`. */
export const PLANK = 0;
export const POST = 1;
export const TIN = 2;
export const ROPE = 3;
export const LAMP = 4;

/** The pier: the middle of its deck, how wide and how high it is, and where it starts and ends. */
export const PIER = { x: 4.0, wide: 1.5, deck: 1.02, from: 9, to: -46, head: 3.6 };
/** Where the skiff is tied. */
export const SKIFF_AT: V = [2.5, 0, -28];

/** Collects boxes and posts of wood. `tint` is what it is made of, how light, and a number of its own; `grain`
 *  is how far along the grain and across it a point is, so the shader can draw the wood's lines. */
export class Wood {
  pos: number[] = [];
  nor: number[] = [];
  tint: number[] = [];
  grain: number[] = [];
  index: number[] = [];

  private corner(
    p: V,
    n: V,
    kind: number,
    light: number,
    own: number,
    along: number,
    across: number
  ) {
    this.pos.push(...p);
    this.nor.push(...n);
    this.tint.push(kind, light, own);
    this.grain.push(along, across);
    return this.pos.length / 3 - 1;
  }

  /** A box round `mid`, turned by `turn` about the upright. Its grain runs along its longest side. */
  box(
    mid: V,
    size: V,
    kind: number,
    light: number,
    own: number,
    turn = 0,
    lean: [number, number] = [0, 0]
  ) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const long = size.indexOf(Math.max(...size));
    const place = (q: V): V => {
      // leaning: the top goes over as far as its height
      const [x, y, z] = [q[0] + lean[0] * q[1], q[1], q[2] + lean[1] * q[1]];
      return [mid[0] + x * c - z * s, mid[1] + y, mid[2] + x * s + z * c];
    };
    for (let axis = 0; axis < 3; axis++)
      for (const side of [-1, 1]) {
        const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
        const n: V = [0, 0, 0];
        n[axis] = side;
        const normal: V = [n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c];
        const ids = [-1, 1].flatMap((a) =>
          [-1, 1].map((b) => {
            const q: V = [0, 0, 0];
            q[axis] = (side * size[axis]) / 2;
            q[u] = (a * size[u]) / 2;
            q[v] = (b * size[v]) / 2;
            const across = long === axis ? q[u] + q[v] : q[long === u ? v : u] + q[axis];
            return this.corner(place(q), normal, kind, light, own, q[long], across);
          })
        );
        if (side > 0) this.index.push(ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]);
        else this.index.push(ids[0], ids[1], ids[2], ids[1], ids[3], ids[2]);
      }
  }

  /** A round post from `foot` to `top`, with a flat end on it. */
  post(foot: V, top: V, r: number, kind: number, light: number, own: number, sides = 10, end = r) {
    const high = Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]);
    const rings = Math.max(2, Math.round(high / 0.6) + 1);
    const first = this.pos.length / 3;
    for (let j = 0; j < rings; j++) {
      const t = j / (rings - 1);
      const at: V = [0, 1, 2].map((k) => foot[k] + (top[k] - foot[k]) * t) as V;
      const wide = r + (end - r) * t;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const n: V = [Math.cos(a), 0, Math.sin(a)];
        this.corner(
          [at[0] + n[0] * wide, at[1], at[2] + n[2] * wide],
          n,
          kind,
          light,
          own,
          t * high,
          (i / sides) * 6.2832 * r
        );
      }
    }
    for (let j = 0; j < rings - 1; j++)
      for (let i = 0; i < sides; i++) {
        const a = first + j * (sides + 1) + i;
        const b = a + sides + 1;
        this.index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    // its top, cut flat: the rings of the wood show there
    const mid = this.corner(top, [0, 1, 0], kind, light + 0.25, own + 0.5, 0, 0);
    for (let i = 0; i < sides; i++) {
      const [a, b] = [i, i + 1].map((k) => {
        const ang = (k / sides) * Math.PI * 2;
        return this.corner(
          [top[0] + Math.cos(ang) * end, top[1], top[2] + Math.sin(ang) * end],
          [0, 1, 0],
          kind,
          light + 0.25,
          own + 0.5,
          Math.cos(ang) * end,
          Math.sin(ang) * end
        );
      });
      this.index.push(mid, b, a);
    }
  }

  /** A ring that lies flat against a wall facing z: a tire, a life ring. */
  ring(mid: V, big: number, thick: number, kind: number, light: number, own: number) {
    const [around, tube] = [18, 8];
    const first = this.pos.length / 3;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      for (let j = 0; j <= tube; j++) {
        const b = (j / tube) * Math.PI * 2;
        const out = big + Math.cos(b) * thick;
        const n: V = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
        const at: V = [
          mid[0] + Math.cos(a) * out,
          mid[1] + Math.sin(a) * out,
          mid[2] + n[2] * thick,
        ];
        this.corner(at, n, kind, light, own, a, b);
      }
    }
    for (let i = 0; i < around; i++)
      for (let j = 0; j < tube; j++) {
        const a = first + i * (tube + 1) + j;
        const b = a + tube + 1;
        this.index.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }

  done(): BufferGeometry {
    const g = new BufferGeometry();
    put(g, "position", this.pos, 3);
    put(g, "normal", this.nor, 3);
    put(g, "tint", this.tint, 3);
    put(g, "grain", this.grain, 2);
    g.setIndex(this.index);
    return g;
  }
}

/** The fishing pier: a deck of planks on pairs of pilings, a rail down its far side, and at its end a wider
 *  head with a tin roof over a bench and a lamp on a post. */
export function pier(): BufferGeometry {
  const made = new Wood();
  const next = dice(1699);
  const { x, wide, deck, from, to, head } = PIER;
  // planks, each a little different, and one or two gone
  let n = 0;
  for (let z = from; z > to - head; z -= 0.21, n++) {
    if (n === 61 || n === 148) continue;
    const onHead = z < to;
    const mid = onHead ? x - 0.7 : x;
    const long = (onHead ? wide + 2.6 : wide) + next() * 0.12;
    made.box(
      [mid + (next() - 0.5) * 0.05, deck - 0.03 + (next() - 0.5) * 0.012, z],
      [long, 0.05, 0.185],
      PLANK,
      0.72 + next() * 0.4,
      next(),
      (next() - 0.5) * 0.012
    );
  }
  // the beams the planks lie on
  for (const side of [-0.52, 0.52])
    made.box([x + side, deck - 0.14, (from + to) / 2], [0.09, 0.17, from - to], POST, 0.55, next());
  // pairs of pilings, a cap across each pair; the far ones stand up to carry the rail
  const rail = deck + 0.98;
  for (let z = from - 1; z > to - head - 0.5; z -= 2.75) {
    const onHead = z < to + 0.5;
    const [left, right] = onHead
      ? [x - 0.7 - (wide + 2.6) / 2, x + wide / 2]
      : [x - wide / 2, x + wide / 2];
    made.box(
      [(left + right) / 2, deck - 0.3, z],
      [right - left + 0.36, 0.15, 0.15],
      POST,
      0.6,
      next()
    );
    for (const [at, far] of [
      [left - 0.03, false],
      [right + 0.03, true],
    ] as const) {
      const lean: [number, number] = [(next() - 0.5) * 0.05, (next() - 0.5) * 0.05];
      // every third one on the near side is a mooring post
      const tall = far
        ? rail + 0.06
        : Math.round((from - z) / 2.75) % 3 === 1
          ? deck + 0.62 + next() * 0.2
          : deck + 0.1;
      const r = 0.105 + next() * 0.025;
      made.post(
        [at - lean[0] * 1.6, -0.6, z - lean[1] * 1.6],
        [at + lean[0] * tall, tall, z + lean[1] * tall],
        r,
        POST,
        0.75 + next() * 0.3,
        next() * 9,
        10,
        r * 0.9
      );
    }
  }
  for (const [high, size] of [
    [rail, [0.11, 0.05, from - to + head]],
    [deck + 0.52, [0.045, 0.09, from - to + head]],
  ] as const)
    made.box(
      [x + wide / 2 + 0.03, high, (from + to - head) / 2],
      size as V,
      PLANK,
      0.95,
      next() * 4
    );

  // the head of the pier: four posts and a tin roof, a bench under it, and the lamp post at its near corner
  const [hx, hz] = [x - 0.4, to - head / 2];
  const eave = deck + 2.15;
  for (const [dx, dz] of [
    [-1.25, -1.2],
    [1.25, -1.2],
    [-1.25, 1.2],
    [1.25, 1.2],
  ])
    made.box([hx + dx, (deck + eave) / 2, hz + dz], [0.1, eave - deck, 0.1], POST, 0.8, next() * 5);
  for (const side of [-1, 1]) {
    // each side of the roof, tipped up to the ridge
    const first = made.pos.length / 3;
    made.box([0, 0, 0], [1.75, 0.03, 3.1], TIN, 0.9 + side * 0.08, 3);
    for (let i = first; i < made.pos.length / 3; i++) {
      const [px, py, pz] = [made.pos[i * 3], made.pos[i * 3 + 1], made.pos[i * 3 + 2]];
      const [c, s] = [Math.cos(0.42 * side), Math.sin(0.42 * side)];
      made.pos[i * 3] = hx + side * 0.8 + px * c + py * s;
      made.pos[i * 3 + 1] = eave + 0.36 - px * s * 1 + py * c;
      made.pos[i * 3 + 2] = hz + pz;
      const [nx, ny] = [made.nor[i * 3], made.nor[i * 3 + 1]];
      made.nor[i * 3] = nx * c + ny * s;
      made.nor[i * 3 + 1] = -nx * s + ny * c;
    }
  }
  made.box([hx, deck + 0.45, hz - 0.9], [2.0, 0.05, 0.32], PLANK, 1, 2.2);
  for (const dx of [-0.85, 0.85])
    made.box([hx + dx, deck + 0.22, hz - 0.9], [0.06, 0.44, 0.28], POST, 0.8, 1.2);
  const lamp: V = [x - 0.7 - (wide + 2.6) / 2 + 0.12, deck + 2.3, to - 0.25];
  made.box([lamp[0], (deck + lamp[1]) / 2, lamp[2]], [0.08, lamp[1] - deck, 0.08], POST, 0.8, 7);
  made.box([lamp[0] - 0.22, lamp[1], lamp[2]], [0.5, 0.05, 0.05], POST, 0.8, 7.5);
  // the lamp: a glass under a tin hood
  made.post(
    [lamp[0] - 0.42, lamp[1] - 0.27, lamp[2]],
    [lamp[0] - 0.42, lamp[1] - 0.1, lamp[2]],
    0.065,
    LAMP,
    1,
    0,
    10,
    0.085
  );
  made.post(
    [lamp[0] - 0.42, lamp[1] - 0.1, lamp[2]],
    [lamp[0] - 0.42, lamp[1] - 0.01, lamp[2]],
    0.14,
    TIN,
    0.7,
    2,
    10,
    0.02
  );
  // a ladder down to the skiff
  for (const dz of [-0.24, 0.24])
    made.box(
      [x - wide / 2 - 0.1, deck / 2 + 0.1, SKIFF_AT[2] + 1.6 + dz],
      [0.05, deck + 0.5, 0.05],
      POST,
      0.8,
      4.4 + dz
    );
  for (let y = 0.2; y < deck; y += 0.28)
    made.box([x - wide / 2 - 0.1, y, SKIFF_AT[2] + 1.6], [0.04, 0.04, 0.5], PLANK, 0.9, y);
  return made.done();
}
/** Where the lamp at the pier's head hangs. */
export const LANTERN: V = [
  PIER.x - 0.7 - (PIER.wide + 2.6) / 2 - 0.3,
  PIER.deck + 2.06,
  PIER.to - 0.25,
];

/** Three old pilings that stand alone in the water, what is left of an older pier. The pelican sits on the
 *  tallest, whose top is at 0, 0, 0. */
export const PERCH_TOP = 1.32;
export function perch(): BufferGeometry {
  const made = new Wood();
  made.post([0.05, -PERCH_TOP - 0.6, 0.03], [0, 0, 0], 0.15, POST, 0.9, 2.3, 14, 0.125);
  made.post([-0.62, -PERCH_TOP - 0.6, -0.55], [-0.72, -0.42, -0.6], 0.13, POST, 0.8, 5.1, 12, 0.11);
  made.post([0.5, -PERCH_TOP - 0.6, -1.1], [0.62, -0.78, -1.16], 0.12, POST, 0.85, 7.7, 12, 0.1);
  // a turn of old rope round the tallest
  for (let i = 0; i < 3; i++)
    made.post(
      [0.03, -0.42 - i * 0.045, 0.02],
      [0.03, -0.39 - i * 0.045, 0.02],
      0.158,
      ROPE,
      0.9,
      i,
      14,
      0.158
    );
  return made.done();
}

/** One clump of smooth cordgrass, 1 high: stiff blades from one foot, the outer ones leaning away. `tint` is how
 *  far up the blade, how light it is, and the blade's own number. */
export function clump(blades: number, seed: number): BufferGeometry {
  const next = dice(seed);
  const pos: number[] = [];
  const nor: number[] = [];
  const tint: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = next() * Math.PI * 2;
    const out = Math.sqrt(next());
    const foot: V = [Math.cos(a) * out * 0.24, 0, Math.sin(a) * out * 0.24];
    const high = 0.55 + next() * 0.45;
    const leanTo = a + (next() - 0.5) * 1.2;
    const lean = (0.08 + out * 0.34 + next() * 0.12) * high;
    const face = next() * Math.PI;
    const wide = 0.016 + next() * 0.012;
    const [light, own] = [next(), next()];
    const parts = 4;
    const at = (t: number): V => [
      foot[0] + Math.cos(leanTo) * lean * t * t,
      high * t * (1 - 0.12 * t * t),
      foot[2] + Math.sin(leanTo) * lean * t * t,
    ];
    const side = (t: number, hand: number): V => {
      const p = at(t);
      const w = wide * (1 - t ** 1.6) * hand;
      return [p[0] + Math.cos(face) * w, p[1], p[2] + Math.sin(face) * w];
    };
    const n: V = [-Math.sin(face), 0.25, Math.cos(face)];
    for (let k = 0; k < parts; k++) {
      const [t0, t1] = [k / parts, (k + 1) / parts];
      const quad = [side(t0, -1), side(t0, 1), side(t1, -1), side(t1, 1)];
      const ts = [t0, t0, t1, t1];
      for (const i of k === parts - 1 ? [0, 1, 2] : [0, 1, 2, 2, 1, 3]) {
        pos.push(...quad[i]);
        nor.push(...n);
        tint.push(ts[i], light, own);
      }
    }
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "tint", tint, 3);
  return g;
}

/** A crab-trap float: a ball with a band round it. */
export function float(): BufferGeometry {
  const g = new SphereGeometry(0.115, 14, 10);
  g.scale(1, 1.25, 1);
  return g;
}

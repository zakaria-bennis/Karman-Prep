// What the points of light gather into, one after the other. Each figure is laid out by hand here (ink.ts holds the letters
// and signs), then given as many places as there are points. The mathematics is checked in figures.test.ts.
import { INK } from "./ink";

/** Cream for letters, a cooler light for the lines of a drawing, rose for the thing that matters, the faint inside, and the
 *  brighter cream of a drawing's small letters. */
export const TONE = { ink: 0, line: 1, turn: 2, faint: 3, label: 4 } as const;
type Tone = (typeof TONE)[keyof typeof TONE];

interface Part {
  /** The same name in two figures: the same points, which go from one to the other. */
  role: string;
  tone: Tone;
  /** How much of it there is to fill. */
  ink: number;
  /** How closely it is filled, against the rest of its figure. */
  dense?: number;
  at: (i: number, n: number, rnd: () => number) => [number, number, number];
  /** How late it comes, in seconds, and how far it swings out on the way, to its side. */
  late?: number;
  swing?: number;
}
export interface Figure {
  name: string;
  w: number;
  h: number;
  parts: Part[];
  /** What is in it as plain text, for its test. */
  says: string[];
}
type Look = { role?: string; tone?: Tone; late?: number; swing?: number };

const places = new Map<string, Uint8Array>();
const placesOf = (sign: string) => {
  if (!places.has(sign))
    places.set(
      sign,
      Uint8Array.from(atob(INK[sign][1]), (c) => c.charCodeAt(0))
    );
  return places.get(sign)!;
};
/** The golden ratio's own steps: even at any length. */
const even = (i: number) => (i * 0.6180339887) % 1;
const THICK = 0.035;

/** One letter or sign, its foot line starting at x, y. */
function sign(k: string, x: number, y: number, size: number, look: Look = {}): Part {
  const [, x0, y0, x1, y1, ink] = INK[k][0];
  const at = placesOf(k);
  const all = at.length / 2;
  return {
    role: look.role ?? k,
    tone: look.tone ?? TONE.ink,
    late: look.late,
    swing: look.swing,
    ink: ink * size * size,
    at: (i, _n, rnd) => {
      const j = i % all;
      // past the last place they start again, a hair to the side
      const off = i < all ? 0.006 : 0.03;
      return [
        x + (x0 + (at[2 * j] / 255) * (x1 - x0) + (rnd() - 0.5) * off) * size,
        y + (y0 + (at[2 * j + 1] / 255) * (y1 - y0) + (rnd() - 0.5) * off) * size,
        (rnd() - 0.5) * 2 * THICK,
      ];
    },
  };
}
/** A run of signs ("i" mathematics in italics, "m" upright, "w" words). Gives its parts and where it ends. */
function run(face: string, text: string, x: number, y: number, size: number, look: Look = {}) {
  const parts: Part[] = [];
  for (const c of text) {
    if (c === " ") {
      x += 0.26 * size;
      continue;
    }
    parts.push(sign(face + c, x, y, size, { ...look, role: look.role && look.role + c }));
    x += (INK[face + c][0][0] + (face === "w" ? 0.018 : 0)) * size;
  }
  return { parts, x };
}
const widthOf = (face: string, text: string, size: number) => run(face, text, 0, 0, size).x;

/** A straight line with a round body. */
function line(
  a: readonly number[],
  b: readonly number[],
  thick: number,
  look: Look & { z?: number; weight?: number } = {}
): Part {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dy);
  return {
    role: look.role ?? "line",
    tone: look.tone ?? TONE.line,
    late: look.late,
    swing: look.swing,
    ink: long * thick * (look.weight ?? 1),
    at: (i, _n, rnd) => {
      const k = even(i);
      const turn = rnd() * 6.283;
      const off = Math.sqrt(rnd()) * thick * 0.5;
      const side = Math.cos(turn) * off;
      return [
        a[0] + dx * k - (dy / long) * side,
        a[1] + dy * k + (dx / long) * side,
        (look.z ?? 0) + Math.sin(turn) * off,
      ];
    },
  };
}
/** x√3 and its like. Gives its parts and how wide it is. */
function rootOf(x: number, y: number, size: number, of: string, role: string) {
  const t = 0.052 * size;
  const a = [x + 0.06 * size, y + 0.25 * size];
  const b = [x + 0.17 * size, y + 0.31 * size];
  const c = [x + 0.33 * size, y - 0.1 * size];
  const d = [x + 0.56 * size, y + 0.84 * size];
  const inside = run("m", of, x + 0.6 * size, y, size, { role });
  const look = { role: `${role}√`, tone: TONE.ink };
  return {
    parts: [
      line(a, b, t, look),
      line(b, c, t * 1.7, look),
      line(c, d, t, look),
      line(d, [inside.x + 0.03 * size, d[1]], t, look),
      ...inside.parts,
    ],
    x: inside.x + 0.05 * size,
  };
}

/** A right triangle, as a thin body with a near side and a far side. */
function triangle(name: string, angles: [string, string], up: number, along: number): Figure {
  const [A, B, C] = [
    [0, 0],
    [0, up],
    [along, 0],
  ];
  const parts: Part[] = [];
  const edges: [string, number[], number[]][] = [
    ["up", A, B],
    ["along", A, C],
    ["across", B, C],
  ];
  const deep = 0.055;
  for (const [role, a, b] of edges) {
    parts.push(line(a, b, 0.026, { role, z: deep, weight: 1.9 }));
    parts.push(line(a, b, 0.016, { role: `${role} far`, z: -deep, tone: TONE.faint, weight: 1.3 }));
  }
  // its inside: a little dust, more of it toward the light below
  parts.push({
    role: "inside",
    tone: TONE.faint,
    ink: up * along * 0.5 * 0.06,
    at: (_i, _n, rnd) => {
      let [u, v] = [rnd(), Math.pow(rnd(), 1.35)];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      return [u * along, v * up, (rnd() < 0.5 ? -1 : 1) * deep * (0.6 + 0.4 * rnd())];
    },
  });
  const m = 0.15;
  parts.push(
    line([m, 0], [m, m], 0.016, { role: "square", tone: TONE.turn, z: deep, weight: 1.7 })
  );
  parts.push(
    line([0, m], [m, m], 0.016, { role: "square", tone: TONE.turn, z: deep, weight: 1.7 })
  );
  const text = 0.27;
  const small = 0.18;
  const label = (x: number, y: number, role: string, after: string, before = "") => {
    const first = run("m", before, 0, 0, text, { role });
    const wide = first.x + widthOf("i", "x", text) + (after ? 0.05 + 0.6 * text + 0.5 * text : 0);
    let at = x - wide / 2;
    const b = run("m", before, at, y, text, { role });
    const v = run("i", "x", b.x, y, text, { role });
    at = v.x;
    parts.push(...b.parts, ...v.parts);
    if (after) parts.push(...rootOf(at, y, text, after, role).parts);
  };
  const steep = angles[1] === "30";
  label(-0.17, up / 2 - 0.06, "label up", "");
  label(along / 2, -0.32, "label along", steep ? "3" : "");
  // over the middle of the long side, a hand's breadth off it
  const long = Math.hypot(up, along);
  const off = steep ? 0.16 : 0.24;
  label(
    along / 2 + (up / long) * off + (steep ? 0.05 : 0.08),
    up / 2 + (along / long) * off - 0.06,
    "label across",
    steep ? "" : "2",
    steep ? "2" : ""
  );
  // each angle on the line that halves it, where there is room
  const angle = (from: number[], toward: number, far: number, text: string, role: string) => {
    const wide = widthOf("m", `${text}°`, small);
    const [x, y] = [from[0] + Math.cos(toward) * far, from[1] + Math.sin(toward) * far];
    parts.push(
      ...run("m", `${text}°`, x - wide / 2 + 0.01, y - 0.33 * small, small, { role }).parts
    );
  };
  const atC = Math.atan2(up, along);
  angle(C, Math.PI - atC / 2, steep ? 0.56 : 0.42, angles[1], "angle along");
  angle(B, -Math.PI / 2 + (Math.PI / 2 - atC) / 2, steep ? 0.36 : 0.42, angles[0], "angle up");
  return {
    name,
    w: along + 0.34,
    h: up + 0.4,
    // its lengths and angles are as bright as the formula that comes after it
    parts: parts.map((p) =>
      /^(label|angle)/.test(p.role) ? { ...p, tone: TONE.label, dense: 3.4 } : p
    ),
    says: [...angles.map((x) => `${x}°`), "x", steep ? "x√3" : "x", steep ? "2x" : "x√2"],
  };
}

function quadratic(): Figure {
  const parts: Part[] = [];
  const s = 0.34;
  const y = 0;
  const lead = run("i", "x", 0, y, s);
  const is = run("m", "=", lead.x + 0.07, y, s);
  parts.push(...lead.parts, ...is.parts);
  const left = is.x + 0.08;
  const up = y + 0.085 + 0.145;
  const t = 0.05 * s;
  let at = left + 0.03;
  const put = (face: string, text: string, size = s, lift = 0, look: Look = {}) => {
    const r = run(face, text, at, up + lift, size, look);
    parts.push(...r.parts);
    at = r.x;
  };
  put("m", "−");
  put("i", "b");
  at += 0.055;
  put("m", "±", s, 0, { tone: TONE.turn });
  at += 0.05;
  // the root, and everything under it
  const r = at;
  const look = { role: "root", tone: TONE.ink };
  const top = up + 1.0 * s;
  parts.push(line([r, up + 0.26 * s], [r + 0.1 * s, up + 0.33 * s], t, look));
  parts.push(line([r + 0.1 * s, up + 0.33 * s], [r + 0.3 * s, up - 0.2 * s], t * 1.7, look));
  parts.push(line([r + 0.3 * s, up - 0.2 * s], [r + 0.58 * s, top], t, look));
  at = r + 0.62 * s;
  put("i", "b");
  put("m", "2", s * 0.62, 0.4 * s);
  at += 0.045;
  put("m", "−");
  at += 0.045;
  put("m", "4");
  put("i", "ac");
  parts.push(line([r + 0.58 * s, top], [at + 0.03, top], t, look));
  const right = at + 0.05;
  parts.push(line([left, y + 0.085], [right, y + 0.085], t, { role: "over", tone: TONE.ink }));
  const under = widthOf("m", "2", s) + widthOf("i", "a", s);
  const two = run("m", "2", (left + right - under) / 2, y + 0.085 - 0.33, s);
  const a = run("i", "a", two.x, y + 0.085 - 0.33, s);
  parts.push(...two.parts, ...a.parts);
  return { name: "quadratic", w: right, h: 0.95, parts, says: ["x = (−b ± √(b² − 4ac)) / 2a"] };
}

/** Two thirds divided by four fifths: keep the first, change the sign, flip the second. */
function keepChangeFlip(done: boolean): Figure {
  const parts: Part[] = [];
  const s = 0.52;
  const col = [0, 0.74, 1.48];
  const bar = 0.19;
  const fraction = (x: number, top: string, foot: string, role: string, look: Look) => {
    const wide = widthOf("m", "2", s);
    for (const [n, y] of [
      [top, 0.1],
      [foot, -0.1 - 0.67 * s],
    ] as const)
      parts.push(sign(`m${n}`, x - wide / 2, y, s, { role: role + n, ...look }));
    parts.push(
      line([x - bar, 0], [x + bar, 0], 0.026, { role: `${role}bar`, tone: TONE.ink, weight: 1.2 })
    );
  };
  fraction(col[0], "2", "3", "first ", {});
  const op = done ? "m×" : "m÷";
  parts.push(
    sign(op, col[1] - 0.389 * s, -0.25 * s, s, { role: "sign", tone: done ? TONE.turn : TONE.ink })
  );
  const turn = { tone: done ? TONE.turn : TONE.ink, swing: done ? 0.34 : 0 };
  fraction(col[2], done ? "5" : "4", done ? "4" : "5", "second ", turn);
  for (const [i, word] of ["keep", "change", "flip"].entries()) {
    const size = 0.21;
    const wide = widthOf("w", word, size);
    parts.push(
      ...run("w", word, col[i] - wide / 2, -0.79, size, { role: word, tone: TONE.line }).parts
    );
  }
  return {
    name: done ? "flipped" : "keep",
    w: 2.0,
    h: 1.36,
    parts,
    says: done ? ["2/3 × 5/4"] : ["2/3 ÷ 4/5"],
  };
}

/** Two sentences, and the one mark that may stand between them alone. It comes last. */
function semicolon(): Figure {
  const s = 0.3;
  const first = run("w", "The rain stopped", 0, 0.1, s);
  const mark = run("w", ";", first.x + 0.015, 0.1, s * 1.2, { tone: TONE.turn, late: 0.75 });
  const second = widthOf("w", "we went out.", s);
  return {
    name: "semicolon",
    w: mark.x,
    h: 0.72,
    parts: [
      ...first.parts,
      ...mark.parts,
      ...run("w", "we went out.", (mark.x - second) / 2, -0.28, s).parts,
    ],
    says: ["The rain stopped; we went out."],
  };
}

export const figures = (): Figure[] => [
  triangle("30-60-90", ["60", "30"], 1, Math.sqrt(3)),
  triangle("45-45-90", ["45", "45"], 1.16, 1.16),
  quadratic(),
  keepChangeFlip(false),
  keepChangeFlip(true),
  semicolon(),
];

/** A figure filled with n points: x, y, z and tone for each, then how late and how far out. Middle at 0, 0. */
export interface Filled {
  w: number;
  h: number;
  at: Float32Array;
  way: Float32Array;
  role: string[];
}
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function fill(f: Figure, n: number): Filled {
  const rnd = random(5);
  // small signs get more than their share: they have to be read too
  const share = f.parts.map((p) => Math.pow(p.ink, 0.8) * (p.dense ?? 1));
  const sum = share.reduce((a, b) => a + b, 0);
  const at = new Float32Array(n * 4);
  const way = new Float32Array(n * 2);
  const role: string[] = [];
  let [done, i] = [0, 0];
  f.parts.forEach((p, k) => {
    done += share[k];
    const to = k === f.parts.length - 1 ? n : Math.round((done / sum) * n);
    for (let j = 0, all = to - i; i < to; i++, j++) {
      at.set([...p.at(j, all, rnd), p.tone], i * 4);
      way.set([p.late ?? 0, p.swing ?? 0], i * 2);
      role.push(p.role);
    }
  });
  let [x0, y0, x1, y1] = [9, 9, -9, -9];
  for (let j = 0; j < n; j++) {
    x0 = Math.min(x0, at[j * 4]);
    x1 = Math.max(x1, at[j * 4]);
    y0 = Math.min(y0, at[j * 4 + 1]);
    y1 = Math.max(y1, at[j * 4 + 1]);
  }
  for (let j = 0; j < n; j++) {
    at[j * 4] -= (x0 + x1) / 2;
    at[j * 4 + 1] -= (y0 + y1) / 2;
  }
  return { w: x1 - x0, h: y1 - y0, at, way, role };
}

/** Which point goes where: to the same part where there is one, and else to about the same side of the figure, so that they
 *  cross each other as little as they can. Gives, for each point of `from`, its place in `to`. */
export function pair(from: Filled, to: Filled): Uint32Array {
  const n = from.role.length;
  const out = new Uint32Array(n);
  const [a, b] = [from, to].map((f) => {
    const by = new Map<string, number[]>();
    f.role.forEach((r, i) => {
      const l = by.get(r);
      if (l) l.push(i);
      else by.set(r, [i]);
    });
    return by;
  });
  // by columns from left to right, and inside a column from its foot to its top
  const order = (f: Filled, list: number[]) => {
    const x = (i: number) => f.at[i * 4];
    const y = (i: number) => f.at[i * 4 + 1];
    list.sort((i, j) => x(i) - x(j));
    const wide = Math.max(1, Math.round(Math.sqrt(list.length) * 1.2));
    const made: number[] = [];
    for (let i = 0; i < list.length; i += wide)
      made.push(...list.slice(i, i + wide).sort((i, j) => y(i) - y(j)));
    return made;
  };
  const left: [number[], number[]] = [[], []];
  for (const [r, mine] of a) {
    const theirs = b.get(r) ?? [];
    const same = mine.length === theirs.length;
    const [p, q] = same ? [mine, theirs] : [order(from, mine), order(to, theirs)];
    const k = Math.min(p.length, q.length);
    // where one has more, the ones left over are taken evenly from all of it
    const some = (l: number[], rest: number[]) => {
      const keep: number[] = [];
      l.forEach((v, i) => {
        if (Math.floor(((i + 1) * k) / l.length) > Math.floor((i * k) / l.length)) keep.push(v);
        else rest.push(v);
      });
      return keep;
    };
    const [u, v] = [some(p, left[0]), some(q, left[1])];
    u.forEach((i, j) => (out[i] = v[j]));
    b.delete(r);
  }
  for (const rest of b.values()) left[1].push(...rest);
  const [u, v] = [order(from, left[0]), order(to, left[1])];
  u.forEach((i, j) => (out[i] = v[j]));
  return out;
}

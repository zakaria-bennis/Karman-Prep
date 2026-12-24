// What the constellations over the Library's observatory draw (founder, 2026-12-23: "symbols like π, special right
// triangles, and more mathematical symbols like summation"; x as it is written by hand, never two crossed lines; no
// graphs, no hexagon). Each is stars, and straight vectors from star to star; a curve is a run of short ones.
export type P = [number, number];
export interface Figure {
  name: string;
  stars: P[];
  /** Which stars are joined, in the order they are drawn. */
  lines: P[];
}

/** One figure from its strokes. Strokes that pass through the same place share the star there. */
function drawn(name: string, ...strokes: P[][]): Figure {
  const stars: P[] = [];
  const lines: P[] = [];
  const star = ([x, y]: P) => {
    const same = stars.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 0.03);
    return same >= 0 ? same : stars.push([x, y]) - 1;
  };
  for (const stroke of strokes)
    stroke.reduce<number | null>((from, p) => {
      const to = star(p);
      if (from !== null) lines.push([from, to]);
      return to;
    }, null);
  return { name, stars, lines };
}
const arc = (n: number, at: (k: number) => P): P[] =>
  Array.from({ length: n + 1 }, (_, i) => at(i / n));
const TAU = Math.PI * 2;
const ring = (n: number, w: number, h: number, x = 0, y = 0) =>
  arc(n, (k) => [x + Math.cos(k * TAU) * w, y + Math.sin(k * TAU) * h]);

/** The first three stand over the dome when the page opens. */
export const FIGURES: Figure[] = [
  drawn(
    "pi",
    [
      [-0.78, 0.3],
      [-0.6, 0.5],
      [-0.24, 0.5],
      [0.26, 0.5],
      [0.76, 0.56],
    ],
    [
      [-0.24, 0.5],
      [-0.25, 0.02],
      [-0.33, -0.36],
      [-0.52, -0.6],
    ],
    [
      [0.26, 0.5],
      [0.23, -0.02],
      [0.27, -0.42],
      [0.44, -0.58],
      [0.64, -0.42],
    ]
  ),
  drawn(
    "30-60-90 triangle",
    [
      [-0.44, -0.6],
      [-0.44, -0.08],
      [-0.44, 0.74],
      [-0.12, 0.2],
      [0.35, -0.6],
      [-0.26, -0.6],
      [-0.44, -0.6],
    ],
    [
      [-0.26, -0.6],
      [-0.26, -0.42],
      [-0.44, -0.42],
    ]
  ),
  drawn("sum sign", [
    [0.56, 0.36],
    [0.5, 0.64],
    [-0.02, 0.64],
    [-0.54, 0.64],
    [-0.24, 0.32],
    [0.06, 0],
    [-0.24, -0.32],
    [-0.54, -0.64],
    [0, -0.64],
    [0.52, -0.64],
    [0.6, -0.34],
  ]),
  drawn("infinity", [
    ...arc(14, (k) => {
      const a = k * TAU + Math.PI / 2;
      const d = 1 + Math.sin(a) ** 2;
      return [(0.86 * Math.cos(a)) / d, (1.05 * Math.sin(a) * Math.cos(a)) / d] as P;
    }),
  ]),
  drawn("integral", [
    [0.4, 0.58],
    [0.3, 0.76],
    [0.12, 0.72],
    [0.05, 0.44],
    [0.02, 0],
    [-0.02, -0.42],
    [-0.09, -0.72],
    [-0.28, -0.78],
    [-0.4, -0.6],
  ]),
  // two curves, back to back
  drawn(
    "x",
    [
      [-0.7, 0.3],
      [-0.52, 0.52],
      [-0.24, 0.42],
      [0, 0.1],
      [0, -0.1],
      [-0.24, -0.42],
      [-0.52, -0.52],
      [-0.7, -0.3],
    ],
    [
      [0.7, 0.3],
      [0.52, 0.52],
      [0.24, 0.42],
      [0, 0.1],
    ],
    [
      [0, -0.1],
      [0.24, -0.42],
      [0.52, -0.52],
      [0.7, -0.3],
    ]
  ),
  drawn(
    "45-45-90 triangle",
    [
      [-0.56, -0.56],
      [-0.56, 0.02],
      [-0.56, 0.6],
      [0.02, 0.02],
      [0.6, -0.56],
      [0.02, -0.56],
      [-0.36, -0.56],
      [-0.56, -0.56],
    ],
    [
      [-0.36, -0.56],
      [-0.36, -0.36],
      [-0.56, -0.36],
    ]
  ),
  drawn("theta", ring(12, 0.42, 0.7), [
    [-0.42, 0],
    [0, 0.03],
    [0.42, 0],
  ]),
  drawn("square root", [
    [-0.84, -0.02],
    [-0.64, 0.12],
    [-0.36, -0.6],
    [-0.16, 0],
    [0.04, 0.58],
    [0.46, 0.58],
    [0.86, 0.58],
    [0.86, 0.4],
  ]),
  drawn("golden spiral", [
    ...arc(15, (k) => {
      const a = 0.4 - k * TAU * 1.55;
      const r = 0.78 * Math.exp(-k * 2.55);
      return [0.08 + Math.cos(a) * r, Math.sin(a) * r] as P;
    }),
  ]),
  drawn("phi", ring(10, 0.5, 0.42, 0, -0.02), [
    [0.13, 0.84],
    [0.05, 0.4],
    [0, 0],
    [-0.05, -0.44],
    [-0.13, -0.84],
  ]),
  drawn(
    "function f",
    [
      [0.5, 0.56],
      [0.36, 0.74],
      [0.18, 0.62],
      [0.09, 0.24],
      [-0.03, -0.26],
      [-0.14, -0.64],
      [-0.32, -0.76],
      [-0.48, -0.6],
    ],
    [
      [-0.2, 0.22],
      [0.09, 0.24],
      [0.4, 0.26],
    ]
  ),
  drawn(
    "angle in the unit circle",
    ring(12, 0.7, 0.7),
    [
      [0, 0],
      [0.35, 0.606],
      [0.35, 0],
      [0, 0],
    ],
    [
      [0.35, 0],
      [0.7, 0],
    ]
  ),
  drawn("alpha", [
    [0.66, 0.46],
    [0.42, 0.06],
    [0.14, -0.34],
    [-0.2, -0.48],
    [-0.52, -0.3],
    [-0.62, 0.02],
    [-0.48, 0.36],
    [-0.16, 0.48],
    [0.14, 0.3],
    [0.32, -0.1],
    [0.46, -0.4],
    [0.7, -0.42],
  ]),
];

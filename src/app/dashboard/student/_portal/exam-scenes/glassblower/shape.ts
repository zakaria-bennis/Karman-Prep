// The four shapes the glass takes on its way: a drop, a bubble, a thick young vase, the finished one. Each is a solid
// turned round the pipe, so a flat picture of half of it is enough: how far every point (along the pipe, away from it)
// is from the glass, below 0 inside it. The four lie in red, green, blue and alpha, and a mix of them is a shape between.
import type { Stage, Target } from "../stage";

/** What the picture covers, in card heights: along the pipe from `from`, `long` far; away from it up to `high`. */
export const FIELD = { from: -1.35, long: 2.7, high: 0.62, w: 270, h: 62 } as const;

type Curve = readonly (readonly [number, number])[];

/** Outer skin and hollow of each shape: along the pipe, radius. The pipe's end is at 0.95. */
const SHAPES: readonly { skin: Curve; hollow: Curve }[] = [
  {
    skin: [
      [0.24, 0],
      [0.27, 0.095],
      [0.36, 0.19],
      [0.5, 0.245],
      [0.64, 0.235],
      [0.78, 0.165],
      [0.9, 0.095],
      [1.02, 0.07],
    ],
    hollow: [],
  },
  {
    skin: [
      [-0.18, 0],
      [-0.14, 0.12],
      [-0.03, 0.23],
      [0.15, 0.315],
      [0.36, 0.34],
      [0.58, 0.29],
      [0.78, 0.18],
      [0.92, 0.1],
      [1.02, 0.075],
    ],
    hollow: [
      [0.06, 0],
      [0.1, 0.09],
      [0.24, 0.17],
      [0.4, 0.185],
      [0.56, 0.12],
      [0.63, 0],
    ],
  },
  {
    skin: [
      [-0.56, 0.235],
      [-0.44, 0.215],
      [-0.28, 0.25],
      [-0.05, 0.345],
      [0.2, 0.4],
      [0.45, 0.375],
      [0.7, 0.265],
      [0.88, 0.145],
      [1.02, 0.08],
    ],
    hollow: [
      [-0.9, 0.165],
      [-0.56, 0.16],
      [-0.44, 0.145],
      [-0.28, 0.175],
      [-0.05, 0.265],
      [0.2, 0.325],
      [0.43, 0.29],
      [0.58, 0.18],
      [0.66, 0],
    ],
  },
  {
    skin: [
      [-1.0, 0.36],
      [-0.93, 0.3],
      [-0.82, 0.225],
      [-0.7, 0.2],
      [-0.55, 0.225],
      [-0.3, 0.325],
      [0.0, 0.42],
      [0.25, 0.435],
      [0.5, 0.385],
      [0.7, 0.275],
      [0.84, 0.17],
      [0.94, 0.105],
      [1.02, 0.07],
    ],
    hollow: [
      [-1.3, 0.44],
      [-1.0, 0.327],
      [-0.93, 0.263],
      [-0.82, 0.19],
      [-0.7, 0.163],
      [-0.55, 0.187],
      [-0.3, 0.286],
      [0.0, 0.381],
      [0.25, 0.394],
      [0.48, 0.335],
      [0.64, 0.215],
      [0.71, 0.11],
      [0.73, 0],
    ],
  },
];

/** A soft line through a curve's points (Catmull and Rom's). */
function line(curve: Curve): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < curve.length; i++) {
    const [a, b, c, d] = [
      curve[Math.max(0, i - 1)],
      curve[i],
      curve[i + 1],
      curve[i + 2] ?? curve[i + 1],
    ];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const at = (n: 0 | 1) =>
        0.5 *
        (2 * b[n] +
          (c[n] - a[n]) * t +
          (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
          (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([at(0), Math.max(0, at(1))]);
    }
  }
  out.push([...curve[curve.length - 1]]);
  return out;
}

/** How far a point is from a turned solid with this outline, below 0 inside. */
function distance(outline: [number, number][], x: number, y: number): number {
  if (!outline.length) return 9;
  const [first, last] = [outline[0], outline[outline.length - 1]];
  const closed: [number, number][] = [[first[0], 0], ...outline, [last[0], 0]];
  let near = 81;
  let inside = false;
  for (let i = 0; i + 1 < closed.length; i++) {
    const [ax, ay] = closed[i];
    const [bx, by] = closed[i + 1];
    const [dx, dy] = [bx - ax, by - ay];
    const k = Math.min(
      1,
      Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-9))
    );
    near = Math.min(near, (x - ax - k * dx) ** 2 + (y - ay - k * dy) ** 2);
    if (ax <= x !== bx <= x && y < ay + ((x - ax) / dx) * dy) inside = !inside;
  }
  return inside ? -Math.sqrt(near) : Math.sqrt(near);
}

/** All four shapes in one picture. */
export function shapes(stage: Stage): Target {
  const { from, long, high, w, h } = FIELD;
  const data = new Float32Array(w * h * 4);
  SHAPES.forEach(({ skin, hollow }, n) => {
    const [outer, inner] = [line(skin), hollow.length ? line(hollow) : []];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = from + ((i + 0.5) / w) * long;
        const y = ((j + 0.5) / h) * high;
        const [a, b] = [distance(outer, x, y), -distance(inner, x, y)];
        // where skin and hollow meet, at the lip, the glass is round: the fire has softened it
        const soft = Math.max(0, 0.022 - Math.abs(a - b)) / 0.022;
        data[(j * w + i) * 4 + n] = Math.max(a, b) + soft * soft * 0.0055;
      }
  });
  const to = stage.target(w, h);
  const { gl } = stage;
  gl.bindTexture(gl.TEXTURE_2D, to.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data);
  return to;
}

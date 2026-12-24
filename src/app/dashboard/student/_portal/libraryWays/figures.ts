// The eight constellations: each domain drawn as what it teaches, with one star for each of its skills.
export interface Figure {
  /** Each star's place in the figure's box, 0 to 1 across and down. */
  at: [number, number][];
  lines: [number, number][];
}
const chain = (...n: number[]) => n.slice(1).map((b, i) => [n[i], b] as [number, number]);

export const FIGURES: Record<string, Figure> = {
  // a magnifying glass
  "Information and Ideas": {
    at: [
      [0.46, 0.02],
      [0.84, 0.14],
      [0.9, 0.4],
      [0.58, 0.56],
      [0.14, 0.5],
      [0.08, 0.2],
      [0.76, 0.74],
      [0.92, 0.94],
    ],
    lines: [...chain(0, 1, 2, 3, 4, 5, 0), ...chain(3, 6, 7)],
  },
  // a quill
  "Craft and Structure": {
    at: [
      [0.9, 0.02],
      [0.5, 0.1],
      [0.14, 0.34],
      [0.9, 0.34],
      [0.52, 0.42],
      [0.76, 0.62],
      [0.3, 0.7],
      [0.1, 0.94],
    ],
    lines: [...chain(0, 1, 2, 6, 7), ...chain(0, 3, 5, 6), ...chain(0, 4, 6)],
  },
  // a speech bubble
  "Expression of Ideas": {
    at: [
      [0.12, 0.12],
      [0.88, 0.06],
      [0.9, 0.5],
      [0.52, 0.64],
      [0.28, 0.9],
      [0.12, 0.54],
    ],
    lines: chain(0, 1, 2, 3, 4, 5, 0),
  },
  // an open book
  "Standard English Conventions": {
    at: [
      [0.08, 0.02],
      [0.32, 0.17],
      [0.5, 0.34],
      [0.7, 0.17],
      [0.92, 0.02],
      [0.92, 0.32],
      [0.92, 0.6],
      [0.7, 0.75],
      [0.5, 0.92],
      [0.3, 0.75],
      [0.08, 0.6],
      [0.08, 0.32],
    ],
    lines: [...chain(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0), ...chain(2, 8)],
  },
  // a balance scale
  Algebra: {
    at: [
      [0.5, 0.02],
      [0.14, 0.13],
      [0.86, 0.13],
      [0.08, 0.42],
      [0.32, 0.55],
      [0.5, 0.32],
      [0.7, 0.55],
      [0.92, 0.42],
      [0.24, 0.88],
      [0.76, 0.88],
    ],
    lines: [
      ...chain(1, 0, 2),
      ...chain(1, 3, 4, 1),
      ...chain(2, 6, 7, 2),
      ...chain(0, 5),
      ...chain(8, 5, 9, 8),
    ],
  },
  // a parabola and its axis
  "Advanced Math": {
    at: [
      [0.1, 0.02],
      [0.18, 0.3],
      [0.28, 0.58],
      [0.5, 0.84],
      [0.72, 0.58],
      [0.82, 0.3],
      [0.9, 0.02],
      [0.5, 0.06],
      [0.5, 0.33],
      [0.5, 0.62],
    ],
    lines: [...chain(0, 1, 2, 3, 4, 5, 6), ...chain(7, 8, 9, 3)],
  },
  // a graph that climbs
  "Problem-Solving and Data Analysis": {
    at: [
      [0.1, 0.02],
      [0.1, 0.42],
      [0.1, 0.88],
      [0.5, 0.92],
      [0.9, 0.88],
      [0.34, 0.66],
      [0.5, 0.42],
      [0.72, 0.56],
      [0.88, 0.16],
    ],
    lines: [...chain(0, 1, 2, 3, 4), ...chain(2, 5, 6, 7, 8)],
  },
  // a cube
  "Geometry and Trigonometry": {
    at: [
      [0.5, 0.02],
      [0.12, 0.18],
      [0.88, 0.18],
      [0.5, 0.38],
      [0.12, 0.58],
      [0.88, 0.58],
      [0.5, 0.66],
      [0.3, 0.78],
      [0.62, 0.92],
    ],
    lines: [...chain(3, 1, 0, 2, 3, 6, 8), ...chain(1, 4, 7, 8, 5, 2)],
  },
};

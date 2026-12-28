/*
 * The animals of the pasture: a Thoroughbred mare with her head down in the grass, her foal standing by her, and
 * a cardinal, Kentucky's bird, on a fence post. Each is skin over joints (../pieces.ts), facing +x. `part` says
 * what each point is (the shader colors by it), how far along that part it is, and where round it; `moves` says
 * how far a point goes with the head, and with the tail.
 */
import { BufferGeometry } from "three";
import { put, skin, type Joint } from "../pieces";

export const BODY = 0;
export const NECK = 1;
export const HEAD = 2;
export const LEG = 3;
export const TAIL = 4;
export const EAR = 5;
export const BEAK = 6;
export const WING = 7;

type Part = {
  joints: readonly Joint[];
  kind: number;
  along: number;
  around: number;
  /** How far each point goes with the head (first) and the tail (second), by how far along the part it is. */
  moves?: (t: number) => [number, number];
};

function build(parts: readonly Part[], fine: boolean): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const part: number[] = [];
  const moves: number[] = [];
  const index: number[] = [];
  for (const p of parts) {
    const along = Math.max(4, Math.round(p.along * (fine ? 1 : 0.55)));
    const around = Math.max(6, Math.round(p.around * (fine ? 1 : 0.6)));
    const g = skin(p.joints, along, around);
    const base = pos.length / 3;
    pos.push(...(g.getAttribute("position").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= around; i++) {
        part.push(p.kind, j / along, i / around);
        moves.push(...(p.moves?.(j / along) ?? [0, 0]));
      }
    index.push(...Array.from(g.index!.array, (v) => v + base));
    g.dispose();
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "part", part, 3);
  put(g, "moves", moves, 2);
  g.setIndex(index);
  return g;
}

/** A leg, from where it leaves the body to the hoof. `x` is where it stands, `z` which side, `step` how far
 *  forward the hoof is set. */
const foreleg = (x: number, z: number, step: number): readonly Joint[] => [
  [x - 0.02, 1.22, z * 0.9, 0.095, 0.15],
  [x, 1.0, z, 0.08, 0.105],
  [x + step * 0.3, 0.82, z, 0.06, 0.072],
  [x + step * 0.55, 0.6, z, 0.052, 0.058],
  [x + step * 0.7, 0.5, z, 0.04, 0.04],
  [x + step * 0.85, 0.3, z, 0.033, 0.036],
  [x + step, 0.14, z, 0.043, 0.046],
  [x + step + 0.02, 0.075, z, 0.04, 0.042],
  [x + step + 0.035, 0.03, z, 0.052, 0.056],
  [x + step + 0.04, 0, z, 0.054, 0.058],
];
const hindleg = (x: number, z: number, step: number): readonly Joint[] => [
  [x + 0.1, 1.24, z * 0.85, 0.13, 0.25],
  [x + 0.06, 1.02, z, 0.105, 0.19],
  [x - 0.02 + step * 0.3, 0.82, z, 0.07, 0.11],
  [x - 0.13 + step * 0.55, 0.62, z, 0.048, 0.07],
  [x - 0.17 + step * 0.7, 0.53, z, 0.042, 0.052],
  [x - 0.14 + step * 0.85, 0.32, z, 0.034, 0.038],
  [x - 0.12 + step, 0.14, z, 0.043, 0.046],
  [x - 0.1 + step, 0.075, z, 0.04, 0.042],
  [x - 0.08 + step, 0.03, z, 0.052, 0.056],
  [x - 0.075 + step, 0, z, 0.054, 0.058],
];

/** A horse, 1.6 high at the withers. `grazing`: its neck is down and its muzzle in the grass; otherwise it stands
 *  with its head up. `young`: a foal's lighter body on the same long legs. */
export function horse(grazing: boolean, young: boolean, fine: boolean): BufferGeometry {
  // a foal is short in the body and slight; its legs are nearly as long as they will ever be
  const k = young ? 0.8 : 1;
  const l = young ? 0.78 : 1;
  const body: readonly Joint[] = (
    [
      [-0.9, 1.34, 0, 0.04, 0.06],
      [-0.85, 1.38, 0, 0.16, 0.19],
      [-0.7, 1.39, 0, 0.255, 0.275],
      [-0.48, 1.35, 0, 0.29, 0.305],
      [-0.2, 1.29, 0, 0.31, 0.33],
      [0.1, 1.275, 0, 0.315, 0.35],
      [0.36, 1.3, 0, 0.29, 0.365],
      [0.56, 1.36, 0, 0.245, 0.35],
      [0.72, 1.39, 0, 0.19, 0.3],
      [0.84, 1.38, 0, 0.12, 0.21],
      [0.9, 1.36, 0, 0.04, 0.09],
    ] as Joint[]
  ).map(([x, y, z, w, h]): Joint => [x * l, y, z, w * k, h * k]);
  const neck: readonly Joint[] = grazing
    ? [
        [0.56, 1.5, 0, 0.16 * k, 0.26 * k],
        [0.76, 1.34, 0, 0.135, 0.225],
        [0.94, 1.1, 0, 0.105, 0.18],
        [1.09, 0.86, 0, 0.085, 0.145],
        [1.19, 0.68, 0, 0.075, 0.12],
      ]
    : [
        [0.54 * l, 1.47, 0, 0.16 * k, 0.26 * k],
        [0.74 * l, 1.66, 0, 0.115 * k, 0.2 * k],
        [0.9 * l, 1.86, 0, 0.09 * k, 0.155 * k],
        [1.0 * l, 2.02, 0, 0.076 * k, 0.125 * k],
      ];
  const [hx, hy] = grazing ? [1.16, 0.7] : [0.97 * l, 2.04];
  // the head, from the poll to the lips, as steps from where it joins the neck
  const head: readonly Joint[] = (
    grazing
      ? [
          [0, 0, 0, 0.08, 0.105],
          [0.08, -0.14, 0, 0.088, 0.118],
          [0.17, -0.32, 0, 0.07, 0.095],
          [0.25, -0.48, 0, 0.052, 0.07],
          [0.31, -0.6, 0, 0.05, 0.06],
          [0.34, -0.655, 0, 0.036, 0.038],
        ]
      : [
          [0, 0, 0, 0.08, 0.1],
          [0.11, -0.03, 0, 0.088, 0.115],
          [0.26, -0.13, 0, 0.07, 0.094],
          [0.39, -0.24, 0, 0.052, 0.072],
          [0.47, -0.31, 0, 0.05, 0.06],
          [0.51, -0.35, 0, 0.035, 0.036],
        ]
  ).map(([x, y, z, w, h]): Joint => {
    const s = young ? 0.86 : 1;
    return [hx + x * s, hy + y * s, z, w * s, h * s];
  });
  const [ex, ey] = grazing ? [hx - 0.01, hy + 0.05] : [hx + 0.02, hy + 0.07];
  const [dx, dy] = grazing ? [-0.04, 0.1] : [-0.02, 0.11];
  const ear = (z: number): readonly Joint[] => [
    [ex, ey, z, 0.03, 0.028],
    [ex + dx * 0.5, ey + dy * 0.5, z * 1.15, 0.03, 0.018],
    [ex + dx, ey + dy, z * 1.2, 0.004, 0.004],
  ];
  const tail: readonly Joint[] = young
    ? [
        [-0.86 * l, 1.38, 0, 0.04, 0.045],
        [-0.86 * l - 0.1, 1.3, 0, 0.05, 0.055],
        [-0.86 * l - 0.15, 1.1, 0, 0.05, 0.055],
        [-0.86 * l - 0.14, 0.92, 0, 0.02, 0.02],
      ]
    : [
        [-0.86, 1.38, 0, 0.05, 0.055],
        [-1.0, 1.32, 0, 0.065, 0.07],
        [-1.08, 1.06, 0, 0.085, 0.08],
        [-1.08, 0.7, 0, 0.08, 0.07],
        [-1.05, 0.42, 0, 0.05, 0.045],
        [-1.03, 0.3, 0, 0.012, 0.012],
      ];
  return build(
    [
      { joints: body, kind: BODY, along: 30, around: 20 },
      { joints: neck, kind: NECK, along: 18, around: 14, moves: (t) => [t * t * 0.9, 0] },
      { joints: head, kind: HEAD, along: 16, around: 12, moves: () => [1, 0] },
      { joints: ear(0.05), kind: EAR, along: 5, around: 6, moves: () => [1, 0] },
      { joints: ear(-0.05), kind: EAR, along: 5, around: 6, moves: () => [1, 0] },
      { joints: tail, kind: TAIL, along: 14, around: 8, moves: (t) => [0, t] },
      {
        joints: foreleg(0.54 * l, 0.15 * k, grazing ? 0.2 : 0.03),
        kind: LEG,
        along: 20,
        around: 8,
      },
      {
        joints: foreleg(0.5 * l, -0.15 * k, grazing ? -0.1 : -0.02),
        kind: LEG,
        along: 20,
        around: 8,
      },
      { joints: hindleg(-0.62 * l, 0.16 * k, 0.06), kind: LEG, along: 20, around: 8 },
      {
        joints: hindleg(-0.6 * l, -0.16 * k, grazing ? -0.12 : -0.04),
        kind: LEG,
        along: 20,
        around: 8,
      },
    ],
    fine
  );
}

/** A northern cardinal, 0.21 long from bill to tail's end, upright on its perch at y = 0. */
export function cardinal(): BufferGeometry {
  const body: readonly Joint[] = [
    [-0.058, 0.04, 0, 0.008, 0.008],
    [-0.04, 0.047, 0, 0.026, 0.024],
    [-0.012, 0.06, 0, 0.036, 0.035],
    [0.016, 0.078, 0, 0.037, 0.037],
    [0.036, 0.097, 0, 0.031, 0.032],
    [0.046, 0.112, 0, 0.022, 0.024],
  ];
  const head: readonly Joint[] = [
    [0.036, 0.108, 0, 0.022, 0.022],
    [0.05, 0.124, 0, 0.0265, 0.027],
    [0.066, 0.132, 0, 0.0245, 0.0255],
    [0.08, 0.131, 0, 0.017, 0.018],
    [0.088, 0.129, 0, 0.008, 0.009],
  ];
  const crest: readonly Joint[] = [
    [0.058, 0.146, 0, 0.013, 0.014],
    [0.048, 0.163, 0, 0.01, 0.014],
    [0.034, 0.178, 0, 0.006, 0.01],
    [0.02, 0.187, 0, 0.001, 0.002],
  ];
  const beak: readonly Joint[] = [
    [0.08, 0.129, 0, 0.0125, 0.0135],
    [0.092, 0.126, 0, 0.0095, 0.0105],
    [0.103, 0.122, 0, 0.005, 0.0055],
    [0.111, 0.119, 0, 0.0006, 0.0006],
  ];
  const tail: readonly Joint[] = [
    [-0.03, 0.05, 0, 0.012, 0.008],
    [-0.062, 0.038, 0, 0.014, 0.005],
    [-0.1, 0.021, 0, 0.016, 0.004],
    [-0.138, 0.004, 0, 0.012, 0.003],
  ];
  const wing = (z: number): readonly Joint[] => [
    [0.03, 0.094, z * 0.9, 0.006, 0.014],
    [0.006, 0.078, z, 0.008, 0.026],
    [-0.03, 0.058, z * 0.95, 0.007, 0.022],
    [-0.066, 0.04, z * 0.6, 0.004, 0.011],
    [-0.084, 0.032, z * 0.35, 0.001, 0.003],
  ];
  const leg = (z: number): readonly Joint[] => [
    [0.004, 0.03, z, 0.005, 0.005],
    [0.007, 0.01, z, 0.0026, 0.0026],
    [0.01, 0, z, 0.0026, 0.0026],
    [0.022, 0, z, 0.007, 0.0018],
  ];
  return build(
    [
      { joints: body, kind: BODY, along: 16, around: 14 },
      { joints: head, kind: HEAD, along: 12, around: 14, moves: () => [1, 0] },
      { joints: crest, kind: EAR, along: 8, around: 8, moves: () => [1, 0] },
      { joints: beak, kind: BEAK, along: 6, around: 8, moves: () => [1, 0] },
      { joints: tail, kind: TAIL, along: 6, around: 8, moves: (t) => [0, t] },
      { joints: wing(0.034), kind: WING, along: 10, around: 8 },
      { joints: wing(-0.034), kind: WING, along: 10, around: 8 },
      { joints: leg(0.012), kind: LEG, along: 5, around: 6 },
      { joints: leg(-0.012), kind: LEG, along: 5, around: 6 },
    ],
    true
  );
}

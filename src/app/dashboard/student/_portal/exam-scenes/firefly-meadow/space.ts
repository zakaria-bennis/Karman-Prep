// The little arithmetic of directions the butterflies need: sideways, up, ahead.
export type Vec = readonly [number, number, number];

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scaled = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const across = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Vec): Vec => scaled(a, 1 / Math.max(Math.hypot(...a), 1e-9));
/** Turned round an axis by an angle. */
export const turned = (a: Vec, axis: Vec, by: number): Vec =>
  add(
    add(scaled(a, Math.cos(by)), scaled(across(axis, a), Math.sin(by))),
    scaled(axis, dot(axis, a) * (1 - Math.cos(by)))
  );

// The free day's moment (FreeDay.tsx), second by second. The fire's recording is made from the same clock
// (scripts/streak-flame/relight.mjs), so the coal answers the breath that is blown on it. Pure.

/** From 0 to 1 between two seconds, easing at both ends. */
export const ramp = (t: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Up between the first two seconds, down between the last two. */
export const pulse = (t: number, a: number, b: number, c: number, d: number) =>
  ramp(t, a, b) * (1 - ramp(t, c, d));

/** The breath: a first try, then a harder one. */
export const breathAt = (t: number) =>
  pulse(t, 1.45, 1.6, 2.15, 2.4) * 0.8 + pulse(t, 2.95, 3.1, 3.6, 3.85);
/** The cheeks filling before each. */
export const inhaleAt = (t: number) =>
  pulse(t, 0.95, 1.36, 1.42, 1.56) * 0.85 + pulse(t, 2.45, 2.88, 2.94, 3.06);
/** How hot the coal is: up with a breath, down again without one, and hot for good once it has caught. */
export const glowAt = (t: number) =>
  0.62 + 0.5 * pulse(t, 1.5, 2.0, 2.2, 3.1) + 0.72 * ramp(t, 3.0, 3.5) - 0.2 * ramp(t, 4.2, 5.4);
/** The gas it gives off, so the flame. */
export const fuelAt = (t: number) => ramp(t, 3.52, 4.35);

/** The flame's first picture, and when the words turn to good news. */
export const CATCHES = 3.5;
export const SAFE = 4.4;

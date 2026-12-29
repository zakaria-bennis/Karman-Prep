// The same window on a snowy morning: pale light, a river wood under snow far out of focus. The ferns of ice are
// blue-white against it, and on exam day the low sun stands behind them and turns them gold.
import { pane } from "./pane";

export const open = pane({
  behind: "day",
  lamp: [
    [0.6, 0.7],
    [0.5, 0.85],
  ],
  gold: [2.5, 1.12, 0.16],
  cold: [0.42, 0.52, 0.66],
  hush: 1.5,
  warm: 1,
  shade: [0.16, 0.3, 0.62],
  ice: [1, 0.95, 0.42],
  code: `
vec3 room(vec3 c, float near){
  // a clear cold morning: blue in the shade, a little warmer on the day the sun comes through
  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 0.75);
  return c * mix(vec3(0.44, 0.66, 1.02), vec3(0.62, 0.70, 0.90), near * near) * 0.40 + vec3(0.03, 0.07, 0.14);
}
vec3 finish(vec3 c){ c = 1.0 - exp(-c * 1.55); return pow(c, vec3(1.0 / 1.9)); }`,
});

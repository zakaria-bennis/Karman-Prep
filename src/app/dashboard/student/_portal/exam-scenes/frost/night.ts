// Ferns of ice on a cold window at dusk. Behind the glass a snowed-in village square lights its lamps, out of focus;
// each day the ice grows further over the pane, and on exam day lamplight comes through it and turns it gold.
import { pane } from "./pane";

export const open = pane({
  behind: "night",
  lamp: [
    [0.57, 0.66],
    [0.5, 0.75],
  ],
  gold: [1.35, 0.6, 0.13],
  cold: [0.03, 0.075, 0.17],
  hush: 0.2,
  warm: 0,
  shade: [0, 0, 0],
  ice: [0.75, 1, 0.45],
  code: `
vec3 room(vec3 c, float near){
  // dusk: what is dim is blue, what is bright is a lamp
  float g = dot(c, vec3(0.3, 0.59, 0.11)); float lamp = smoothstep(0.35, 2.2, g);
  vec3 dusk = g * vec3(0.13, 0.24, 0.50) * 0.36 + vec3(0.005, 0.011, 0.030);
  return mix(dusk, c * vec3(1.15, 0.66, 0.30) * (0.26 + 0.26 * near), lamp);
}
vec3 finish(vec3 c){ c = 1.0 - exp(-c * 1.5); return pow(c, vec3(1.0 / 1.75)); }`,
});

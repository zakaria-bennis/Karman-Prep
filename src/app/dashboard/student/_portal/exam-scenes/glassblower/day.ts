// The same work in a bright studio in the morning: tall windows behind, pale walls, and the room upside down in the
// finished glass.
import { blown } from "./blown";

export const open = blown({
  room: "day",
  mirror: 1.1,
  heat: 1.0,
  inside: 0.35,
  sparks: 0.05,
  fire: 0,
  hush: 1,
  code: `
vec3 grade(vec3 c){ float g = dot(c, vec3(0.3, 0.59, 0.11)); return mix(vec3(g), c, 0.6) * vec3(0.98, 0.99, 1.02) * 0.75 + vec3(0.20, 0.20, 0.20); }
vec3 finish(vec3 c){
  c *= 1.5; float top = max(c.r, max(c.g, c.b)) + 1e-4; c = mix(c * (1.0 - exp(-top)) / top, 1.0 - exp(-c), 0.5);
  return pow(c, vec3(1.0 / 2.1));
}`,
});

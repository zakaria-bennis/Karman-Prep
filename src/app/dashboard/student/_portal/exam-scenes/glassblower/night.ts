// A dark, warm workshop with its lamps far out of focus. A drop of glowing glass turns at the end of the pipe; each day
// it is blown a little further, and on exam day it is a finished vase, clear, with colored swirls and light inside it.
import { blown } from "./blown";

export const open = blown({
  room: "night",
  mirror: 7,
  heat: 1.0,
  inside: 2.0,
  sparks: 0.9,
  fire: 0.085,
  hush: 0.5,
  code: `
vec3 grade(vec3 c){ float g = dot(c, vec3(0.3, 0.59, 0.11)); return mix(vec3(g), c, 0.55) * mix(vec3(1.15, 0.62, 0.30), vec3(1.7, 0.52, 0.13), smoothstep(1.0, 5.0, g)) * mix(0.007, 0.085, smoothstep(1.6, 9.0, g)) + vec3(0.003, 0.004, 0.008); }
vec3 finish(vec3 c){
  c *= 1.8; float top = max(c.r, max(c.g, c.b)) + 1e-4; c = mix(c * (1.0 - exp(-top)) / top, 1.0 - exp(-c), 0.45);
  return pow(c, vec3(1.0 / 2.0));
}`,
});

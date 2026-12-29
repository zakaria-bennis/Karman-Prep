// A gray stone, cut open in the dark. Its hollow is lined with small amethysts a week before the exam; they grow day by
// day, and on exam day a light moves through the big ones and fills them with violet, rose and blue.
import { stone } from "./stone";

export const open = stone({
  stone: "night",
  room: 0.1,
  lamp: 0.62,
  inside: 5.5,
  through: 0,
  flash: 4.5,
  bows: 0.55,
  hush: 0.22,
  ease: 0,
  code: `
vec3 seen(vec3 c, float hollow, float own, float near){ return c; }
vec3 inner(float k){
  // violet, with rose on one side of it and blue on the other
  float side = sin(k * 6.28319); vec3 a = vec3(0.40, 0.10, 1.0);
  return mix(a, side > 0.0 ? vec3(1.0, 0.16, 0.62) : vec3(0.08, 0.34, 1.0), smoothstep(0.1, 1.0, abs(side)) * 0.85);
}
vec3 finish(vec3 c){ c *= 1.5; float top = max(c.r, max(c.g, c.b)) + 1e-4; c = mix(c * (1.0 - exp(-top)) / top, 1.0 - exp(-c), 0.5); return pow(c, vec3(1.0 / 1.9)); }`,
});

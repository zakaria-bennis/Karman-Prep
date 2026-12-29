// The same stone's bright sister: agate banded in blue, white and rose round a hollow of rock crystal, pale amethyst and
// rose quartz. The points grow day by day; on exam day sunlight goes through them and throws small spectra on the rind.
import { stone } from "./stone";

export const open = stone({
  stone: "day",
  room: 0.5,
  lamp: 0.75,
  inside: 1.7,
  through: 0.3,
  flash: 4,
  bows: 0.9,
  hush: 1,
  ease: 0.38,
  code: `
// the rind is so pale that its bands need help to be seen; the hollow is shown a little brighter than it is
vec3 seen(vec3 c, float hollow, float own, float near){
  float g = dot(c, vec3(0.3, 0.59, 0.11)) + 1e-4;
  vec3 rind = pow(max(c / g, 0.0), vec3(1.9)) * g * 0.62;
  return mix(rind, pow(max(c / g, 0.0), vec3(1.4)) * pow(g, 0.95) * 1.2, hollow);
}
vec3 inner(float k){
  // white, with rose on one side of it and clear blue on the other
  float side = sin(k * 6.28319); vec3 a = vec3(0.86, 0.72, 1.0);
  return mix(a, side > 0.0 ? vec3(1.0, 0.50, 0.68) : vec3(0.42, 0.80, 1.0), smoothstep(0.1, 1.0, abs(side)) * 0.9);
}
vec3 finish(vec3 c){
  c *= 1.55; float top = max(c.r, max(c.g, c.b)) + 1e-4; c = mix(c * (1.0 - exp(-top)) / top, 1.0 - exp(-c), 0.4);
  return pow(c, vec3(1.0 / 2.1));
}`,
});

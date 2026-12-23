/*
 * What the Coasts places share, in the graphics card's own language: each place's shader puts STARS before its own
 * `stir` and `live`.
 */
export const STARS = /* glsl */ `
/** Sharp small stars, as the eye sees them and as the forest has them: a few bright, most faint, fewer low down. */
vec3 stars(vec3 dir) {
  dir = normalize(dir);
  vec2 p = vec2(atan(dir.x, dir.y), dir.z) * 62., cell = floor(p);
  float r = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  vec2 off = .2 + .6 * vec2(fract(r * 57.31), fract(r * 131.7));
  float size = length(fwidth(p)) * .5, d = length(p - cell - off);
  float bright = pow(fract(r * 917.3), 4.) * 1.5 + .07;
  float shimmer = .86 + .14 * sin(mod(uTime * (.9 + r), 6.28318) + r * 80.);
  return mix(vec3(.80, .88, 1.), vec3(1., .92, .82), fract(r * 23.7)) * bright * shimmer * step(.66, r)
    * exp(-d * d / (size * size)) * smoothstep(.04, .26, dir.z);
}
`;

/*
 * What moves in the open-land places (flower-meadow, green-hills, highlands, savanna, golden-steppe): wind in the
 * grass, shadows of clouds crossing the land, thin mist. GLSL for `shader` in plate.ts, put before a place's own.
 */
export const OPEN_LAND = /* glsl */ `
float two(vec2 p, vec2 by) { return noise(p + by * uTime) * .62 + noise(p * 2.7 - by * uTime * 1.6 + .37) * .38; }
// a place on the ground, in metres, where the picture looks
vec2 spot(vec3 dir, float far) { return dir.xy * far; }
// gusts that walk over the ground: 0 calm, 1 blowing. "wide": metres from one to the next, about
float gust(vec2 ground, float wide) {
  return smoothstep(.40, .72, two(ground / wide, vec2(-.0125, .0045)));
}
// how grass and flowers lean: each stem in its own time, more in a gust, less with distance.
// "tall": how far a stem's head moves, in metres
vec2 sway(vec2 at, float far, float tall) {
  vec2 ground = spot(normalize(look(at)), far);
  float blow = .3 + .7 * gust(ground, 60.);
  float own = noise(at * vec2(3.1, 1.9)) * 40. + noise(at * 9.) * 14.;
  float slow = sin(uTime * 1.15 + own) * .62 + sin(uTime * 1.93 + own * 1.7) * .38;
  float lean = (slow * .55 + (noise(vec2(uTime * .021, .3) + at * .35) - .5) * 1.6) * blow;
  float size = tall / max(far, 1.2) / uHalf * .5;
  return vec2(lean, abs(lean) * .22 + slow * .12) * min(size, .0045);
}
// light running over grass that bends: a soft shimmer, brighter where it leans
float shimmer(vec2 ground, float far, float wide) {
  float near = smoothstep(900., 120., far) * smoothstep(3., 14., far);
  return (gust(ground, wide) - .4) * near;
}
// shadows of clouds on far and near land: 1 in the sun, "deep" in the middle of a shadow
float clouded(vec2 ground, float wide, float deep) {
  float c = two(ground / wide, vec2(.0021, .0008));
  return mix(1., deep, smoothstep(.50, .68, c));
}
// the air between: thicker low down
float haze(vec3 dir, float far, float thick, float fall) {
  float up = max(dir.z * far * .5, 0.);
  return 1. - exp(-far * thick * exp(-up / fall));
}
// the sky slides a little and comes back, over minutes
vec2 skies(vec2 at, float wide) {
  float open = smoothstep(.965, .998, texture(uDepth, at).g);
  return vec2(sin(uTime * .0071) * wide, 0.) * open;
}
`;

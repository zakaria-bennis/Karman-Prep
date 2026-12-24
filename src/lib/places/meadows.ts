/*
 * What moves in the open-land places (flower-meadow, green-hills, highlands, savanna, golden-steppe): wind in the
 * grass, shadows of clouds crossing the land, thin mist. GLSL for `shader` in plate.ts, put before a place's own.
 */
export const OPEN_LAND = /* glsl */ `
// keeps much of the colour that is there: for a place so colourful that the camera would burn it out
vec3 calm(vec3 light, float much) { return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, much); }
#ifndef CLOUDS
#define CLOUDS vec2(0.)
#endif
float two(vec2 p, vec2 by) { return noise(p + by * uTime) * .62 + noise(p * 2.7 - by * uTime * 1.6 + .37) * .38; }
// how far the air reaches at an edge: between stems the land behind shows, though the depth there says "stem"
float behind(vec2 at, float z) {
  vec2 d = 1.5 / uPlate;
  z = max(z, max(far(at + vec2(d.x, 0.)), far(at - vec2(d.x, 0.))));
  return max(z, max(far(at + vec2(0., d.y)), far(at - vec2(0., d.y))));
}
// the distance at one of nine neighbours
float far9(vec2 at, int i) {
  return far(at + vec2(float(i % 3) - 1., float(i / 3) - 1.) * 1.7 / uPlate);
}
// a place on the ground, in metres, where the picture looks
vec2 spot(vec3 dir, float far) { return dir.xy * far; }
// gusts that walk over the ground: 0 calm, 1 blowing. "wide": metres from one to the next, about
float gust(vec2 ground, float wide) {
  return smoothstep(.40, .72, two(ground / wide, vec2(-.0125, .0045)));
}
// how grass and flowers lean: neighbours together, or the picture tears; more in a gust, less with distance.
// "tall": how far a stem's head moves, in metres
vec2 sway(vec2 at, float far, float tall) {
  far = soft(at);
  float blow = .35 + .65 * smoothstep(.4, .7, noise(at * vec2(.16, .10) - vec2(uTime * .012, 0.)));
  float own = noise(at * vec2(.30, .22)) * 15.;
  float slow = sin(uTime * 1.05 + own) * .6 + sin(uTime * 1.71 + own * 1.6 + 1.) * .4;
  float lean = (slow * .6 + (noise(vec2(uTime * .021, .3) + at * .08) - .5) * 1.4) * blow;
  float size = tall / max(far, 1.6) / uHalf * .5;
  return vec2(lean, slow * .10) * min(size, .0034);
}
// light running over grass that bends: a soft shimmer, brighter where it leans
float shimmer(vec2 ground, float far, float wide) {
  float near = smoothstep(900., 120., far) * smoothstep(3., 14., far);
  return (gust(ground, wide) - .4) * near;
}
// shadows of clouds on far and near land: 1 in the sun, "deep" in the middle of a shadow
float clouded(vec2 ground, float wide, float deep) {
  float c = two(ground / wide + CLOUDS, vec2(.0021, .0008));
  return mix(1., deep, smoothstep(.50, .68, c));
}
// the same, from "from" metres on, evened out over neighbours: at the edge of near grass depth jumps from pixel to
// pixel, and one shadow would show as specks
float shadow(vec2 at, vec3 dir, float wide, float deep, float from, float to) {
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    float z = far9(at, i);
    sum += mix(1., clouded(spot(dir, z), wide, deep), smoothstep(from, to, z));
  }
  return sum / 9.;
}
// the air between: thicker low down
float haze(vec3 dir, float far, float thick, float fall) {
  float up = max(dir.z * far * .5, 0.);
  return 1. - exp(-far * thick * exp(-up / fall));
}
// thin mist lying across the land between two distances, drifting: in the picture's own plane, so that no tree
// or ridge can print its shape into it. "level", "deep": where it lies, 0 top to 1 bottom of the picture
float veil(vec2 at, float level, float deep, float from, float to) {
  float roll = two(vec2(at.x * .42, at.y * 1.1 + .3), vec2(-.0011, .0004));
  float z = soft(at);
  return smoothstep(.36, .72, roll) * exp(-pow((at.y - level) / deep, 2.)) * smoothstep(from, to, z);
}
// the same, evened out over neighbours, for a skyline of near grass
float haze9(vec2 at, vec3 dir, float thick, float fall) {
  float sum = 0.;
  for (int i = 0; i < 9; i++) sum += haze(dir, min(far9(at, i), 30000.), thick, fall);
  return sum / 9.;
}
// moonlight through thin cloud: "low" behind it. In the picture's own plane, so no edge shows in it; so wide and
// so soft that the land only dims and clears, since a patch crossing the grass under a clear sky draws the eye
float moon(vec2 at, float low, float high) {
  float c = two(at * vec2(.7, .4) + CLOUDS, vec2(.0021, .0008));
  return mix(mix(high, low, smoothstep(.20, .85, c)), 1., uLight);
}
// the air at night has the colour of the sky low down (camera.night_sky), which far mountains take on
const vec3 NIGHT_AIR = vec3(.037, .077, .124);
`;

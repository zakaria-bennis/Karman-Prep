/*
 * What moves in the open-land places (flower-meadow, green-hills, highlands, savanna, golden-steppe): wind in the
 * grass, and the shadows of clouds crossing the land. GLSL for `shader` in plate.ts, put before a place's own.
 */
export const OPEN_LAND = /* glsl */ `
// keeps much of the colour that is there: for a place so colourful that the camera would burn it out
vec3 calm(vec3 light, float much) { return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, much); }
// the breeze goes the way the clouds do (sky.ts): 1 to the right, -1 to the left
#define WIND (uStripDay.y > 0. ? -1. : 1.)
#ifndef CLOUDS
#define CLOUDS vec2(0.)
#endif
#ifndef BREEZE
#define BREEZE 3.5 // how strong it is at the ground, in metres a second: 1.2 light, 3.5 gentle (grass runs in waves)
#endif
// what the wind carries: large and small go the same way, the small a little behind, so it is never one stiff sheet
float two(vec2 p, vec2 by) { return noise(p + by * uTime) * .62 + noise((p + by * uTime * .86) * 2.7 + .37) * .38; }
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
// gusts that cross the ground as fast as the wind blows, near and far things one after the other: 0 calm, 1 blowing.
// "wide": metres from one to the next, about
float gust(vec2 ground, float wide) {
  return smoothstep(.40, .70, two(ground / wide, vec2(-WIND, .22) * BREEZE / wide));
}
// A dusk with bright clouds and no stars yet: sky.ts takes a cloud's lit edge for a star and makes it flicker. This gives
// the sky back as it was photographed, with only the breath of thin cloud passing before it
vec3 starless(vec3 light, vec2 at) {
  float much = skyAt(at) * (1. - uLight);
  if (much <= 0.) return light;
  vec3 still = texture(uNight, at).rgb, seen = stars(still, at);
  vec2 p = at * vec2(.62, 1.7) + vec2(uEye * .37 - uTime * .0010 * WIND, uHalf * 5. + uPitch * 3.);
  float thin = noise(p) * .6 + noise(p * 2.3 + vec2(uTime * .0004, .31)) * .4;
  still *= 1. + vec3(.30, .28, .25) * smoothstep(.40, .85, thin);
  return max(light + (still * still - seen * seen) * uTopNight * (1. - uLight), 0.);
}
// how grass and flowers move: a gust lays them over, and they spring back a little more than once a second, each in its
// own time. "tall": how far a stem's head moves in a gust, in metres; less with distance
vec2 sway(vec2 at, float far, float tall) {
  far = soft(at);
  float blow = .18 + .82 * gust(spot(normalize(look(at)), min(far, 400.)), 130.);
  float own = noise(at * vec2(.30, .22)) * 40.;
  float spring = sin(uTime * 7.3 + own) * .6 + sin(uTime * 10.1 + own * 1.7 + 1.) * .4;
  float lean = WIND * blow * (.72 + .28 * spring * smoothstep(.0, .5, blow)) * min(BREEZE / 3.5, 1.3);
  float size = tall / max(far, 1.6) / uHalf * .5;
  return -vec2(lean, abs(lean) * .10) * min(size, .0034);
}
// light running over grass that bends: a soft shimmer, brighter where it leans
float shimmer(vec2 ground, float far, float wide) {
  float near = smoothstep(900., 120., far) * smoothstep(3., 14., far);
  return (gust(ground, wide) - .4) * near;
}
// shadows of clouds on far and near land: 1 in the sun, "deep" in the middle of a shadow
float clouded(vec2 ground, float wide, float deep) {
  float c = two(ground / wide + CLOUDS, vec2(-.0021 * WIND, .0006));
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
// the air at night has the colour of the sky low down (camera.night_sky), which far mountains take on
const vec3 NIGHT_AIR = vec3(.037, .077, .124);
// still water that lives: ripples, seen where the mask says water (scripts/dev/meadows-water.py). They go with the breeze, each
// length at its own true speed (1.25 m/s times the root of its length), come in patches, and draw what is mirrored up and
// down, hardly sideways. "much": of the picture's height
float waves(vec2 p, float size) {
  float run = 1.25 * sqrt(size) * uTime / size;
  return noise((p / size + vec2(-WIND, .35) * run) * .10) + noise((p / size + vec2(-WIND, -.55) * run) * .10 + .47) - 1.;
}
vec2 rippled(vec2 at, float far, float much) {
  float wet = mask(at);
  if (wet < .01) return vec2(0.);
  vec2 p = spot(normalize(look(at)), min(far, 600.)) * vec2(1., .6);
  float seen = log2(clamp(far * .035, .25, 16.)); // the shortest that can still be told apart there
  float sum = 0.;
  for (int i = -2; i <= 4; i += 2) {
    float w = max(1. - abs(seen - float(i)) / 2., 0.);
    if (w > 0.) sum += w * waves(p, exp2(float(i)));
  }
  float patches = smoothstep(.38, .62, noise((p + vec2(-WIND, .2) * BREEZE * uTime) / 210.));
  vec2 off = vec2(sum * .12, sum) * much * wet * mix(.22, 1., patches) * min(BREEZE / 1.2, 2.);
  return off * mask(at + off); // never into a leaf or a bank
}
// thistledown low over the grass, where the wind is weakest (1 m/s, forty to eighty metres off): a few, small, far apart; each fades in and out at the picture's edges
vec3 seeds(vec3 light, vec2 at, float low, float high) {
  float shape = uPlate.y / uPlate.x, sum = 0.;
  for (int i = 0; i < 9; i++) {
    float n = float(i), a = fract(n * .618 + .13), b = fract(n * .755 + .37), size = mix(.0006, .0013, fract(n * .37));
    float x = fract(a + WIND * uTime * mix(.011, .020, b));
    float y = mix(low, high, b) + .018 * sin(uTime * .23 + n * 2.1) + .007 * sin(uTime * .61 + n);
    vec2 d = (at - vec2(x, y)) * vec2(1., shape);
    sum += exp(-dot(d, d) / size / size) * smoothstep(0., .08, x) * smoothstep(1., .92, x);
  }
  return light + vec3(1., .96, .86) * uTopDay * .22 * sum * uLight;
}
// fireflies over warm grass at night: few and soft, each with a slow light of its own
vec3 fireflies(vec3 light, vec2 at, float low, float high) {
  if (uLight > .98) return light;
  float shape = uPlate.y / uPlate.x, sum = 0.;
  for (int i = 0; i < 18; i++) {
    float n = float(i), a = fract(n * .618 + .21), b = fract(n * .755 + .08);
    float near = b * b; // the nearer, the lower and the larger
    vec2 p = vec2(a + .022 * sin(uTime * .11 + n * 1.9) + .008 * sin(uTime * .37 + n * 4.),
                  mix(low, high, near) + .016 * sin(uTime * .17 + n * 2.7) + .006 * sin(uTime * .43 + n));
    float glow = smoothstep(.35, 1., sin(uTime * mix(.55, .95, a) + n * 2.4)), size = mix(.0009, .0026, near);
    vec2 d = (at - p) * vec2(1., shape);
    float r = dot(d, d) / size / size;
    sum += (exp(-r) + .10 * exp(-r / 14.)) * glow;
  }
  return light + vec3(.62, .70, .13) * .55 * sum * (1. - uLight);
}
`;

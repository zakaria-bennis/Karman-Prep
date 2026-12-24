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
  return smoothstep(.40, .72, two(ground / wide, vec2(-.0125 * WIND, .0045)));
}
// how grass and flowers lean: neighbours together, or the picture tears; more in a gust, less with distance.
// "tall": how far a stem's head moves, in metres
vec2 sway(vec2 at, float far, float tall) {
  far = soft(at);
  float blow = .35 + .65 * smoothstep(.4, .7, noise(at * vec2(.16, .10) - vec2(uTime * .012 * WIND, 0.)));
  float own = noise(at * vec2(.30, .22)) * 15.;
  float slow = sin(uTime * 1.05 + own) * .6 + sin(uTime * 1.71 + own * 1.6 + 1.) * .4;
  float lean = (slow * .6 + (noise(vec2(uTime * .021, .3) + at * .08) - .5) * 1.4) * blow;
  float size = tall / max(far, 1.6) / uHalf * .5;
  return vec2(lean + WIND * blow * -.35, slow * .10) * min(size, .0034);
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
// the air at night has the colour of the sky low down (camera.night_sky), which far mountains take on
const vec3 NIGHT_AIR = vec3(.037, .077, .124);
// still water that lives: long slow ripples, seen where the mask says water (scripts/dev/meadows-water.py). They go with the
// breeze and lie flat to the eye, so they move what is mirrored mostly up and down. "much": of the picture's height
vec2 rippled(vec2 at, float far, float much) {
  float wet = mask(at);
  if (wet < .01) return vec2(0.);
  vec2 p = spot(look(at), min(far, 400.)) * vec2(.35, 1.);
  float wide = clamp(far * .035, .25, 9.);
  float a = noise(p / wide * .11 + vec2(-.011 * WIND, .017) * uTime) - .5, b = noise(p / wide * .043 + vec2(-.006 * WIND, -.009) * uTime + .4) - .5;
  vec2 off = vec2((a - b) * .35, a + b) * much * wet * (.35 + .65 * smoothstep(.40, .62, noise(p * .0045 + vec2(-.0035 * WIND, .001) * uTime)));
  return off * mask(at + off); // never into a leaf or a bank
}
// thistledown on the breeze by day: a few, small, far apart and slow; each fades in and out at the picture's edges
vec3 seeds(vec3 light, vec2 at, float low, float high) {
  float shape = uPlate.y / uPlate.x, sum = 0.;
  for (int i = 0; i < 9; i++) {
    float n = float(i), a = fract(n * .618 + .13), b = fract(n * .755 + .37), size = mix(.0006, .0013, fract(n * .37));
    float x = fract(a + WIND * uTime * mix(.0045, .0085, b));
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

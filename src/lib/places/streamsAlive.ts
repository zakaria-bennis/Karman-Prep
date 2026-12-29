/*
 * Small things that move by themselves in the small waters, now and then and slowly: a gust that crosses the leaves, a
 * ring that opens on still water, a leaf that comes down, fireflies on a warm night. Drawn, not filmed, so none of it
 * ever repeats. Put it after STREAM (streams.ts), and call what the place has.
 *
 * Speeds are the real ones (prototypes/PLACES-NEXT-2026-12-24.md, "Physics"), in metres and seconds, turned into
 * pictures by the distance: a light wind of about 1.5 metres a second, a leaf that sinks 1.2, a ring that opens .3.
 */
export const ALIVE = /* glsl */ `
/** Which way the wind goes, as the place's clouds show it (sky.ts): 1 to the right, -1 to the left. */
#ifndef DOWNWIND
#define DOWNWIND 1.
#endif
float chance(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
/** How a gust that crosses the picture bends what hangs or stands "far" away, and how that sways back. */
vec2 swayed(vec2 at, float far) {
  float near = 1. / (1. + far * .045);
  // the gust itself, then each stalk's own answer to it, a little late
  float gust = noise(vec2(at.x * .32 - DOWNWIND * uTime * .32 * 1.5 / (2. * uHalf * max(far, 4.)), .37 + uTime * .0034)) - .42;
  float own = noise(at * vec2(2.3, .5)) * 21. + at.x * 23.;
  // a stalk springs back about once in a second and a half, and more so while the gust is on it
  float spring = .20 + abs(gust) * 1.1;
  vec2 sway = vec2(gust * 5. + (sin(uTime * 4.1 + own) + .5 * sin(uTime * 6.3 + own * 1.7)) * spring,
                   sin(uTime * 3.3 + own * 1.3) * spring * .35 + abs(gust) * .5);
  return near * sway;
}
/** Leaves and reeds lean with it. "reach": in pictures, near the eye. */
vec2 lean(vec2 at, float far, float reach) {
  float leaf = leafy(at);
  return leaf <= 0. ? vec2(0.) : leaf * reach * swayed(at, far);
}
/** Where on the level water at height "level" the view meets it, in metres. */
vec2 onWater(vec3 dir, float level) { return dir.xy * ((uEye - level) / max(-dir.z, .004)); }
/** The waves of a light wind on open water, as slopes, across and away from us: "p" in metres. Each length from a hand
 *  to a stride runs at its own speed (gravity, and for the short ones the water's skin); what is finer than a dot of the
 *  screen is left out. Lengths fade in and out from place to place, so no pattern lasts. */
vec2 ripples(vec2 p, float far) {
  vec2 slope = vec2(0.);
  float dot_ = far * far / uEye * 2. * uHalf / uSize.x;
  for (int i = 0; i < 11; i++) {
    float f = float(i), size = .075 * pow(1.36, f), k = 6.2832 / size;
    float seen_ = smoothstep(2., 5., size / dot_);
    if (seen_ <= 0.) continue; // too short to be made out from here
    float way = (chance(f + 3.) - .5) * 2.3, own = chance(f + 60.) * 6.28;
    vec2 to = vec2(cos(way) * DOWNWIND, sin(way));
    float here = noise(p / (size * 61.) + vec2(chance(f), chance(f + 7.)) - to * uTime * .004);
    float push = smoothstep(.36, .66, here) * seen_;
    slope += to * push * cos(k * dot(p, to) - sqrt(9.81 * k + 7.4e-5 * k * k * k) * uTime + own + here * 9.);
  }
  return slope;
}
/** What those slopes do to the mirror: where it now looks, never onto a leaf or a stalk. */
vec2 mirrored(vec2 at, vec2 slope) {
  vec2 by = clamp(slope * vec2(.55, 1.) / uHalf * vec2(1., uPlate.x / uPlate.y), -.035, .035);
  vec2 less = by * .3;
  float free_ = wet(at + by) * wet(at + by * .6);
  return mix(less * wet(at + less) * wet(at + less * .5), by, free_);
}
/** Rings that open on still water, as from a fish or a drop: "often" seconds apart, somewhere in "box" (left, near,
 *  right, far, in metres). What it gives bends the mirror: across and down the picture. */
vec2 rings(vec2 p, vec4 box, float often, float size) {
  vec2 bend = vec2(0.);
  for (int i = 0; i < 3; i++) {
    float turn = uTime / (often * 3.) + float(i) / 3. + .21, n = floor(turn) * 3. + float(i);
    float age = fract(turn) * often * 3.;
    vec2 off = p - mix(box.xy, box.zw, vec2(chance(n), chance(n + 41.)));
    // the crests, a quarter of a metre apart, run .6 a second and die out at the front, which opens half as fast
    float r = length(off), front = .30 * age, back = (r - front + .22) / .24;
    float wave = sin((r - .61 * age) * 26.) * exp(-back * back) * exp(-age * .20) * smoothstep(0., .6, age);
    bend += off / max(r, .05) * wave;
  }
  return bend * vec2(1., .6) * size;
}
/** Rings that run out without end from where a fall meets its pool ("foot", in metres), as bends of the mirror. */
vec2 fallen(vec2 p, vec2 foot, float size) {
  vec2 off = p - foot;
  float r = length(off) + .3 * noise(p * .11);
  // waves .35, .6 and 1 metre long, each at its own speed: 1.25 metres a second times the root of the length
  float wave = sin(17.95 * r - 13.3 * uTime) * .5 + sin(10.47 * r - 10.1 * uTime + 1.) + sin(6.28 * r - 7.85 * uTime + 2.) * .8;
  return off / max(r, .3) * vec2(1., .6) * wave * exp(-r / 4.5) * smoothstep(.2, 1.2, r) * size;
}
/** Fine spray that rises from the foot of a fall and leaves with the wind. "foot": on the picture; "tall": its height. */
vec3 spray(vec3 light, vec2 at, vec2 foot, float tall, vec3 white) {
  vec2 q = (at - foot) / tall * vec2(uPlate.x / uPlate.y, 1.);
  float up = max(-q.y, 0.);
  q.x -= up * up * .55; // the wind takes it, more the higher it is
  vec2 p = q * vec2(.16, .22) + vec2(-uTime * .020, uTime * .034);
  float puff = noise(p) * .6 + noise(p * 2.3 + .4) * .4;
  float body = exp(-q.x * q.x * 1.7 / (1. + up)) * exp(-up * 2.1) * smoothstep(-.16, .02, -q.y);
  return mix(light, white, clamp(body * smoothstep(.25, .8, puff) * .62, 0., .6));
}
/** A leaf now and then that comes down turning, "apart" metres away or up to twice as far; its colour lies between two. It
 *  sinks 1.2 metres a second and swings; then for some seconds there is none. */
vec3 leaves(vec3 light, vec2 at, vec3 one, vec3 two, float apart, float bright) {
  float wide = uPlate.x / uPlate.y;
  for (int i = 0; i < 4; i++) {
    float f = float(i), away = apart * (1. + .33 * f), across = 2. * uHalf * away; // metres from side to side there
    float falls = across / wide * 1.15 / 1.2, lasts = falls + 7. + 5. * f;
    float turn = uTime / lasts + .62 + f * .09, // none is in the air at the first moment
       n = floor(turn) * 7. + f, t = fract(turn) * lasts / falls;
    if (t > 1. || far(at) < away) continue;
    float s = t * falls;
    vec2 q = vec2(mix(.04, .96, chance(n)), mix(-.08, 1.07, t));
    q += vec2(s * .35 + .16 * sin(s * 2.6 + n), .05 * sin(s * 5.2 + n * 1.7) * wide) / across;
    vec2 d = (at - q) * vec2(across, across / wide) / .075;
    if (dot(d, d) > 2.) continue;
    float a = s * (1.1 + chance(n + 3.)) + n, tip = .30 + .70 * abs(sin(s * 3.1 + n * 2.3));
    d = vec2(cos(a) * d.x - sin(a) * d.y, (sin(a) * d.x + cos(a) * d.y) / tip);
    float round_ = atan(d.y, d.x + 1e-5), edge = .52 + .30 * abs(cos(round_ * 2.5)) + .06 * cos(round_ * 11.);
    float in_ = 1. - smoothstep(edge - .2, edge + .2, length(d));
    vec3 own = mix(one, two, chance(n + 7.)) * bright * (.55 + .75 * tip);
    light = mix(light, own, in_);
  }
  return light;
}
/** Fireflies: a few warm sparks low over the ground that wander, glow and go out again. Night only. */
vec3 fireflies(vec3 light, vec2 at, vec4 box) {
  float wide = uPlate.x / uPlate.y;
  for (int i = 0; i < 9; i++) {
    float f = float(i), beat = fract(uTime / (5.5 + 3. * chance(f)) + chance(f + 11.));
    vec2 q = mix(box.xy, box.zw, vec2(chance(f + 20.), chance(f + 30.)));
    q += vec2(noise(vec2(uTime * .006, f * .137)) - .5, noise(vec2(f * .171, uTime * .007)) - .5) * vec2(.16, .10);
    vec2 d = (at - q) * vec2(wide, 1.);
    float glow = smoothstep(0., .18, beat) * (1. - smoothstep(.25, .62, beat)) * step(5., far(at));
    float r2 = dot(d, d);
    light += (exp(-r2 / 1.6e-6) * .9 + exp(-r2 / 2.4e-5) * .022) * glow * vec3(.85, .95, .22) * (1. - uLight);
  }
  return light;
}
`;

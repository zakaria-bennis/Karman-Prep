/*
 * Small things that move by themselves in the small waters, now and then and slowly: a gust that crosses the leaves, a
 * ring that opens on still water, a leaf that comes down, fireflies on a warm night. Drawn, not filmed, so none of it
 * ever repeats. Put it after STREAM (streams.ts), and call what the place has.
 */
export const ALIVE = /* glsl */ `
float chance(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
/** Leaves and reeds lean with a gust that crosses the picture, and sway back. "reach": in pictures, near the eye. */
vec2 lean(vec2 at, float far, float reach) {
  float leaf = leafy(at);
  if (leaf <= 0.) return vec2(0.);
  float near = 1. / (1. + far * .045);
  // the gust itself, then each stalk's own answer to it, a little late
  float gust = noise(vec2(at.x * .32 - uTime * .021, .37 + uTime * .0034)) - .42;
  float own = noise(at * vec2(2.3, .5)) * 21. + at.x * 23.;
  vec2 sway = vec2(gust * 5.5 + sin(uTime * .85 + own) * .55 + sin(uTime * 1.43 + own * 1.7) * .25,
                   sin(uTime * .67 + own * 1.3) * .22 + abs(gust) * .5);
  return leaf * reach * near * sway;
}
/** Where on the level water at height "level" the view meets it, in metres. */
vec2 onWater(vec3 dir, float level) { return dir.xy * ((uEye - level) / max(-dir.z, .004)); }
/** Rings that open on still water, as from a fish or a drop: "often" seconds apart, somewhere in "box" (left, near,
 *  right, far, in metres). What it gives bends the mirror: across and down the picture. */
vec2 rings(vec2 p, vec4 box, float often, float size) {
  vec2 bend = vec2(0.);
  for (int i = 0; i < 3; i++) {
    float turn = uTime / (often * 3.) + float(i) / 3. + .21, n = floor(turn) * 3. + float(i);
    float age = fract(turn) * often * 3.;
    vec2 off = p - mix(box.xy, box.zw, vec2(chance(n), chance(n + 41.)));
    float r = length(off), front = .30 * age, back = (r - front + .22) / .24;
    float wave = sin((r - front) * 26.) * exp(-back * back) * exp(-age * .20) * smoothstep(0., .6, age);
    bend += off / max(r, .05) * wave;
  }
  return bend * vec2(1., .6) * size;
}
/** A leaf now and then that comes down turning, at least "apart" metres in front; its colour lies between two. */
vec3 leaves(vec3 light, vec2 at, vec3 one, vec3 two, float apart, float bright) {
  float wide = uPlate.x / uPlate.y;
  for (int i = 0; i < 5; i++) {
    float f = float(i), lasts = 17. + 6. * chance(f + 9.);
    float turn = uTime / lasts + f * .2 + .13, n = floor(turn) * 7. + f, t = fract(turn);
    float away = apart * (1. + 1.4 * chance(n + 2.));
    if (far(at) < away) continue;
    vec2 q = vec2(mix(.04, .96, chance(n)), mix(-.06, .92, t));
    q.x += .030 * sin(uTime * .9 + n) + .05 * (t - .5) * (chance(n + 5.) - .3);
    q.y += .012 * sin(uTime * 1.8 + n * 1.7);
    vec2 d = (at - q) * vec2(wide, 1.) * away / apart / .0085;
    if (dot(d, d) > 2.) continue;
    float a = uTime * (.5 + .4 * chance(n + 3.)) + n, tip = .30 + .70 * abs(sin(uTime * 1.1 + n * 2.3));
    d = vec2(cos(a) * d.x - sin(a) * d.y, (sin(a) * d.x + cos(a) * d.y) / tip);
    float round_ = atan(d.y, d.x + 1e-5), edge = .52 + .30 * abs(cos(round_ * 2.5)) + .06 * cos(round_ * 11.);
    float in_ = 1. - smoothstep(edge - .12, edge + .12, length(d));
    vec3 own = mix(one, two, chance(n + 7.)) * bright * (.55 + .75 * tip);
    light = mix(light, own, in_ * smoothstep(0., .05, t) * (1. - smoothstep(.93, 1., t)));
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
    light += (exp(-r2 / 1.6e-6) * .9 + exp(-r2 / 6e-5) * .035) * glow * vec3(.85, .95, .22) * (1. - uLight);
  }
  return light;
}
`;

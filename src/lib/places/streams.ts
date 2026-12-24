/*
 * What the five small waters share on the device (forest-stream, reed-pond, waterfall-pool, boulder-creek,
 * autumn-brook): their water moves the way the real one was worked out to run (scripts/dev/streams-water.py). The
 * picture's own threads, foam and glints are carried along the current, twice and half a turn apart, so no moment
 * ever starts again. Put STREAM before the place's own `stir` and `live`.
 *
 * noise.webp holds more than noise here: green and blue are the current, across and down the picture, each .5 at
 * rest. The mask is 0 for land, up to .4 for leaves that stir, and .5 to 1 for water: how much of it is foam.
 */
export const STREAM = /* glsl */ `
float wet(vec2 at) { return smoothstep(.42, .5, mask(at)); }
float white(vec2 at) { return clamp(mask(at) * 2. - 1., 0., 1.); }
float leafy(vec2 at) { return smoothstep(.02, .4, mask(at)) * (1. - step(.45, mask(at))); }
/** The current here, in pictures a second (CURRENT, REACH and BED: the place's own numbers). */
vec2 current(vec2 at) {
  vec2 c = texture(uNoise, clamp(at, .002, .998)).gb * 2. - 1.00392;
  return c * abs(c) * CURRENT;
}
vec3 still(vec2 at) {
  vec3 a = texture(uDay, at).rgb, b = texture(uNight, at).rgb;
  return mix(b * b * uTopNight, a * a * uTopDay, uLight);
}
/** The water itself, carried along: two copies that fade in and out in turn, out of step from place to place. */
vec3 carried(vec3 light, vec2 at, float turn) {
  float w = wet(at);
#ifdef WATER
  // filmed water moves by itself, and until its film plays it is the film's first picture
  w *= 1. - smoothstep(.55, .95, white(at));
#endif
  if (w <= 0.) return light;
  vec2 c = current(at);
  float speed = length(c * vec2(1., uPlate.y / uPlate.x));
  if (speed < .0004) return light;
  // never far in one turn, or the picture would tear; fast water still goes further than slow
  c *= REACH / turn * (1. - exp(-speed * turn / REACH)) / speed;
  // foam travels; through clear water the bed is seen, and that must stay where it is
  c *= mix(BED, 1., smoothstep(.02, .35, white(at)));
  float t = uTime / turn + noise(at * vec2(.9, .7)) * .9;
  float a = fract(t), b = fract(t + .5), k = abs(a * 2. - 1.);
  vec2 one = at - c * (a - .5) * turn, two = at - c * (b - .5) * turn;
  one = mix(at, one, wet(one));
  two = mix(at, two, wet(two));
  vec3 moved = mix(still(one), still(two), k);
  // where the two copies agree least they would look faded: give the light its bite back
  float bite = 1. + .30 * (1. - abs(k * 2. - 1.)) * white(at);
  vec3 flat_ = (still(at + c * turn * .33) + still(at - c * turn * .33) + light) / 3.;
  return mix(light, max(flat_ + (moved - flat_) * bite, 0.), w);
}
/** Small waves on open water, across and down the picture: what bends the mirror. */
vec2 waves(vec2 at, float far, float size) {
  vec2 p = vec2((at.x - .5) * 3.1, log(far) * 1.1);
  float a = noise(p * 1.3 + vec2(uTime * .0040, uTime * .0120)) - .5;
  float b = noise(p * 2.9 - vec2(uTime * .0070, -uTime * .0190)) - .5;
  float c = noise(p * vec2(5.1, 7.3) + vec2(uTime * .0100, uTime * .0310)) - .5;
  return vec2((b + c * .6) * .3, a * .7 + b * .8 + c * .7) * size;
}
/** Wind in the leaves the mask marks. */
vec2 wind(vec2 at, float far, float reach) {
  float leaf = leafy(at);
  if (leaf <= 0.) return vec2(0.);
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  float own = at.x * 61. + at.y * 37.;
  return leaf * reach / (1. + far * .06) * vec2(gust * 8. + sin(uTime * 1.25 + own) * .55, sin(uTime * .93 + own * 1.3) * .32);
}
`;

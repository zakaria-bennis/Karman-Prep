/*
 * What moves in the winter places (frozen-lake, snowfield, winter-valley, arctic-bay, frost-meadow), as GLSL to put
 * before a place's own `stir` and `live` (plate.ts). Winds are in metres a second.
 */

/** `float blown(dir, wind)`: snow the wind draws over level ground at height 0, in long low threads that wind
 *  about, come in gusts and stand a hand high. Gives how much of it hides the ground there. */
export const BLOWN_SNOW = /* glsl */ `
float blown(vec3 dir, vec2 wind) {
  vec2 way = normalize(wind), side = vec2(-way.y, way.x);
  float veil = 0.;
  for (int k = 0; k < 3; k++) { // three heights: they slide over one another as the view moves
    float away = min((uEye - .03 - .11 * float(k)) / max(-dir.z, 1e-5), 3000.);
    vec2 p = dir.xy * away;
    vec2 q = vec2(dot(p, way) - length(wind) * (1. + .12 * float(k)) * uTime - 145., dot(p, side));
    q.y += (noise(q / 420.) - .5) * 15. + (noise(q / 130. + .4) - .5) * 4.;
    float gust = smoothstep(.44, .78, noise(q / vec2(520., 260.) + vec2(uTime * .0013, 0.)));
    float thread = smoothstep(.40, .80, noise(q / vec2(170., 9.)));
    float fine = .55 + .9 * noise(q / vec2(46., 2.6));
    float close = smoothstep(260., 40., away); // far threads are thinner than a point of the picture
    veil += gust * mix(.14, thread * fine, close) * (.52 - .16 * float(k));
  }
  return clamp(veil, 0., 1.);
}
`;

/** `float glitter(at, far, light)`: single crystals that catch the light and let it go again. */
export const GLITTER = /* glsl */ `
float glitter(vec2 at, float far, float light) {
  vec2 p = at * uPlate / 3.2, cell = floor(p);
  vec3 r = fract(sin(vec3(dot(cell, vec2(12.99, 78.23)), dot(cell, vec2(39.35, 11.14)), dot(cell, vec2(73.16, 52.24)))) * 43758.55);
  vec2 off = fract(p) - .2 - .6 * r.yz;
  float beat = pow(.5 + .5 * sin(uTime * (.25 + .5 * r.y) + r.z * 6.283), 14.);
  return step(.965, r.x) * beat * exp(-dot(off, off) * 14.) * smoothstep(.12, .4, light) * smoothstep(34., 6., far);
}
`;

/** `vec2 cloudward(at, far)`: the photographed sky drifts, very slowly, back and forth; what stands before it does not. */
export const SLOW_SKY = /* glsl */ `
vec2 cloudward(vec2 at, float amount) {
  float open = smoothstep(.965, .998, texture(uDepth, at).g);
  return vec2(sin(uTime * .0058) * amount, sin(uTime * .0041 + 1.) * amount * .2) * open;
}
`;

/** `float solid(at, far)`: the distance, but on a skyline the mountain's own. Between it and the sky the picture's
 *  distances run together, and haze laid by those would draw a bright line round every peak. Where one thing stands
 *  before another the two are blended, or the haze would stop round every tree in small square steps. */
export const SKYLINE = /* glsl */ `
float solid(vec2 at, float far) {
  ivec2 last = textureSize(uDepth, 0) - 1;
  vec2 q = at * vec2(last + 1) - .5, f = fract(q);
  float sum = 0., all = 0.;
  for (int i = 0; i < 4; i++) { // the four points around, all but the sky
    ivec2 o = ivec2(i & 1, i >> 1);
    float d = texelFetch(uDepth, clamp(ivec2(floor(q)) + o, ivec2(0), last), 0).r;
    vec2 near = mix(1. - f, f, vec2(o));
    float w = (near.x * near.y + 1e-4) * step(d, .995);
    sum += d * w;
    all += w;
  }
  return all > 0. ? min(far, NEAR * exp(sum / all * log(FAR / NEAR))) : far;
}
`;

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

/** `float snowfall(dir, far, much)`: snow coming down on a light breeze. Flakes hang at seven distances from 4 to 230
 *  metres, and whatever stands nearer than they do hides them. Every one sinks between half a metre and a metre a second and
 *  drifts 0.4 m/s to the clouds' side, swaying a little, so near ones pass quickly and far ones hardly seem to move. Near
 *  the eye they are few, large and soft; far off, fine and many. `much`: 1 is a quiet fall, .5 the last flakes of it. Gives
 *  how much of a flake covers that point: `light = mix(light, SNOW_LIGHT, snowfall(dir, far, 1.));` It is falling already at
 *  time 0, never comes round again, and costs seven small steps.
 *  `vec3 snowsky(light, dir, open)`: the cloud it falls from, over the sky that is in the picture: no snow comes from a clear
 *  one. `open`: how much of the sky still shows, 0 to 1. */
export const SNOWFALL = /* glsl */ `
#define SNOW_LIGHT mix(vec3(.17, .20, .25), vec3(.93, .94, .96), uLight)
float snowfall(vec3 dir, float far, float much) {
  float all = 0.;
  for (int k = 0; k < 7; k++) {
    float d = 4. * pow(1.97, float(k)); // 4, 8, 16, 30, 60, 120 and 230 metres away: the last are the air itself
    if (far < d) break;
    vec2 p = dir.xz / dir.y * d; // where we look through that sheet of air, in metres
    float wide = d * .066 + .10; // one flake to a cell of this size
    p.x += (noise(vec2(uTime * .006, float(k) * .37)) - .5) * min(.5 * wide, 1.2) - uTime * .40 * DOWNWIND;
    float lane = floor(p.x / wide);
    float own = fract(sin(lane * 91.7 + float(k) * 37.3) * 4375.85);
    p.y += uTime * mix(.50, .95, own) + own * 77.;
    vec2 cell = vec2(lane, floor(p.y / wide));
    vec3 r = fract(sin(vec3(dot(cell, vec2(12.99, 78.23)), dot(cell, vec2(39.35, 11.14)), dot(cell, vec2(73.16, 52.24))) + float(k) * 7.7) * 43758.55);
    vec2 at = (r.xy - .5) * .5;
    at.x += min(.13, .11 / wide) * sin(uTime * (.9 + .9 * r.z) + r.x * 40.);
    vec2 off = (fract(p / wide) - .5 - at) * wide / d; // now as an angle: a flake is as large as the camera sees it
    // two or three centimetres across, as large as flakes get; the far ones are held at what a camera can still draw
    float size = (k == 0 ? .0046 : k == 1 ? .0021 : k == 2 ? .0013 : k == 3 ? .0010 : .0009) * (.7 + .6 * r.y);
    float soft = k == 0 ? 1. : k == 1 ? .95 : .8; // out of focus close by
    // no disc: two or three soft lumps that hang together, turning slowly, drawn out a little along the fall
    float turn = r.x * 40. + uTime * (r.y - .5) * .8;
    vec2 arm = vec2(cos(turn), sin(turn)) * size * (.30 + .35 * r.z / .6);
    off.y *= .62; // the shutter is open for a moment: it is drawn out along its fall
    float near = min(length(off - arm), min(length(off + arm * .9) * 1.18, length(off - arm.yx * vec2(-1., 1.) * .8) * (1.1 + r.y)));
    float flake = 1. - smoothstep(size * .82 * (1. - soft), size * .82, near);
    float there = step(r.z, much * (k == 0 ? .045 : k == 1 ? .20 : k < 5 ? .72 : .90));
    float glint = 1. + .45 * step(.86, fract(r.x * 7.3 + r.y * 3.1)); // one in seven catches the light
    all += (1. - all) * flake * there * min(glint * (k == 0 ? .17 : k == 1 ? .42 : k < 4 ? .70 : k == 4 ? .55 : .34), 1.);
  }
  return all;
}
vec3 snowsky(vec3 light, vec3 dir, float open) {
  // a level ceiling seen from below: its folds draw together toward the horizon
  vec2 p = dir.xy / (max(dir.z, 0.) + .13) * .16;
  p.x -= uTime * .00055 * DOWNWIND;
  vec2 bend = vec2(noise(p * .45 + .2), noise(p * .45 + .7)) - .5;
  p += bend * .26;
  float fold = noise(p) * .50 + noise(p * 2.1 + .3) * .27 + noise(p * 4.7 + vec2(uTime * .0004, .6)) * .15 + noise(p * 10.3) * .08;
  float thick = smoothstep(.30 + .22 * open, .52 + .22 * open, fold);
  float shade = smoothstep(.34, .72, fold);
  vec3 cloud = mix(mix(vec3(.036, .050, .070), vec3(.019, .027, .040), shade), mix(vec3(1.06, 1.05, 1.04), vec3(.50, .56, .66), shade), uLight);
  cloud = mix(cloud, light, .25); // the glow that is there shines through it
  return mix(light, cloud, mix(.35, 1., thick) * (1. - .55 * open * (1. - thick)));
}
`;

/** `float plume(at, wind)`: snow the wind takes off crests and ridges, under a clear sky: thin streamers that leave the
 *  skyline on the lee side, tear and dissolve. `wind`: to which side it blows on the picture, and how far a streamer
 *  reaches, as a share of the picture (vec2(.05, -.012): to the right, a little up). Only high, far ridges smoke. */
export const PLUME = /* glsl */ `
float plume(vec2 at, vec2 wind) {
  if (texture(uDepth, at).r < .95 && texture(uDepth, at).r > .0 && far(at) < 1500.) return 0.;
  float gust = smoothstep(.36, .66, noise(vec2(at.x * .9 - uTime * .0042, at.y * .3 + uTime * .0007)));
  float all = 0.;
  for (int i = 1; i <= 9; i++) {
    float s = float(i) / 9.;
    // is there a crest upwind, just below this point? Asked of the softened distances, and never at the rim itself: the
    // sharp ones go in steps, and a streamer would copy every step and every tree into the sky
    vec2 from = at - wind * s - vec2(0., .020 * s * s); // it blows out level and then settles
    float here = 0., over = 0.;
    for (int j = -1; j <= 1; j++) {
      here += texture(uDepth, from + vec2(float(j) * .006, .006)).g / 3.;
      over += texture(uDepth, from + vec2(float(j) * .006, -.016)).g / 3.;
    }
    all += smoothstep(.985, .90, here) * smoothstep(.90, .985, over) * smoothstep(.0, .30, s) * exp(-2.4 * s);
  }
  vec2 q = vec2(dot(at, normalize(wind)), dot(at, vec2(-normalize(wind).y, normalize(wind).x)) * uPlate.y / uPlate.x);
  float torn = noise(q * vec2(5., 26.) - vec2(uTime * .024, 0.)) * .62 + noise(q * vec2(13., 61.) - vec2(uTime * .041, .3)) * .38;
  return clamp(all * .55, 0., 1.) * gust * smoothstep(.34, .72, torn);
}
`;

/** `float shaded(dir, far, wind)`: the shadows of the clouds that sail over the land, wide and soft, on the same wind as
 *  they are. 0 in the sun, 1 in the middle of a shadow: `light *= 1. - .3 * uLight * shaded(dir, far, vec2(6., 1.));` */
export const CLOUD_SHADOW = /* glsl */ `
float shaded(vec3 dir, float far, vec2 wind) {
  vec2 p = dir.xy * min(far, 30000.) - wind * uTime * 2.4;
  float wide = smoothstep(200., 3000., far); // a valley's worth of clouds, or one meadow's
  p /= mix(1400., 9000., wide);
  float v = noise(p) * .62 + noise(p * 2.7 + .3) * .27 + noise(p * 6.1 + .7) * .11;
  return smoothstep(.44, .62, v) * (1. - step(50000., far));
}
`;

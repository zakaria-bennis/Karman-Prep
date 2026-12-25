/*
 * What moves in all five deserts, for a place's `stir` and `live` (GLSL, see lib/places/plate.ts): a breeze in the
 * plants near the eye and the slow shadows of clouds, under clear dry air. All of it slides for ever and never repeats
 * a step, because each part is a picture of noise read at its own steady speed.
 */
export const DESERT = /* glsl */ `
// the distance comes in 256 steps; the ones around a point, on the same slope, tell what lies between them
float smoothFar(vec2 at) {
  float d = texture(uDepth, at).r, sum = d * 2., n = 2.;
  for (int i = 0; i < 14; i++) {
    float a = float(i) * 2.39996, r = .0035 * sqrt(float(i) + 1.);
    float e = texture(uDepth, at + vec2(cos(a), sin(a) * 1.6) * r).r, w = step(abs(e - d), .016);
    sum += e * w;
    n += w;
  }
  return NEAR * exp(sum / n * log(FAR / NEAR));
}
// one wind for everything: 1 where it blows to the right, -1 to the left. The clouds decide, for their strip can only
// come from one side (sky.ts); without any it blows to the right
float windward() {
#ifdef CLOUDS_BY_DAY
  return uStripDay.y < 0. ? 1. : -1.;
#else
  return 1.;
#endif
}
// a breeze in the plants near the eye: each leans a little on its own, all of them when a gust comes by
vec2 breeze(vec2 at, float far, float reach) {
  float near = smoothstep(reach, reach * .25, far);
  if (near <= 0.) return at;
  float gust = noise(vec2(at.x * .35 - windward() * uTime * .021, uTime * .0045)) - .5;
  float small = noise(at * vec2(2.2, 3.1) + vec2(uTime * .031, uTime * .017)) - .5;
  float beat = sin(uTime * 5.2 + at.x * 70. + at.y * 40.) * (.5 + gust); // blades nod once a second
  return at + near * vec2(gust * .0040 + small * .0032 + beat * .00034, small * .0011);
}
// how much a point stands up from a flat plain: 0 the bare ground, which no wind moves, nor the foot of a plant; 1 its top
float tall(vec2 at) { return uEye + normalize(look(at)).z * NEAR * exp(texture(uDepth, at).r * log(FAR / NEAR)); } // in metres
float standing(vec2 at, float from, float to) { return smoothstep(from, to, tall(at)); }
float standing(vec2 at) { return standing(at, .05, .32); }
// how green a point is: leaves move, the sand and the trunks beside them do not
float leafy(vec2 at) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return smoothstep(-.02, .10, (c.g - max(c.r * .92, c.b)) / (c.g + .02));
}
// the distance of one single point, unmixed: halfway between a leaf and the sky is not a hill far off. A point on the
// skyline is part land, part sky, and takes the land's; share is then a half
float exact(vec2 at, out float share) {
  ivec2 p = ivec2(clamp(at, 0., .9999) * vec2(textureSize(uDepth, 0))), x = ivec2(1, 0), y = ivec2(0, 1);
  float d = texelFetch(uDepth, p, 0).r;
  share = 1.;
  if (d > .996) {
    d = min(min(texelFetch(uDepth, p + x, 0).r, texelFetch(uDepth, p - x, 0).r),
            min(texelFetch(uDepth, p + y, 0).r, texelFetch(uDepth, p - y, 0).r));
    share = .5;
  }
  share *= step(d, .996); // nothing but sky
  return NEAR * exp(d * log(FAR / NEAR));
}
// the clear air of a dry country (airlight, in plate.ts), clean at every leaf against the sky
vec3 desertAir(vec3 light, vec2 at, vec3 dir, float clear) {
  float share, far = exact(at, share);
  vec3 glow = mix(vec3(.016, .020, .027), vec3(.42, .50, .62), uLight);
  return mix(light, airlight(light, dir, far, clear, glow), share);
}
// where a point of the ground is, in metres, turned so that x runs along the wind (an angle from the right)
vec2 ground(vec3 dir, float far, float wind) {
  vec2 p = dir.xy * far;
  float c = cos(wind), s = sin(wind);
  return vec2(c * p.x + s * p.y, c * p.y - s * p.x);
}
// what no stored picture keeps: single grains that catch the light or hide from it, thickest close by, and the faint
// noise of a sensor in everything else. It belongs to the picture, so it stays where it is when the view drifts
vec3 grains(vec3 light, vec2 at, float far, float much) {
  vec2 p = floor(at * uPlate * .8);
  vec3 h = fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453);
  float own = h.x + h.y - 1., close = exp(-far / 34.);
  float dark = clamp(1. - dot(light, vec3(.3, .5, .2)) * 6., 0., 1.);
  light *= 1. + much * own * (.055 + .16 * close + .05 * dark);
  return light * (1. + (h - .5) * .035 * much * (.5 + dark));
}
// soft shadows of clouds crossing the land: 0 in the open, 1 below a cloud
float shadows(vec2 p, float speed) {
  return smoothstep(.48, .72, noise(vec2(p.x - windward() * uTime * speed, p.y) * .00042) * .7
                            + noise(vec2(p.x - windward() * uTime * speed, p.y + 900.) * .0011) * .3);
}
// fine sand that runs low over the ground in long threads, in gusts: how much of it lies over a point. p: the ground
// there in metres, x along the wind (from ground()); far: how far off it is
float running(vec2 p, float far) {
  float veil = 0.;
  for (int k = 0; k < 2; k++) { // two layers: the higher one is faster and thinner
    vec2 q = vec2(p.x - uTime * (2.3 + 1.1 * float(k)) + 60. * float(k), p.y);
    q.y += (noise(q / 340.) - .5) * 16. + (noise(q / 95. + .4) - .5) * 3.5;
    float gust = smoothstep(.40, .74, noise(q / vec2(430., 230.) + vec2(uTime * .0016, .2 * float(k))));
    float thread = smoothstep(.38, .78, noise(q / vec2(120., 7.5)));
    float wide = smoothstep(.36, .76, noise(q / vec2(300., 46.) + .3)); // far off only whole sheets of it show
    float fine = .5 + noise(q / vec2(34., 2.1));
    veil += gust * mix(thread * fine, wide, smoothstep(50., 190., far)) * (.62 - .2 * float(k));
  }
  return clamp(veil, 0., 1.);
}
// that sand in the light it flies through: a little brighter and paler than the ground below it, in sun as in shade
vec3 drifting(vec3 light, float veil) {
  float level = dot(light, vec3(.3, .5, .2));
  return light + veil * (light * .17 + vec3(level) * .10 + .002);
}
// sand smoking off the crests: behind an edge that stands in front of something farther, on its lee side, a thin plume
// streams away with the wind. wind: which way it blows across the picture (right is above 0); near, reach: which
// crests smoke, in metres
float smoking(vec2 at, float far, float wind, float near, float reach) {
  float plume = 0.;
  for (int i = 1; i <= 9; i++) {
    float t = float(i) / 9.;
    vec2 from = at + vec2(-wind * .055 * t, .020 * t * t + .003); // back along the wind and down to the edge
    float edge = NEAR * exp(texture(uDepth, from).r * log(FAR / NEAR));
    float is = smoothstep(1.35, 1.9, far / edge) * smoothstep(near, near * 1.6, edge) * smoothstep(reach, reach * .6, edge);
    plume = max(plume, is * (1. - t) * (1. - t));
  }
  if (plume <= 0.) return 0.;
  vec2 q = vec2(at.x - wind * uTime * .012, at.y + (at.x * wind) * .16);
  float gust = smoothstep(.36, .72, noise(vec2(at.x * .55 - wind * uTime * .009, at.y * .8 + uTime * .003)));
  float wisps = noise(q * vec2(1.3, 6.5)) * .6 + noise(q * vec2(3.7, 17.) + .3) * .4;
  return plume * gust * smoothstep(.34, .74, wisps);
}
`;

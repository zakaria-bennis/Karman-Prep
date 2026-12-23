/*
 * What moves in all five deserts, for a place's `stir` and `live` (GLSL, see lib/places/plate.ts): a breeze in the
 * plants near the eye and the slow shadows of clouds, under clear dry air. All of it slides for ever and never repeats
 * a step, because each part is a picture of noise read at its own steady speed.
 */
export const DESERT = /* glsl */ `
float open(vec2 at) { return smoothstep(.965, .998, texture(uDepth, at).g); } // the sky, well clear of the land
// the sky passes very slowly to and fro
vec2 sky(vec2 at, float amount) { return at + open(at) * vec2(sin(uTime * .0062) * amount, 0.); }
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
// a breeze in the plants near the eye: each leans a little on its own, all of them when a gust comes by
vec2 breeze(vec2 at, float far, float reach) {
  float near = smoothstep(reach, reach * .25, far);
  if (near <= 0.) return at;
  float gust = noise(vec2(at.x * .35 - uTime * .021, uTime * .0045)) - .5;
  float small = noise(at * vec2(2.2, 3.1) + vec2(uTime * .031, uTime * .017)) - .5;
  float beat = sin(uTime * 1.7 + at.x * 70. + at.y * 40.) * (.5 + gust);
  return at + near * vec2(gust * .0040 + small * .0032 + beat * .00045, small * .0011);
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
// soft shadows of clouds crossing the land: 0 in the open, 1 below a cloud
float shadows(vec2 p, float speed) {
  return smoothstep(.48, .72, noise(vec2(p.x - uTime * speed, p.y) * .00042) * .7
                            + noise(vec2(p.x - uTime * speed, p.y + 900.) * .0011) * .3);
}
`;

/*
 * What moves in all five deserts, for a place's `stir` and `live` (GLSL, see lib/places/plate.ts): sand carried low
 * over the ground by the wind, smoking off the crests, and the slow shadows of clouds. All of it slides for ever and
 * never repeats a step, because each part is a picture of noise read at its own steady speed.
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
  ivec2 p = ivec2(clamp(at, 0., .9999) * uPlate), x = ivec2(1, 0), y = ivec2(0, 1);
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
// air between the eye and a thing, thinner higher up
vec3 air(vec3 light, vec2 at, vec3 dir, vec3 haze, float thick) {
  float share, far = exact(at, share);
  return mix(light, haze, (1. - exp(-far * thick)) * share * exp(-max(dir.z, 0.) * 6.));
}
// where a point of the ground is, in metres, turned so that x runs along the wind (an angle from the right)
vec2 ground(vec3 dir, float far, float wind) {
  vec2 p = dir.xy * far;
  float c = cos(wind), s = sin(wind);
  return vec2(c * p.x + s * p.y, c * p.y - s * p.x);
}
// threads of sand running along the ground: long, thin, broken into gusts. 0 to 1
float threads(vec2 p, float speed) {
  float gust = smoothstep(.50, .78, noise(vec2(p.x * .0021 - uTime * speed * .0021, p.y * .0034 + uTime * .0011)));
  vec2 q = vec2(p.x * .0042 - uTime * speed * .0042, p.y * .036);
  q.y += (noise(p * .0032 - vec2(uTime * speed * .0032, 0.)) - .5) * .5;
  float a = noise(q), b = noise(q * vec2(2.3, 2.9) - vec2(uTime * speed * .0037, .3));
  return gust * smoothstep(.50, .80, a * .6 + b * .4);
}
// sand smoking off a crest into the air beyond it: looks back against the wind for an edge. 0 to 1
float smoke(vec2 at, float far, vec2 back, float speed) {
  float sum = 0.;
  for (int i = 1; i <= 7; i++) {
    float k = float(i) / 7.;
    vec2 from = at + back * k * k;
    float near = exp(texture(uDepth, from).r * log(FAR / NEAR)) * NEAR;
    float edge = smoothstep(1.25, 1.8, far / near);
    float puff = noise(vec2(from.x * 1.9 + from.y * .7, k * .21 - uTime * speed));
    sum += edge * smoothstep(.45, .85, puff) * (1. - k) * exp(-near / 900.);
  }
  return sum / 3.;
}
// soft shadows of clouds crossing the land: 0 in the open, 1 below a cloud
float shadows(vec2 p, float speed) {
  return smoothstep(.48, .72, noise(vec2(p.x - uTime * speed, p.y) * .00042) * .7
                            + noise(vec2(p.x - uTime * speed, p.y + 900.) * .0011) * .3);
}
`;

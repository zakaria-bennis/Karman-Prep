/* What the lakes share (lake, fjord, crater-lake, meadow-tarn, glacier-lagoon, island-lake): how still water moves in a
 * picture of it. Pieces of GLSL for a place's `stir` and `live` (lib/places/plate.ts). */

/** The water of a lake as it moves: waves of ten lengths, each running at the speed its length gives it, all before one
 *  breeze from the left. Where a wave tilts the mirror, another part of what it mirrors shows; that is all one sees of it.
 *  Close by they are single ripples; far off, where the eye loses them, only the gusts that roughen the water in patches.
 *  `span`: the longest wave in metres (2 on a pond, 30 seen from a mountain); `steep`: how much they tilt, .01 for a near
 *  mirror and .05 in a breeze.
 *  `ripple(at, span, steep)`: how far to look aside at a point of the water. `alive(light, at, span, steep)`: its light:
 *  brighter where a wave faces the sky, dull in the gusts, with glints where it mirrors something bright, and
 *  the short crests of `rippled` over it (not where a place says `#define STILL` before WATER and lays on its own).
 *  `rippled(p, far)`: -1 to 1, the ripples of a light wind as one sees them on the open water at the place `p` (metres to the
 *  right and ahead): to lighten a crest with the sky and darken a trough.
 *  `broken(at, steep)`: for a picture whose water was drawn as a perfect mirror, in place of `ripple`: how far those crests throw the
 *  mirror up and down; `steep`: .02 in a breath of wind, .06 in a breeze.
 *  `along(x, speed)`: a slow swell from side to side. `lifted(light, much)`: opens the shadows, so words on glass over them
 *  stay easy to read. */
export const WATER = /* glsl */ `
// what broken() found at this point: its crest, and where the point lay before the mirror was thrown aside (below 0: not run)
float crestHere = 0.;
vec2 unbroken = vec2(-1.);
vec3 lifted(vec3 light, float much) {
  return light + vec3(.94, 1., 1.06) * much * exp(-dot(light, vec3(.3, .55, .15)) * 11.);
}
// how far off the water is at a point of it: exact, where the picture's own distances go in steps
float reach(vec2 at) {
  vec3 d = look(at);
  return uEye * length(d) / max(-d.z, .0004);
}
float along(float x, float speed) { return noise(vec2(x, uTime * speed)) - .5; }
// a breath of wind that wanders over the water, 0 to 1
float gusts(vec2 p, float span) {
  p /= span * 26.;
  float t = uTime * 1.6 / (span * 26.);
  float wide = noise(vec2(p.x * .5 - t * .5, p.y)), small = noise(vec2(p.x * 1.4 - t * 1.4, p.y * 3.1 + 2.7 + t * .3));
  return smoothstep(.38, .66, wide * .62 + small * .38);
}
// the slope of the water: to the right, and away from the eye; and the gust there
vec3 tilt(vec2 at, float span, float steep) {
  vec3 d = look(at);
  float down = max(-d.z, .0006);
  vec2 p = d.xy / down * uEye;
  float r = length(p), dot_ = 2. * uHalf / uSize.x * r * sqrt(1. + r * r / (uEye * uEye));
  float gust = gusts(p, span);
  // no wave is a ruled line: they bend, and come in groups
  vec2 bend = vec2(noise(p / (span * 9.)), noise(p.yx / (span * 9.) + .37)) - .5;
  vec2 slope = vec2(0.);
  float size = span;
  for (int i = 0; i < 10; i++) {
    float n = float(i), k = 6.2832 / size;
    float way = .35 + 1.05 * sin(n * 2.4 + .8);
    vec2 to = vec2(cos(way), sin(way));
    float across = 2. * uHalf / uSize.x * r;
    // a wave of a few points on the screen would only break the picture into grains
    float seen = smoothstep(7., 22., size / mix(across, dot_, abs(to.y)));
    // each at the speed of its own length, so long ones overtake short ones; their groups come on at half that speed
    float place = k * dot(p, to) + 6. * dot(bend, vec2(sin(n * 1.7), cos(n * 2.9))) + n * 2.1, run = sqrt(9.81 * k) * uTime;
    float phase = place - mod(run, 6.2832);
    float group = .45 + .55 * sin(place * .137 - mod(run * .0685, 6.2832) + n * 1.3);
    slope += to * cos(phase) * group * seen * (1. - .055 * n);
    size *= .68;
  }
  return vec3(slope * steep * .55 * (.35 + 1.1 * gust), gust);
}
vec2 ripple(vec2 at, float span, float steep) {
  float water = mask(at);
  if (water < .01) return vec2(0.);
  vec2 slope = tilt(at, span, steep).xy;
  // a mirror turned by an angle shows what lies twice that angle off, up and down; to the side hardly anything, the less the
  // flatter one looks along the water: so what it shows is drawn out downwards and never sideways
  vec3 d = look(at);
  vec2 by = vec2(slope.x * max(-d.z, 0.) / length(d), slope.y) * 2. / (2. * uHalf) * vec2(1., uPlate.x / uPlate.y);
  by = clamp(by, -.03, .03);
  // never reach onto a stone or the far shore
  return by * water * mask(at + by) * mask(at + by * 2.);
}
// the ripples themselves, about -1 to 1: fifteen trains of short waves before one wind (from the left, a little from behind),
// each as fast as its length lets it run, bent and in groups, so that no crest is long; at every distance only those show
// that the eye can still tell apart, thin bright crests over broad troughs
float rippled(vec2 p, float far) {
  float dots = uSize.x / (2. * uHalf) * uEye / (far * far), distant = smoothstep(3.1, .7, dots), sum = 0., all = .0001; // points on the screen to a metre ahead
  vec2 bend = vec2(noise(p / 23.), noise(p / 23. + .37)) - .5, fine = vec2(noise(p / 7.3 + .2), noise(p / 7.3 + .61)) - .5;
  // here a breath roughens it, there it lies almost smooth
  float breath = smoothstep(.34, .66, noise(p / vec2(47., 19.) + .11) * .6 + noise(p / vec2(13., 6.) + .47) * .4);
  // only the trains whose length can be seen there: the twelve from the first that is
  float first = max(0., ceil(log(.65 / (dots * .13)) / log(1.32)));
  if (distant < 1.) for (int i = 0; i < 12; i++) {
    float n = first + float(i), size = .13 * pow(1.32, n);
    if (n > 14. || size * dots > 19.) break;
    float way = .95 + .44 * sin(n * 2.4 + .7), k = 6.2832 / size;
    vec2 to = vec2(cos(way), sin(way));
    float points = size * dots / max(abs(to.y), .25), seen = smoothstep(2.6, 5., points) * smoothstep(19., 9., points);
    if (seen > 0.) {
      float place = k * dot(p, to) + 11. * dot(bend, vec2(sin(n * 1.7), cos(n * 2.9))) + 13. * dot(fine, vec2(cos(n * 2.3), sin(n * 1.3)));
      float run = sqrt(9.81 * k) * uTime;
      float wave = sin(place - mod(run, 6.2832) + n * 2.1);
      float group = smoothstep(-.35, 1., sin(place * .113 + dot(p, vec2(-to.y, to.x)) * k * .16 - mod(run * .0565, 6.2832) + n * 1.3 + 9. * fine.x));
      sum += seen * group * (pow(.5 + .5 * wave, 2.6) - .31) * 2.2;
      all += seen;
    }
  }
  if (distant <= 0.) return clamp(sum / sqrt(all) * mix(.45, 1.25, breath), -1., 1.);
  // farther off they are only a shimmer of short dashes
  vec2 q = p / vec2(far * .055, far * far * .0048 / uEye) - vec2(uTime * .05, 0.);
  float shimmer = (noise(q * .21) - .5) * 2.4 + (noise(q * .53 + .3) - .5) * 1.6;
  return clamp(mix(sum / sqrt(all) * mix(.45, 1.25, breath), shimmer, distant), -1., 1.);
}
// how far to look aside where a perfect mirror is broken by those ripples: up and down only, a crest tilts it by "steep"
vec2 broken(vec2 at, float steep) {
  float water = mask(at);
  if (water < .01) return vec2(0.);
  vec3 d = look(at);
  float far = uEye * length(d) / max(-d.z, .0004), crest = rippled(d.xy / length(d) * far, far);
  crestHere = crest;
  unbroken = at;
  vec2 by = vec2(0., clamp(crest * steep / uHalf * uPlate.x / uPlate.y, -.05, .05));
  // nor may it look over a stone into the stone's own image on this side of it
  return by * water * mask(at + by) * mask(at + by * 2.) * mask(at + by * .3) * mask(at + by * .6);
}
vec3 alive(vec3 light, vec2 at, float span, float steep) {
  float water = mask(at);
  if (water < .01) return light;
  vec3 s = tilt(at, span, steep);
  float face = clamp(s.y / steep, -1.5, 1.5);
  float bright = dot(light, vec3(.3, .55, .15));
  float glint = smoothstep(.75, 1.5, abs(face) + .4 * s.z) * smoothstep(.25, 1.1, bright);
  light *= 1. + water * (.13 * face + .15 * (s.z - .4) + .55 * glint);
#ifndef STILL
  // and over it the short crests of the breeze: each shows the sky above, a trough the dark of the water;
  // fainter after sunset, whose own light brings out every wave
  vec3 d = look(at);
  float far = uEye / max(-d.z / length(d), .0004),
    crest = (unbroken.x < 0. ? rippled(d.xy / length(d) * far, far) : crestHere) * (.25 + s.z) * mix(.30, 1., uLight);
  light *= 1. + water * steep * (max(crest, 0.) * vec3(8.5, 9., 9.5) + min(crest, 0.) * 6.5);
#endif
  return light;
}
`;

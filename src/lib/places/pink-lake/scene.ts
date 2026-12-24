/* Rose water behind a shore of white salt, by day and in a rose and violet dusk (scripts/dev/pink-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // among the salt the brine is a hand deep and hardly stirs; crust and stones never do
  return at + ripple(at, 3.6, .004) * smoothstep(13., 24., far);
}
// how near the brine is to a point of the crust: salt drinks, and turns dark and rosy long before the water's edge
float soaked(vec2 at, float far) {
  float reaches = .10 / max(far, 4.), wide = uPlate.x / uPlate.y, sum = 0.;
  for (int i = 0; i < 14; i++) {
    float n = float(i), a = n * 2.4 + noise(at * 9.) * 6.28, r = reaches * sqrt((n + .5) / 14.);
    sum += mask(at + vec2(cos(a), sin(a) * wide * .45) * r);
  }
  return sum / 14.;
}
// the ripples themselves, about -1 to 1: fifteen trains of short waves before one wind (from the left, a little from behind),
// each as fast as its length lets it run, bent and in groups, so that no crest is long; at every distance only those show
// that the eye can still tell apart, thin bright crests over broad troughs
float rippled(vec2 p, float far) {
  float dots = uSize.x / (2. * uHalf) * uEye / (far * far), sum = 0., all = .0001, size = .13; // points on the screen to a metre ahead
  vec2 bend = vec2(noise(p / 23.), noise(p / 23. + .37)) - .5, fine = vec2(noise(p / 7.3 + .2), noise(p / 7.3 + .61)) - .5;
  // here a breath roughens it, there it lies almost smooth
  float breath = smoothstep(.34, .66, noise(p / vec2(47., 19.) + .11) * .6 + noise(p / vec2(13., 6.) + .47) * .4);
  for (int i = 0; i < 15; i++) {
    float n = float(i), way = .95 + .44 * sin(n * 2.4 + .7), k = 6.2832 / size;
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
    size *= 1.32;
  }
  // farther off they are only a shimmer of short dashes
  vec2 q = p / vec2(far * .034, far * far * .00115) - vec2(uTime * .05, 0.);
  float shimmer = (noise(q * .21) - .5) * 2.4 + (noise(q * .53 + .3) - .5) * 1.6;
  return clamp(mix(sum / sqrt(all) * mix(.45, 1.25, breath), shimmer, smoothstep(45., 95., far)), -1., 1.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float grey = dot(light, vec3(.2126, .7152, .0722));
  // no eye tells the single twigs of a far shore from the sky behind them: the two run into each other
  float level = .5 + tan(uPitch) / (2. * uHalf) * uPlate.x / uPlate.y, rim = smoothstep(.022, .010, abs(at.y - level + .006));
  if (rim > 0. && far > 400.) {
    vec3 soft_ = vec3(0.);
    for (int i = 0; i < 9; i++) {
      vec2 q = at + vec2(float(i % 3 - 1) * 2.1, float(i / 3 - 1) * 1.5) / uPlate;
      vec3 a = texture(uDay, q).rgb, b = texture(uNight, q).rgb;
      soft_ += mix(b * b * uTopNight, a * a * uTopDay, uLight) / 9.;
    }
    light = mix(light, soft_, rim * .85);
    grey = dot(light, vec3(.2126, .7152, .0722));
  }
  if (far > 50000.) return mix(vec3(grey), light, mix(.90, .80, uLight));
  // the glow is a wide low light: it still models the crust, and shows the bed through a hand's depth of brine, as the day's
  // picture has them, only soft, rosy and dim
  if (uLight < 1.) {
    vec3 seen = texture(uDay, at).rgb;
    seen *= seen * uTopDay;
    float shape = dot(seen, vec3(.2126, .7152, .0722));
    vec3 dusk = mix(vec3(shape), seen, .55) * mix(vec3(.215, .150, .215), vec3(.190, .098, .128), mask(at));
    light = mix(light, mix(light, dusk, mix(.60, .72, mask(at)) * smoothstep(34., 15., far)), 1. - uLight);
    grey = dot(light, vec3(.2126, .7152, .0722));
  }
  // a pink lake is pale to the eye, palest where one sees the sand through it
  float near = smoothstep(60., 9., far) * mask(at);
  light = mix(vec3(grey), light, mix(.86, .84 - .16 * near, uLight)) * (1. + .10 * near * uLight);
  // from the brine to the dry crust there is no line, only a wet seam as uneven as the crust
  float dry = 1. - mask(at), wet = far < 60. ? soaked(at, far) : 0.;
  float ragged = noise(at * vec2(13., 21.)) * .5 + noise(at * vec2(47., 71.)) * .5;
  light *= mix(vec3(1.), mix(vec3(.46, .36, .42), vec3(.80, .66, .64), uLight), dry * smoothstep(.02, .62, wet + (ragged - .5) * .5 * step(.004, wet)));
  // where the brine is only a film, the salt under it is as wet as the seam beside it
  float film = mask(at) * smoothstep(45., 25., far) * smoothstep(.045, .12, grey) * .80 * (1. - uLight);
  light *= mix(vec3(1.), vec3(.50, .40, .46), film);
  light *= mix(mix(.80, 1., mask(at)), 1., uLight); // after sunset the ground is darker than the sky
  vec3 calm = light;
  light = alive(light, at, 3.6, .020);
  light += (light - calm) * (1. - uLight) * .8; // in the last light one sees the waves by their gleam
  // the wind draws the open water into long level streaks: where it is rough the rose of the lake shows, where it lies smooth
  // the sky; they lie closer together the farther off, and go with the wind
  vec2 p = dir.xy * mix(far, reach(at), step(.5, mask(at))) - vec2(3. * uTime, 0.);
  float lane = noise(p / vec2(620., 74.)) * .56 + noise(p / vec2(210., 23.) + .37) * .29 + noise(p / vec2(90., 8.5) + .71) * .15;
  float crest = rippled(p, max(far, 6.));
  lane += crest * .055;
  // close by the lanes are short and faint
  float close = noise(p / vec2(66., 7.5) + .13) * .6 + noise(p / vec2(19., 2.6) + .52) * .4 + crest * .10;
  float open = mask(at) * smoothstep(30., 90., far), middle = mask(at) * smoothstep(12., 22., far) * (1. - open);
  light *= 1. + middle * mix(.12, .20, uLight) * (close - .5);
  vec3 sky = mix(vec3(.20, .11, .15), vec3(.40, .52, .66), uLight);
  light = mix(light, sky, middle * mix(.05, .08, uLight) * smoothstep(.40, .74, close));
  light = mix(light, sky, open * mix(.08, .15, uLight) * smoothstep(.46, .70, lane)) * (1. + open * .10 * (lane - .5) * 2.);
  // a crest shows the sky, a trough the rose of the brine
  float stirred = mask(at) * mix(.35, 1., smoothstep(7., 15., far)) * mix(1., .55, smoothstep(60., 300., far));
  light = mix(light, sky, stirred * mix(.30, .25, uLight) * max(crest, 0.));
  light *= 1. + stirred * mix(.22, .20, uLight) * min(crest, 0.);
  // the far shore darkens the water under it, in broken level streaks
  light *= 1. - mask(at) * mix(.72, .30, uLight) * smoothstep(260., 620., far) * (.72 + .28 * crest);
  // so far off the bushes are one soft line, and before the glow a dark one
  // with air before it; the sand under them lies in their shade
  float line = (1. - mask(at)) * smoothstep(400., 560., far);
  light = mix(light, mix(vec3(.040, .019, .026), vec3(.068, .080, .062), uLight), line * mix(.80, .50, uLight) * smoothstep(mix(.16, .34, uLight), mix(.04, .10, uLight), grey));
  return airlight(light, dir, far, 60000., mix(vec3(.010, .013, .019), vec3(.36, .42, .50), uLight));
}
`;

export const load = loadPlate("pink-lake", { shader, drift: [0.08, 0.07, 0.03] });

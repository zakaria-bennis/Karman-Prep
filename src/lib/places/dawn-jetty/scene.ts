/* A rowing boat at an old jetty on a Finnish lake, in floating mist (scripts/dev/dawn-jetty-scene.py).
 * Wind: hardly any, 0.4 metres a second, to where the clouds go: the mist slides, the water breathes, the boat swings on its rope.
 * The water was drawn as a perfect mirror. What it shows of the sky, its clouds and the mist over it is worked out here, so
 * that everything above the water moves in it too. */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
#define STILL
${WATER}
// the picture's mask: 0 no water, about a half where it mirrors something near, 1 where it mirrors what is far off
float wet(vec2 at) { return smoothstep(.12, .45, mask(at)); }
float open(vec2 at) { return smoothstep(.72, .96, mask(at)); }

// The boat hangs on its rope by the bow: the stern swings out and back, and she lifts a finger's breadth. Her mirror picture goes
// with her sideways and against her up and down. All of it ends softly in the open water round her
vec2 riding(vec2 at) {
  float from = clamp((at.x - .357) / .225, 0., 1.2);
  float here = smoothstep(.354, .375, at.x) * smoothstep(.70, .625, at.x) * smoothstep(.595, .640, at.y) * smoothstep(.985, .915, at.y);
  if (here <= 0.) return vec2(0.);
  float swing = sin(uTime * .37) * .6 + sin(uTime * .23 + 1.3) * .5;
  float lift = sin(uTime * 1.25) * .55 + sin(uTime * .83 + .7) * .45;
  float line = mix(.713, .806, from); // where she meets the water
  float side = clamp((line - at.y) / .012, -1., 1.);
  return vec2(.0034 * swing, side * .0012 * lift + .0010 * swing) * from * here;
}
// where the air just touches the water: long patches with frayed edges that wander off with the wind
float touched(vec2 p) {
  p.x -= DOWNWIND * uTime * .5;
  float n = noise(p * vec2(.0085, .0060)) * .62 + noise(p * vec2(.029, .017) + .3) * .38;
  return smoothstep(.44, .66, n);
}
vec2 stir(vec2 at, float far) {
  vec2 to = at + riding(at);
  float w = wet(to);
  if (w <= 0.) return to;
  vec3 d = look(to);
  float down = max(-d.z, .0006);
  vec2 p = d.xy / down * uEye;
  float r = length(p), much = .30 + 1.1 * touched(p);
  vec2 slope = tilt(to, 1.5, .0085).xy;
  vec2 by = vec2(slope.x * down / length(d), slope.y) / uHalf * vec2(1., uPlate.x / uPlate.y);
  // farther off, where one looks along it, the mirror breaks into fine level rows of uneven length
  float rows = noise(vec2(p.x / r * 17. + uTime * .012, log(r) * 5.3 - uTime * .021)) - .5 + .6 * (noise(vec2(p.x / r * 41. - uTime * .02, log(r) * 13. + uTime * .03)) - .5);
  by.y += rows * .0075 * smoothstep(9., 45., r) * smoothstep(900., 200., r);
  by = clamp(by * much, -.02, .02);
  return to + by * w * wet(to + by) * wet(to + by * 2.);
}
// the sky low down over that side of the lake, without its clouds: what lights the mist there
vec3 glowing(vec2 to) {
  vec2 up = clamp(onPicture(vec3(to, .135)), .002, .998);
  vec3 a = texture(uSkyDay, up).rgb, b = texture(uNight, up).rgb;
  return mix(b * b * uTopNight, a * a * uTopDay, uLight);
}
// Mist on the lake, hung in nine curtains one behind the other. "rise": how steeply one looks up (or down: then it goes on, mirrored,
// from the water); "reach": how far one sees; "give": how much of the light the water gives back, from "wetAt" on. Returns what comes through
float curtains(vec2 to, float rise, float reach, float wetAt, float give) {
  float left = 1., r = 27.;
  for (int i = 0; i < 9; i++) {
    float n = float(i), h = abs(uEye + rise * r), wide = 9. + r * .16;
    float x = to.x * r - DOWNWIND * uTime * .40;
    float clump = noise(vec2(x / wide * .16 + n * .37, n * .213 + uTime * .0011));
    // each wisp stands up a little, leans, and curls as it goes
    float wisp = noise(vec2(x / wide * .55 + n * .71 + h * .03, h / (2.2 + r * .012) * .11 - uTime * .0060 + n * .43));
    float fine = noise(vec2(x / wide * 1.9 - h * .05 + n * .19, h / (2.2 + r * .012) * .33 - uTime * .0110));
    float body = smoothstep(.30, .82, clump * .62 + wisp * .30 + fine * .14);
    float top = (.55 + 2.6 * clump * clump + r * .0052) * (.7 + .8 * wisp);
    float thick = body * exp(-h * h / (top * top) * .55) * mix(.05, .40, smoothstep(20., 300., r)) * smoothstep(r * .86, r * 1.10, reach);
    left *= 1. - thick * (r > wetAt ? give : 1.);
    r *= 1.70;
  }
  return left;
}
float away(vec2 at) { return far(at); }
// What a point of the water mirrors of the far shores: where that stands in the picture, and how far off. The water sees a tree from
// below the eye, by twice the eye's height, so for each shore (islet, point, far wood, ridge) one looks that much lower on it
vec4 mirrored(vec2 to, float down) {
  vec2 sky = clamp(onPicture(vec3(to, down)), .001, .999);
  for (int i = 0; i < 4; i++) {
    float shore = i == 0 ? 248. : i == 1 ? 500. : i == 2 ? 1100. : 2600.;
    vec2 over = clamp(onPicture(vec3(to, max(down - 2. * uEye / shore, .0002))), .001, .999);
    float there = away(over);
    if (there > shore * .70 && there < shore * 1.38) return vec4(over, there, 0.);
  }
  return vec4(sky, away(sky) > 3500. ? 1e5 : away(sky), 0.);
}
// how much of the light of a point so far off is lost in the damp air, thick low down over the lake
float lostIn(float reach, float rise) {
  float path = 55. / max(rise, .002) * (1. - exp(-min(reach, 6000.) * rise / 55.));
  return 1. - exp(-path / mix(1500., 950., uLight));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 d = look(at);
  d /= length(d.xy);
  float w = wet(at), o = open(at), lies = 1e5, give = 1.;
  float depth = far;
  if (w > 0.) {
    float down = max(-d.z, .0004);
    lies = uEye / down;
    give = .02 + .98 * pow(1. - down / sqrt(1. + down * down), 5.);
    vec4 seen = mirrored(d.xy, down);
    vec2 over = seen.xy;
    float n = min(min(skyAt(over), skyAt(over + vec2(.0016, .0024))), skyAt(over + vec2(-.0016, .0024)));
    // the clouds sail in the water as they do over it
    if (o * n > 0.) {
      vec3 was = texture(uDay, over).rgb, is = clouds(uCloudsDay, uSkyDay, uStripDay, was, over);
      vec3 dusk = texture(uNight, over).rgb, thin = stars(dusk, over);
      vec3 more = mix(thin * thin / max(dusk * dusk, .0004), is * is / max(was * was, .002), uLight);
      light *= mix(vec3(1.), clamp(more, .4, 2.4), o * n);
    }
    depth = mix(lies + 4., seen.z, o);
    // a breath dulls the mirror a little, and shows the light of the whole sky
    light = mix(light, glowing(d.xy) * give * .8, w * touched(d.xy * lies) * .16 * smoothstep(4., 30., lies));
  }
  // at dusk the wide blue sky behind one still lights the side of the boat that is turned this way
  light *= 1. + 1.9 * (1. - uLight) * smoothstep(60., 30., far) * (1. - o) * exp(-dot(light, vec3(.3, .55, .15)) * 40.);
  vec3 low = glowing(d.xy);
  // damp air over the lake, thick low down: the point is half lost in it, the far shore a shape, the ridge a breath of colour
  // (at the edge of a tree the mean of its neighbours: the picture is soft there, the distances are not)
  float rise = abs(d.z), lost = lostIn(depth, rise);
  if (depth > 150.) for (int i = 0; i < 4; i++) {
    vec2 by = vec2(i < 2 ? (i == 0 ? 1. : -1.) : 0., i < 2 ? 0. : (i == 2 ? 1. : -1.)) / vec2(textureSize(uDepth, 0));
    vec3 e = look(at + by);
    e /= length(e.xy);
    float there = w > 0. ? mirrored(e.xy, max(-e.z, .0004)).z : away(at + by);
    lost += lostIn(max(there, 150.), rise);
    if (i == 3) lost /= 5.;
  }
  light = mix(light, low * mix(.86, .98, uLight), lost * mix(1., give, w));
  // where lake and shore meet no eye finds a line
  float brim = exp(-rise / .0050) * smoothstep(160., 700., min(depth, lies)) * .92;
  light = mix(light, low * mix(.84, 1.02, uLight), brim);
  float left = curtains(d.xy, d.z, w > 0. ? depth : far, lies, give);
  light = mix(low * mix(.80, 1.10, uLight), light, left);
  return lifted(light, .030 * uLight); // words stand here: the deepest shade by day is opened a little
}
`;

export const load = loadPlate("dawn-jetty", { shader, drift: [0.04, 0.05, 0.015] });

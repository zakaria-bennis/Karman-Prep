/* Dragon trees on the green plateau of Firmihin, Socotra, the Dirhur canyon behind them (scripts/dev/dragon-trees-scene.py).
   Wind: light, 2 m/s, to where the clouds go. Clouds sail and by day their shadows cross the land; gusts run over the grass.
   These trees are as stiff as wood: only the tips of their leaves tremble, and trunks, stones and earth lie still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) {
  if (far > 90.) return at;
  float grass = smoothstep(.735, .78, at.y); // below every crown there is only grass, which bends far more than a dragon tree
  return mix(at, breeze(at, far, 90.), leafy(at) * mix(.42, 1.5, grass));
}
// A point on the skyline is part land, part sky, but the sailing sky stops there in hard steps. So the picture's own soft edge
// comes back, with what the clouds have changed since behind the part of it that is sky
vec3 rim(vec3 still, vec3 was, vec3 now, float part) { return max(still + part * (now - was), 0.); }
vec3 edged(vec3 light, vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0)), away = vec2(0.);
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 by = vec2(i % 3 - 1, i / 3 - 1);
    float is = skyAt(at + by * one);
    sum += is / 9.;
    away += by * is;
  }
  if (sum <= 0. || sum >= 1.) return light;
  float edge = 1. - smoothstep(.55, 1., abs(sum * 2. - 1.));
  vec2 clear = at + normalize(away + vec2(0., -.01)) * one * 4.;
  if (min(skyAt(clear), min(skyAt(clear + one), skyAt(clear - one))) < .99) return light; // among leaves there is no clear sky to measure
  vec3 day = texture(uDay, clear).rgb, dusk = texture(uNight, clear).rgb;
  vec3 a = rim(texture(uDay, at).rgb, day, clouds(uCloudsDay, uSkyDay, uStripDay, day, clear), sum);
  vec3 b = rim(texture(uNight, at).rgb, dusk, clouds(uCloudsNight, uSkyNight, uStripNight, dusk, clear), sum);
  return mix(light, mix(b * b * uTopNight, a * a * uTopDay, uLight), edge);
}
// far off a hole of shade with hard corners reads as a blue thing standing there: what is much darker than the land round it is
// opened to nearly that land's light
vec3 filled(vec3 light, vec2 at) {
  vec3 sum = vec3(0.);
  float n = 0.;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = .0055 * sqrt(float(i) + 1.);
    vec2 by = at + vec2(cos(a), sin(a) * .7) * r;
    float is = step(.55, texture(uDepth, by).r) * (1. - skyAt(by));
    vec3 c = texture(uDay, by).rgb;
    sum += c * c * uTopDay * is;
    n += is;
  }
  if (n < 3.) return light;
  sum /= n;
  const vec3 grey = vec3(.3, .5, .2);
  float dark = smoothstep(.80, .40, dot(light, grey) / max(dot(sum, grey), 1e-4));
  return mix(light, sum * .80, dark * .85);
}
// The evening's light comes from the right, where the sun has just gone behind the mountain: so the sky glows there most, and the
// band of rose at the left is only its echo. What it still lights blushes, without the hard red of a sun that stands high
vec3 dusk(vec3 light, vec3 dir, float sky) {
  float right = degrees(atan(dir.x, dir.y)), up = degrees(asin(dir.z));
  float low = exp(-max(up, 0.) / 6.), off = (right - 25.) / 15.;
  vec3 above = light * (1. - .42 * smoothstep(8., -14., right) * low);
  above += vec3(.86, .330, .110) * exp(-off * off) * low;
  float level = dot(light, vec3(.3, .5, .2)), red = max(light.r - level * 1.25, 0.);
  vec3 below = light - vec3(.55, .0, .0) * red;
  return mix(below, above, sky);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = edged(light, at);
  if (uLight > 0. && far > 1400. && far < 50000.) light = mix(light, filled(light, at), uLight);
  if (far < 50000.) {
    float part, own = exact(at, part), reach = smoothFar(at);
    if (abs(reach - own) > own * .05) reach = own; // on an edge the mean lies between near and far, where no shadow falls: a pale line
    vec2 p = ground(dir, reach, .3);
    // by day the shadows of the clouds cross the plateau; after sunset nothing throws one
    light *= 1. + uLight * smoothstep(25., 140., far) * mix(.35, 1., smoothstep(12000., 5000., reach)) * (.07 - .46 * shadows(p, 8.));
    // a gust lays the grass over and its paler side shows: on what is green only, never on bare soil
    vec2 by = vec2(p.x - windward() * 2.6 * uTime, p.y);
    float gust = noise(by / vec2(46., 90.)) * .6 + noise(by / 17.) * .4;
    light *= 1. + leafy(at) * smoothstep(260., 40., far) * (smoothstep(.44, .66, gust) - .4) * mix(.16, .20, uLight);
  }
  float share, near = exact(at, share);
  if (near > 700. && share > .6) near = mix(near, smoothFar(at), smoothstep(700., 1500., near)); // the kept distances go in steps, and far off they show
  vec3 glow = mix(vec3(.150, .125, .150), vec3(.40, .49, .62), uLight);
  if (uLight < 1.) light = mix(dusk(light, normalize(dir), 1. - share), light, uLight);
  return mix(light, airlight(light, dir, near, mix(42000., 52000., uLight), glow), share);
}
`;

export const load = loadPlate("dragon-trees", { shader, drift: [0.35, 0.3, 0.12] });

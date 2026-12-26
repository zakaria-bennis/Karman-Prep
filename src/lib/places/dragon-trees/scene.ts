/* Dragon trees on the green plateau of Firmihin, Socotra, the Dirhur canyon behind them (scripts/dev/dragon-trees-scene.py).
   Wind: light, 2 m/s, to where the clouds go. Clouds sail and by day their shadows cross the land; gusts run over the grass.
   These trees are as stiff as wood: only the tips of their leaves tremble, and trunks, stones and earth lie still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) {
  if (far > 90.) return at;
  return mix(at, breeze(at, far, 90.), leafy(at) * .62);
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
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = edged(light, at);
  if (far < 50000.) {
    float reach = smoothFar(at);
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
  return mix(light, airlight(light, dir, near, mix(42000., 52000., uLight), glow), share);
}
`;

export const load = loadPlate("dragon-trees", { shader, drift: [0.35, 0.3, 0.12] });

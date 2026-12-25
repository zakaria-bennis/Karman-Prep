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
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far < 50000.) {
    float reach = smoothFar(at);
    vec2 p = ground(dir, reach, .3);
    // by day the shadows of the clouds cross the plateau; after sunset nothing throws one
    light *= 1. + uLight * smoothstep(25., 140., far) * (.07 - .46 * shadows(p, 8.));
    // a gust lays the grass over and its paler side shows: on what is green only, never on bare soil
    vec2 by = vec2(p.x - windward() * 2.6 * uTime, p.y);
    float gust = noise(by / vec2(46., 90.)) * .6 + noise(by / 17.) * .4;
    light *= 1. + leafy(at) * smoothstep(260., 40., far) * (smoothstep(.44, .66, gust) - .4) * mix(.16, .20, uLight);
  }
  float share, near = exact(at, share);
  vec3 glow = mix(vec3(.150, .125, .150), vec3(.40, .49, .62), uLight);
  return mix(light, airlight(light, dir, near, mix(42000., 52000., uLight), glow), share);
}
`;

export const load = loadPlate("dragon-trees", { shader, drift: [0.35, 0.3, 0.12] });

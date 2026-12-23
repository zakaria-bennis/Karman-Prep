/* Forest ridge behind forest ridge to the edge of sight, with mist between them: sunrise by day, the blue hour
 * by night (scripts/dev/blue-ridges-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
// the blue hour: peach only where the sun went down, then pale, then deep blue overhead
vec3 dusk(vec3 light, vec2 at) {
  float up = clamp((.37 - at.y) / .37, 0., 1.), lum = dot(light, vec3(.3, .5, .2));
  vec3 low = mix(vec3(1.02, .66, .50), vec3(.44, .58, .88), smoothstep(-.1, .75, at.x));
  vec3 tint = mix(low * .62, vec3(.15, .25, .50) * .62, smoothstep(-.05, .62, up));
  return lum * mix(tint, vec3(.045, .085, .20), smoothstep(.15, 1.1, up));
}
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0045) + wind(at, far, 130., .0020) * 1.2;
}
// the photographed sky low over the horizon: what everything fades into
vec3 behind(float x) {
  vec3 a = vec3(0.), b = vec3(1.);
  for (int i = -2; i <= 2; i++) {
    vec2 p = vec2(clamp(x + float(i) * .021, .01, .99), .335 + .006 * float(i));
    a += texture(uDay, p).rgb * .2;
    b = min(b, texture(uNight, p).rgb); // never a star
  }
  return mix(dusk(b * b * uTopNight, vec2(x, .335)), a * a * uTopDay, uLight);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = mix(mix(light, dusk(light, at), isSky(far)), light, uLight);
  // the sky's last light on the nearest trees
  vec3 cool = vec3(.95, 1.05, 1.7) * mix(1.5, 1., smoothstep(900., 5000., far));
  light *= mix(vec3(1.), cool, (1. - uLight) * (1. - isSky(far)));
  float land = 1. - smoothstep(53000., 58000., far);
  // what makes blue ridges blue: a great deal of air, each ridge paler than the one before
  vec3 edge = behind(at.x), blue = mix(vec3(.0125, .0215, .0480), vec3(.30, .43, .62), uLight);
  float air = (1. - exp(-pow(far * mix(.000074, .000066, uLight), 1.05))) * land;
  light = mix(light, mix(blue, edge, smoothstep(2500., 26000., far)), air);
  light = mix(light, edge, smoothstep(24000., 45000., far) * (1. - isSky(far)));
  // no dark thread where the last land meets the sky
  light = max(light, edge * .97 * step(45000., far) * step(.33, at.y));
  float mist = valleyMist(dir, far, 420., -690., 90., .00060, 30000.) * land;
  vec3 white = mix(mix(blue, edge, .55) * mix(1.25, 1.18, uLight), edge * 1.02, smoothstep(6000., 26000., far));
  return lifted(mix(light, white, mist * .9), .5);
}
`;

export const load = loadPlate("blue-ridges", { shader, drift: [0.6, 0.5, 0.25] });

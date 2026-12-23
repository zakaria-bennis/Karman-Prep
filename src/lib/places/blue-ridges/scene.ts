/* Forest ridge behind forest ridge to the edge of sight, with mist between them: sunrise by day, the last orange band
 * of evening by night (scripts/dev/blue-ridges-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
// evening falls further than the photograph did, and from above
vec3 dusk(vec3 light, float y) {
  return light * mix(vec3(.105, .125, .235), vec3(.50, .42, .47), smoothstep(-.02, .36, y));
}
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0045) + wind(at, far, 130., .0020) * 1.2;
}
// the photographed sky low over the horizon: what everything fades into
vec3 behind(float x) {
  vec3 a = vec3(0.), b = vec3(0.);
  for (int i = -2; i <= 2; i++) {
    vec2 p = vec2(clamp(x + float(i) * .021, .01, .99), .335 + .006 * float(i));
    a += texture(uDay, p).rgb * .2;
    b += texture(uNight, p).rgb * .2;
  }
  return mix(dusk(b * b * uTopNight, .335), a * a * uTopDay, uLight);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = mix(mix(light, dusk(light, at.y), isSky(far)), light, uLight);
  // the sky's last light on the nearest trees
  light *= mix(mix(3.4, 1., smoothstep(900., 5000., far)), 1., uLight);
  float land = 1. - smoothstep(53000., 58000., far);
  // what makes blue ridges blue: a great deal of air, each ridge paler than the one before
  vec3 edge = behind(at.x), blue = mix(vec3(.0120, .0165, .0330), vec3(.30, .43, .62), uLight);
  float air = (1. - exp(-pow(far * mix(.000074, .000066, uLight), 1.05))) * land;
  light = mix(light, mix(blue, edge, smoothstep(2500., 26000., far)), air);
  light = mix(light, edge, smoothstep(24000., 45000., far) * (1. - isSky(far)));
  // no dark thread where the last land meets the sky
  light = max(light, edge * .97 * step(45000., far) * step(.33, at.y));
  float mist = valleyMist(dir, far, 420., -690., 90., .00060, 30000.) * land;
  vec3 white = mix(mix(blue, edge, .55) * mix(1.25, 1.18, uLight), edge * 1.02, smoothstep(6000., 26000., far));
  return mix(light, white, mist * .9);
}
`;

export const load = loadPlate("blue-ridges", { shader, drift: [0.6, 0.5, 0.25] });

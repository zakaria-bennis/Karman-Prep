/* Umbrella trees in ripe grass before Kilimanjaro, late in the day (scripts/dev/savanna-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float leaves = smoothstep(38., 44., far) * smoothstep(75., 60., far) * step(at.y, .62);
  return at + sway(at, far, .055) * smoothstep(80., 12., far) + sway(at, far, .022) * leaves + skies(at, .006);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 58000.) return light;
  float near = behind(at, far); // or the edge of the grass turns to specks
  vec2 ground = spot(dir, near);
  light *= 1. + shimmer(ground, near, 60.) * .20;
  // the moon goes behind thin cloud, here and there
  light *= mix(mix(.52, 1.08, clouded(ground * .5 + at * 900., 2600., 0.)), 1., uLight);
  // warm dust in the air, thick along the ground, brighter toward the sun
  float sun = exp(-pow(dir.x / dir.y / uHalf + 1.25, 2.) / 1.0);
  float drift = .75 + .5 * two(vec2(at.x * .7, .4), vec2(-.0013, .0006));
  // evened out over neighbours: between leaves the depth jumps from pixel to pixel
  float dust = 0., air = 0.;
  for (int i = 0; i < 9; i++) {
    float z = min(far9(at, i), 60000.);
    dust += 1. - exp(-z * .000060 * drift * exp(-max((uEye + dir.z * z) * .5, 0.) / 420.));
    air += 1. - exp(-z * .000013);
  }
  dust /= 9.;
  air /= 9.;
  vec3 warm = mix(vec3(.50, .40, .34), vec3(1.25, .82, .44), sun);
  vec3 cool = mix(vec3(.034, .050, .078), vec3(.058, .076, .104), sun);
  light = mix(light, mix(vec3(.034, .052, .084), vec3(.44, .47, .58), uLight), air);
  return mix(light, mix(cool, warm, uLight), dust * .8);
}
`;

export const load = loadPlate("savanna", { shader: OPEN_LAND + shader, drift: [0.06, 0.04, 0.02] });

/* A ring of pale granite towers over a high meadow, in the middle of the day and in the last pink light
 * (scripts/dev/pale-towers-scene.py). */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + skyDrift(at, .0045) + wind(at, far, 120., .0030);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // clouds pass over by day; at dusk the glow on the walls comes and goes a little
  light *= mix(1., mix(.52, 1.04, cloudShade(dir, far, 5200.)), uLight * smoothstep(60., 500., far));
  float glow = smoothstep(.0, .05, light.r - light.b) * smoothstep(900., 2500., far) * (1. - isSky(far)) * (1. - uLight);
  light *= 1. + glow * .16 * sin(uTime * .043 + at.x * 3.);
  float air = airOver(far, mix(.000050, .000034, uLight), 9500.);
  light = mix(light, mix(vec3(.060, .056, .090), vec3(.42, .53, .68), uLight), air);
  // a thin veil gathers on the valley floor in the evening
  float mist = valleyMist(dir, far, 260., -34., 9., .0016, 2600.) * (1. - uLight) * (1. - smoothstep(10000., 15000., far));
  return mix(light, vec3(.082, .078, .118), mist * .7);
}
`;

export const load = loadPlate("pale-towers", { shader, drift: [0.12, 0.12, 0.05] });

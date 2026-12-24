/* The jade islands (scripts/dev/jade-islands-scene.py): a sheltered bay. The wind is light, 2 m/s, and goes to the left,
 * a little toward us, as the clouds do. Small waves run over the bay and mirror the islands (MIRROR), patches of wind
 * cross it, warm haze lies between the islands and cloud shadows pass over their backs. */
import { MIRROR, SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  "#define WIND vec2(-1.9, -.7)\n" +
  SHADE +
  MIRROR +
  /* glsl */ `
float wet(vec2 at) { return smoothstep(.42, .58, mask(at)); }
vec2 stir(vec2 at, float far) {
  float leaf = smoothstep(.08, .36, mask(at)) * (1. - step(.42, mask(at)));
  float gust = noise(vec2(uTime * .021 + at.x * .4, uTime * .006 + at.y * .3)) - .42;
  float own = noise(at * 5.) * 40.;
  return at + leaf * 90. / (90. + far) * vec2(gust * -.0065 + sin(uTime * 2.1 + own) * .0007, sin(uTime * 3.4 + own * 1.7) * .0004);
}
vec3 air(vec3 light, vec3 dir, float far) {
  // warm, wet air: every island farther off is paler and bluer
  vec3 glow = mix(vec3(.165, .140, .150), vec3(.60, .72, .80), uLight);
  float thick = (.90 + .35 * (noise(vec2(dir.x * 1.3 + uTime * .0022, far / 9000.)) - .5)) * (1. - exp(-far / 5200.));
  return mix(light, glow, clamp(thick, 0., .92));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  float w = wet(at);
  vec3 land = lifted(light, .5);
  float cloud = noise(dir.xy * far / 2600. + vec2(uTime * .0042, uTime * .0011));
  float shade = 1. - uLight * .30 * smoothstep(.50, .70, cloud) * smoothstep(60., 300., far);
  land *= shade;
  if (w > 0. && dir.z < 0.) {
    vec2 p = dir.xy * uEye / max(-dir.z, .0012);
    float milk = .8 + .5 * noise(p / 260. + .3) - .1 * noise(p / 71.);
    vec3 deep = mix(vec3(.0040, .0165, .0150), vec3(.022, .106, .086), uLight) * milk * mix(.75, 1., shade);
    land = mix(land, mirror(dir, deep), w);
  }
  else if (dir.z < 0. && far < 2500.) {
    // the tide's mark: rock dark and wet a man high, above it a pale ragged line of old shells; small waves lap at it
    float high = uEye + dir.z * far, along = dir.x * far;
    float rag = noise(vec2(along / 23., .3)) + .5 * noise(vec2(along / 5., .7)) - .75;
    float wetTo = 1.7 + rag * 1.1, lap = .28 + .16 * sin(uTime * 1.7 + along * .31) + .14 * sin(uTime * 1.1 - along * .17);
    float shells = smoothstep(wetTo, wetTo + .4, high) * smoothstep(wetTo + 2., wetTo + .7, high) * noise(vec2(along / 9., high / 4.));
    land *= 1. - .62 * smoothstep(wetTo + .5, wetTo - .3, high);
    land *= 1. - .5 * smoothstep(lap + .15, lap - .1, high);
    land *= 1. + .9 * shells;
  }
  return air(land, dir, far);
}
`;

export const load = loadPlate("jade-islands", { shader, drift: [0.6, 0.6, 0.25] });

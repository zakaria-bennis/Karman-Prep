/* The jade islands (scripts/dev/jade-islands-scene.py): a sheltered bay. Cat's-paws of wind cross the water, soft
 * gleams run in them, warm haze lies between the islands and cloud shadows pass over their backs. The wind is light, 2 m/s,
 * from the left. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
float rest() { return smoothstep(0., 6., uTime); }
vec2 bay(vec3 dir) { return dir.xy * uEye / max(-dir.z, .0012); }
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w > 0.) {
    vec2 p = bay(look(at));
    float a = noise(p / vec2(61., 23.) + vec2(uTime * .006, uTime * .010));
    float b = noise(p / vec2(43., 17.) + vec2(.3 - uTime * .008, uTime * .007));
    vec2 s = vec2((a - b) * .0010, (a + b - 1.) * .0014) * w * rest() / (1. + far * .004);
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  return at + leaf / (1. + far * .010) * vec2(gust * .0080 + sin(uTime * 1.1 + at.x * 50.) * .0004, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  light = lifted(light, .5);
  float w = wet(at);
  if (w > 0.) {
    vec2 p = bay(dir);
    float t = length(p);
    // where the wind touches the bay it goes darker and livelier; between, it lies like glass
    float paw = noise(p / vec2(420., 940.) + vec2(uTime * .0040, .2)) * noise(p / vec2(260., 610.) + vec2(.5, uTime * .0052)) * 4.;
    float small = noise(p / vec2(37., 71.) + vec2(uTime * .012, .1)) - noise(p / vec2(29., 53.) + vec2(.4, -uTime * .014));
    float near = exp(-t / 420.);
    light *= 1. + w * rest() * ((paw - 1.) * .20 + small * near * mix(.20, .55, smoothstep(.7, 1.6, paw)));
  } else {
    float cloud = noise(dir.xy * far / 2600. + vec2(uTime * .0042, uTime * .0011));
    light *= 1. - uLight * .30 * smoothstep(.50, .70, cloud) * smoothstep(60., 300., far);
  }
  // warm, wet air: every island farther off is paler and bluer
  vec3 air = mix(vec3(.165, .140, .150), vec3(.60, .72, .80), uLight);
  float thick = (.90 + .35 * (noise(vec2(dir.x * 1.3 + uTime * .0016, far / 9000.)) - .5)) * (1. - exp(-far / 5200.));
  return mix(light, air, clamp(thick, 0., .92));
}
`;

export const load = loadPlate("jade-islands", { shader, drift: [0.6, 0.6, 0.25] });

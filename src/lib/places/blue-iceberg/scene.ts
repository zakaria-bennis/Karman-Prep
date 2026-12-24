/* An old iceberg with an arch worn through it, on a calm evening sea (scripts/dev/blue-iceberg-scene.py).
 * The mask is where the water is open. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  vec2 to = at;
  vec3 dir = look(at);
  float sea = smoothstep(-.003, -.02, dir.z / dir.y);
  float d = min(far, uEye / max(-dir.z / dir.y, 1e-4));
  // one long, low swell from far away: the drift ice rides it, rising and sinking; the great berg does not stir
  float lift = sin(d * .115 + uTime * .55 + dir.x / dir.y * 2.) + .5 * sin(d * .061 + uTime * .37 - dir.x / dir.y * 3.);
  to.y += sea * lift * .034 / max(d, 11.) * smoothstep(120., 60., d) * smoothstep(1., .94, at.y);
  float water = mask(at);
  if (water > .01) {
    vec2 p = vec2((at.x - .5) * 2.7, log(d) * 1.2);
    float a = noise(p * vec2(1.2, 2.2) + vec2(uTime * .0046, uTime * .0190)) - .5;
    float b = noise(p * vec2(2.9, 6.1) - vec2(uTime * .0080, -uTime * .0310)) - .5;
    float c = noise(p * vec2(6.5, 14.) + vec2(uTime * .0120, uTime * .0480)) - .5;
    float size = .0068 * smoothstep(600., 12., d) + .0011;
    vec2 by = vec2((b + c) * .22, a + b * .7 + c * .35) * size;
    to += by * water * mask(at + by) * mask(at + by * 2.); // never onto the ice
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // a breath of cold mist lies on the sea far out and slides along it
  float height = uEye + dir.z / dir.y * 900.;
  float roll = noise(vec2(at.x * 1.3 - uTime * .0030, uTime * .0011)) * .6 + noise(vec2(at.x * 4.1 - uTime * .0062, .4)) * .4;
  float mist = smoothstep(300., 1500., far) * smoothstep(.30, .72, roll) * exp(-pow((height - 2.) / 13., 2.));
  // and light runs over the water in long, slow lanes, where a breeze only just touches it
  float water = mask(at);
  float d = uEye / max(-dir.z / dir.y, 1e-4);
  float lane = noise(vec2(dir.x / dir.y * min(d, 2000.) / 260. - uTime * .0040, log(max(d, 1.)) * 1.7 + uTime * .0060));
  light *= 1. + water * (lane - .5) * .42;
  return mix(light, mix(vec3(.036, .050, .070), vec3(.72, .62, .64), uLight), mist * .42);
}
`;

export const load = loadPlate("blue-iceberg", { shader, drift: [0.5, 0.35, 0.12] });

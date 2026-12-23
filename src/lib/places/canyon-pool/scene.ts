/* A still pool at the foot of a hanging wall (scripts/dev/canyon-pool-scene.py): slow rings of ripples cross it, the
 * ferns nod, and the light the water throws up wanders over the rock. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
// the ripples rise from nothing, so that the first moment is the still picture itself
float rest() { return smoothstep(0., 6., uTime); }
vec2 ripples(vec2 at) {
  vec3 dir = look(at);
  float t = uEye / max(-dir.z, .012);
  vec2 p = dir.xy * t, s = vec2(0.);
  float bent = noise(p / 31.) * 20. + noise(p / 9. + .4) * 6.;
  for (int i = 0; i < 6; i++) {
    float n = float(i), size = 1.7 * pow(.74, n), turn = n * 2.1 + .4;
    vec2 k = vec2(sin(turn), cos(turn)) * 6.2832 / size;
    float fast = fract(uTime * .34 / sqrt(size)) * 6.2832;
    s += normalize(k) * cos(dot(k, p) + fast + bent * (1. + n * .3)) * exp(-t * .012 / size);
  }
  return s / 2.4;
}
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w > 0.) {
    vec2 s = ripples(at) * w * vec2(.0013, .0016) / (1. + far * .05) * rest();
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at));
  float gust = noise(vec2(uTime * .010, uTime * .004) + at * .25) - .5;
  return at + leaf / (1. + far * .035) * vec2(
    gust * .0080 + sin(uTime * 1.1 + at.x * 50. + at.y * 31.) * .0005,
    sin(uTime * .8 + at.x * 63.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // late in the evening the sky is deeper than its photograph (told by its blue, not its distance, so that the twigs
  // against it stay clean), and the hollow still holds a little of its light
  float dusk = (1. - uLight) * smoothstep(.04, .30, light.b - light.r) * smoothstep(.48, .36, at.y);
  light *= mix(vec3(1.), vec3(.46, .38, .36), dusk);
  if (far > 5000.) return light;
  light = dappled(lifted(light, 2.), 1.2);
  light *= 1. + (1. - uLight) * .9 * exp(-dot(light, vec3(.3, .55, .15)) / .05);
  light += (1. - uLight) * vec3(.0022, .0036, .0062) * smoothstep(300., 60., far);
  float w = wet(at);
  if (w > 0.) light *= 1. + w * ripples(at).y * .055 * rest() / (1. + far * .012);
  else {
    // light thrown up by the water: a slow net on the rock just over it
    vec3 p = vec3(0., 0., uEye) + dir * far;
    vec2 q = vec2(atan(p.x, p.y - 18.) * 15., p.z);
    float a = noise(q / 34. + vec2(uTime * .0060, uTime * .0021)), b = noise(q / 34. + vec2(.37 - uTime * .0052, uTime * .0030));
    float net = pow(max(0., 1. - abs(a - b) * 13.), 3.);
    light *= 1. + net * exp(-max(p.z, 0.) / 3.4) * smoothstep(9., 16., far) * mix(.22, .50, uLight) * rest();
  }
  float air = min(far, 200.) * mix(.0016, .0009, uLight) * smoothstep(8., 40., far);
  return mix(mix(vec3(.060, .085, .135), vec3(.62, .70, .72), uLight), light, exp(-air));
}
`;

export const load = loadPlate("canyon-pool", { shader, drift: [0.12, 0.12, 0.05] });

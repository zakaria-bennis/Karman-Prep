/* The cenote (scripts/dev/cenote-scene.py): shafts of sun, or of moon, stand in the still air under the opening, along
 * the very line the light falls; now and then a drop leaves a root and its ring goes out over the water. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
// toward the sun, and the opening it comes through: cenote-scene.py has them too
const vec3 SUN = vec3(-.2728, .1451, .9511);
const vec3 ROOF = vec3(0., 14.8, 18.5);
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
float rest() { return smoothstep(0., 6., uTime); }
// rings from drops: each place in turn, its own time apart
vec2 rings(vec2 p) {
  vec2 s = vec2(0.);
  for (int i = 0; i < 5; i++) {
    float n = float(i), every = 9. + 2.3 * n, t = uTime + 4.1 * n, turn = floor(t / every), age = t - turn * every;
    vec2 c = vec2(-7. + 14. * fract(sin(turn * 12.9 + n * 78.2) * 437.5), 7. + 13. * fract(sin(turn * 39.3 + n * 11.1) * 217.3));
    vec2 d = p - c;
    float r = length(d), front = age * .75;
    s += d / max(r, .05) * sin((r - front) * 11.) * exp(-abs(r - front) * 2.6) * exp(-age * .55) * smoothstep(0., .25, age);
  }
  return s;
}
vec2 ripples(vec2 at) {
  vec3 dir = look(at);
  vec2 p = dir.xy * uEye / max(-dir.z, .03);
  float a = noise(p / 6. + vec2(uTime * .021, uTime * .013)) - noise(p / 6. + vec2(.37 - uTime * .017, uTime * .024));
  return rings(p) + vec2(a, a * .6) * .5;
}
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w > 0.) {
    vec2 s = ripples(at) * w * vec2(.0010, .0014) / (1. + far * .06) * rest();
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at));
  return at + leaf * vec2(sin(uTime * .7 + at.x * 31. + at.y * 17.) * .0007 + (noise(vec2(uTime * .02) + at * .3) - .5) * .0030, 0.);
}
// how much of the shaft a ray goes through before it meets the rock
float shaft(vec3 dir, float far) {
  float sum = 0., end = min(far, 38.);
  for (int i = 0; i < 18; i++) {
    float t = (float(i) + .5) / 18. * end;
    vec3 p = vec3(0., 0., uEye) + dir * t;
    vec2 o = p.xy + SUN.xy * (ROOF.z - p.z) / SUN.z - ROOF.xy;
    float open = smoothstep(8.4, 5.4, length(o * vec2(1., .92)));
    // the leaves over the opening cut it into many
    float gaps = noise(o / 26. + vec2(.31, .77)) * .6 + noise(o / 9. + vec2(uTime * .0016, .2)) * .4;
    float dust = .75 + .5 * noise(p.xz / 40. + vec2(uTime * .0021, -uTime * .0033));
    sum += open * smoothstep(.47, .66, gaps) * dust * smoothstep(-.2, 1.5, p.z);
  }
  return sum / 18. * end;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 5000.) return light;
  light = dappled(lifted(light, .5), .3);
  float w = wet(at);
  if (w > 0.) light *= 1. + w * ripples(at).y * .06 * rest();
  return light + shaft(dir, far) * mix(vec3(.0011, .0014, .0021), vec3(.0170, .0158, .0125), uLight);
}
`;

export const load = loadPlate("cenote", { shader, drift: [0.1, 0.1, 0.04] });

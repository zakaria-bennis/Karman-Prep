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
  float b = noise(p / 1.7 + vec2(uTime * .09, -uTime * .05)) - noise(p / 1.9 + vec2(-uTime * .07, .6 + uTime * .08));
  return rings(p) + vec2(a, a * .6) * 1.1 + vec2(b, b * .7) * .7;
}
vec2 stir(vec2 at, float far) {
  float w = wet(at);
  if (w > 0.) {
    vec2 s = ripples(at) * w * vec2(.0022, .0036) / (1. + far * .06) * rest();
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, mask(at));
  return at + leaf * vec2(sin(uTime * .7 + at.x * 31. + at.y * 17.) * .0007 + (noise(vec2(uTime * .02) + at * .3) - .5) * .0030, 0.);
}
// the net of light the sun draws on the bed through small waves; two unequal patterns, so it never repeats in sight
float net(vec2 p) {
  p += .22 * vec2(noise(p / 17. + uTime * .006), noise(p / 19. + vec2(.4, -uTime * .005)));
  float a = noise(p / 6.1 + vec2(uTime * .017, uTime * .008)), b = noise(p.yx / 7.9 + vec2(-uTime * .013, uTime * .010));
  float c = noise((p + p.yx * vec2(.4, -.4)) / 5.0 + vec2(uTime * .011, -uTime * .015));
  float some = smoothstep(.30, .72, noise(p / 21. + vec2(uTime * .005, .6)));  // strong here, gone there
  return .56 + (exp(-abs(a - b) * 13.) + .7 * exp(-abs(b - c) * 15.) - .56) * mix(.15, .8, some);
}
// the same light thrown up by the moving water onto the wall: long soft threads that run upward and across, strongest over
// the sunlit side of the pool, gone a few metres up and where the wall is in the sun itself
float thrown(vec3 dir, float far) {
  vec3 p = vec3(0., 0., uEye) + dir * far;
  vec2 q = vec2(p.x - p.y * .35, p.z * .62);
  q += .5 * vec2(noise(q / 23. + uTime * .008), noise(q / 21. + vec2(.7, -uTime * .007)));
  float a = noise(q / 15. + vec2(uTime * .019, -uTime * .027)), b = noise(q.yx / 18. + vec2(-uTime * .023, uTime * .015));
  float some = smoothstep(.28, .66, noise(q / 60. + vec2(-uTime * .008, uTime * .011)));
  return (exp(-abs(a - b) * 15.) - .3) * some * smoothstep(-9., 6., p.x) * smoothstep(13., 1., p.z);
}
// how much of the shaft a ray goes through before it meets the water or the back wall
// (not the depth picture: it goes in steps, and they would show in the light)
float shaft(vec3 dir) {
  float sum = 0., end = min(uEye / max(-dir.z, .001), 25.);
  for (int i = 0; i < 18; i++) {
    float t = (float(i) + .5) / 18. * end;
    vec3 p = vec3(0., 0., uEye) + dir * t;
    vec2 o = p.xy + SUN.xy * (ROOF.z - p.z) / SUN.z - ROOF.xy;
    float open = smoothstep(4.3, 2.9, length(o));
    // the leaves over the opening cut it into many
    float gaps = noise(o / 17. + vec2(.31, .77)) * .5 + noise(o / 6. + vec2(uTime * .0013, .2)) * .5;
    float dust = .75 + .5 * noise(p.xz / 40. + vec2(uTime * .0021, -uTime * .0033));
    sum += open * smoothstep(.54, .66, gaps) * dust * smoothstep(-.2, 1.5, p.z);
  }
  return sum / 18. * end;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 5000.) return light;
  light = dappled(lifted(light, mix(.5, .12, uLight)), .3);
  float w = wet(at);
  if (w > 0.) {
    float sunny = smoothstep(mix(.05, .16, uLight), mix(.16, .42, uLight), dot(light, vec3(.3, .5, .2)));
    light *= 1. + w * ripples(at).y * .06 * rest();
    light *= 1. - w * sunny * (1. - uLight) * .3;
    light *= 1. + w * sunny * (net(dir.xy * (uEye + 1.4) / max(-dir.z, .03)) * .75 - .42) * mix(.62, 1., uLight) * smoothstep(26., 6., length(dir.xy) * uEye / max(-dir.z, .03));
  }
  else {
    float bright = dot(light, vec3(.3, .5, .2));
    light *= 1. + thrown(dir, far) * mix(.95, .6, uLight) * smoothstep(mix(.12, .7, uLight), mix(.03, .2, uLight), bright) * rest();
  }
  // the moon shows no greens: leaves under it are gray
  float green = smoothstep(.15, .6, 1. - light.b / max(light.g, 1e-4)) * (1. - w) * (1. - uLight);
  light = mix(light, dot(light, vec3(.21, .72, .07)) * vec3(.50, .66, .72), green * .85);
  return light + shaft(dir) * mix(vec3(.0016, .0023, .0034), vec3(.0085, .0086, .0074), uLight);
}
`;

export const load = loadPlate("cenote", { shader, drift: [0.06, 0.06, 0.03] });

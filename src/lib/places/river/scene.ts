/* A clear river in a gorge, built from scanned cliffs, boulders and plants (scripts/dev/river-scene.py). The water
 * runs toward the eye along the river's own bends, and the bushes stir. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
// the river's middle, as in scripts/dev/river-scene.py
float middle(float y) {
  float b = max(0., y - 32.);
  return -.6 + 1.6 * sin(y / 17. + .6) + .0062 * b * b;
}
// the mask: 1 is water, up to .4 is leaves
float wet(vec2 at) { return smoothstep(.62, .95, mask(at)); }
// they rise from nothing, so that the first moment is the still picture itself
float rest() { return smoothstep(0., 6., uTime); }
/* The slope of small waves coming down the river, across and along. */
vec2 ripples(vec2 at) {
  vec3 dir = look(at);
  float t = uEye / max(-dir.z, .012);
  vec2 p = vec2(dir.x * t - middle(dir.y * t), dir.y * t), s = vec2(0.);
  float bent = noise(p / 23.) * 26. + noise(p / 7. + .4) * 9.;
  for (int i = 0; i < 6; i++) {
    float n = float(i), size = 1.5 * pow(.72, n), turn = sin(n * 2.4) * .8;
    vec2 k = vec2(sin(turn), cos(turn)) * 6.2832 / size;
    float fast = fract(uTime * (.4 + .25 * sqrt(size)) / size) * 6.2832;
    s += normalize(k) * cos(dot(k, p) + fast + bent * (1. + n * .3)) * exp(-t * .012 / size);
  }
  return s / 2.4;
}
vec2 stir(vec2 at, float far) {
  float m = mask(at), w = wet(at);
  if (w > 0.) {
    vec2 s = ripples(at) * w * vec2(.0007, .0010) / (1. + far * .05) * rest();
    return at + s * wet(at + s);
  }
  float leaf = smoothstep(.08, .36, m);
  float gust = noise(vec2(uTime * .012, uTime * .005) + at * .2) - .5;
  float reach = leaf / (1. + far * .035);
  return at + reach * vec2(gust * .013 + sin(uTime * 1.2 + at.x * 50. + at.y * 31.) * .0005,
                           sin(uTime * .9 + at.x * 63.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = dappled(lifted(light, 1.8), 1.5);
  // the sunlit wall across the river throws its light into the shade
  light += uLight * vec3(.0230, .0165, .0110) * exp(-dot(light, vec3(.3, .55, .15)) / .07);
  // rock, leaves and water are strong enough already for the camera's full colours
  float grey = dot(light, vec3(.2126, .7152, .0722));
  light = mix(vec3(grey), light, mix(1., .74, uLight));
  float w = wet(at);
  if (w > 0.) {
    // the bed stays where it is; light travels down over it: tongues of current, and the glitter within them
    float t = uEye / max(-dir.z, .012);
    vec2 p = vec2(dir.x * t - middle(dir.y * t), dir.y * t + uTime * .55);
    float tongue = noise(p / vec2(9., 41.)) * noise(p / vec2(14.3, 67.) + vec2(.37, uTime * .0021)) * 4.;
    float glitter = noise(p / vec2(3.1, 7.3)) * noise(p / vec2(4.7, 5.2) + vec2(uTime * .013, .4)) * 4.;
    float fades = 1. / (1. + far * .010);
    light *= 1. + w * rest() * fades * (ripples(at).y * .055 + (tongue - 1.) * mix(.24, .15, uLight) + max(glitter - 1.25, 0.) * mix(.45, .32, uLight) * smoothstep(.6, 1.5, tongue));
  }
  return light; // a hundred metres of clean air: there is nothing to see in it
}
`;

export const load = loadPlate("river", { shader, drift: [0.16, 0.16, 0.07] });

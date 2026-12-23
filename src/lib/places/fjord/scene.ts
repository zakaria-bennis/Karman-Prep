/* A Norwegian fjord from high above its bend, after rain and at dusk (scripts/dev/fjord-scene.py). */
import { mist, WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  mist([
    { far: 5200, high: 1010, thick: 150, wide: 5200, much: 0.72 },
    { far: 3300, high: 760, thick: 95, wide: 3900, much: 0.6 },
    { far: 1900, high: 610, thick: 60, wide: 2700, much: 0.46 },
  ]) +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // grass and near leaves in the wind
  float close = smoothstep(26., 5., far) * smoothstep(.98, .8, at.y);
  float gust = noise(vec2(uTime * .017 - at.x * .3, uTime * .006)) - .5;
  vec2 lean = vec2(gust * .0022 + sin(uTime * 1.7 + at.x * 70.) * .0003, 0.) * close;
  return at + lean + ripple(at, far, .0022, 2600.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = step(50000., far), water = mask(at);
  vec3 haze = mix(vec3(.060, .062, .085), vec3(.60, .66, .72), uLight);
  vec3 white = mix(vec3(.105, .098, .125), vec3(.82, .85, .88), uLight);
  // wet firs: a rainy sky takes the yellow out of them
  float leaf = clamp((light.g - max(light.r, light.b)) / (light.g + .01) * 2.4, 0., 1.) * uLight * smoothstep(900., 60., far);
  light = mix(light, dot(light, vec3(.25, .6, .15)) * vec3(.62, .84, .66), leaf * .4);
  // the firs in front stand in shade: open them, more than the far walls
  float shade = exp(-dot(light, vec3(.3, .55, .15)) * 14.) * uLight * smoothstep(420., 40., far);
  light = light * (1. + .8 * shade) + vec3(.009, .012, .010) * shade;
  light = lifted(light, .028 * uLight * (1. - sky));
  light *= 1. + (breath(at, far) - .35) * .16 * water;
  // by day the air is clear to the first bend, and only what lies beyond it is veiled
  float air = mix(far * .000030, max(far - 2700., 0.) * .000085, uLight);
  light = mix(light, haze, (1. - exp(-air)) * (1. - sky));
  return mix(light, white, banks(at, dir, far) * mix(.62, .86, uLight));
}
`;

export const load = loadPlate("fjord", { shader, drift: [0.12, 0.08, 0.05] });

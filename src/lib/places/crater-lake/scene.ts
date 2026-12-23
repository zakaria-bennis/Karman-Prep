/* Crater Lake and its island from high on the rim, at noon and under the moon (scripts/dev/crater-lake-scene.py). */
import { mist, WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  mist([
    { far: 9000, high: 520, thick: 60, wide: 9000, much: 0.42 },
    { far: 4200, high: 70, thick: 34, wide: 4200, much: 0.34 },
  ]) +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float close = smoothstep(30., 7., far);
  float gust = noise(vec2(uTime * .015 - at.x * .2, uTime * .005)) - .5;
  return at + vec2(gust * .0014 + sin(uTime * 1.4 + at.y * 60.) * .00018, 0.) * close * (1. - smoothstep(.72, .84, at.y))
    + ripple(at, far, .0020, 2600.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = step(50000., far), water = mask(at);
  if (water > .5) far = reach(at);
  // shadows of small clouds, and wind, cross the lake
  vec2 ground = dir.xy / dir.y * far / 5200.;
  float cloud = smoothstep(.52, .70, noise(ground * .8 + vec2(-uTime * .0010, uTime * .0004)));
  light *= 1. - .22 * cloud * uLight * (1. - sky) * smoothstep(600., 1500., far);
  light *= 1. + (breath(at, far) - .35) * mix(.30, .14, uLight) * water;
  // the moon's road glitters
  float bright = smoothstep(.05, .35, dot(light, vec3(.33))) * water * (1. - uLight);
  float spark = noise(vec2(at.x * 9. + uTime * .013, log(reach(at)) * 7. - uTime * .031)) - .5;
  light *= 1. + bright * spark * .7;
  light = lifted(light, mix(.0045, .008, uLight) * (1. - sky));
  vec3 haze = mix(vec3(.020, .029, .046), vec3(.255, .330, .430), uLight);
  light = mix(light, haze, (1. - exp(-far * mix(.000034, .000040, uLight))) * (1. - sky));
  return mix(light, mix(vec3(.040, .054, .075), vec3(.62, .68, .76), uLight), banks(at, dir, far) * .5);
}
`;

export const load = loadPlate("crater-lake", { shader, drift: [0.12, 0.08, 0.05] });

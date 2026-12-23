/* A small lake in a flowering mountain meadow, at noon and in the last light (scripts/dev/meadow-tarn-scene.py). */
import { mist, WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  mist([{ far: 210, high: 2.5, thick: 3.2, wide: 260, much: 0.32 }]) +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the wind goes through the grass in slow waves: tips move, roots stay
  float close = smoothstep(26., 2.5, far) * (1. - mask(at)) * smoothstep(.60, .70, at.y);
  float wave = noise(vec2(at.x * .55 - uTime * .021, log(far) * .3 + uTime * .006)) - .45;
  float tremble = sin(uTime * 2.1 + at.x * 90. + at.y * 40.) * .16 + sin(uTime * 1.3 + at.x * 37.) * .2;
  vec2 lean = vec2(wave * 1.6 + tremble * smoothstep(-.1, .3, wave), abs(wave) * .35) * .0026 * close;
  float open = smoothstep(.965, .998, texture(uDepth, at).g);
  return at + lean + vec2(sin(uTime * .0058) * .006 * open * uLight, 0.) + ripple(at, far, .0030, 260.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = step(50000., far), water = mask(at);
  if (water > .5) far = reach(at);
  vec2 ground = dir.xy / dir.y * min(far, 9000.) / 2600.;
  float cloud = smoothstep(.50, .70, noise(ground + vec2(-uTime * .0016, uTime * .0005)));
  light *= 1. - .24 * cloud * uLight * (1. - sky) * smoothstep(150., 500., far);
  light *= 1. + (breath(at, far) - .35) * .14 * water;
  light = lifted(light * mix(vec3(1.), vec3(1.05, 1., .92), uLight * (1. - sky)), (.020 + .006 * water) * uLight * (1. - sky) * mix(smoothstep(12., 60., far), 1., water) + .010 * uLight * (1. - sky));
  vec3 haze = mix(vec3(.050, .052, .085), vec3(.44, .55, .70), uLight);
  light = mix(light, haze, (1. - exp(-far * mix(.000030, .000022, uLight))) * (1. - sky));
  return mix(light, mix(vec3(.060, .066, .095), vec3(.78, .82, .86), uLight), banks(at, dir, far) * mix(.55, .28, uLight));
}
`;

export const load = loadPlate("meadow-tarn", { shader, drift: [0.05, 0.035, 0.018] });

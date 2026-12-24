/* A small lake in a flowering mountain meadow, at noon and in the last light (scripts/dev/meadow-tarn-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the wind goes through the grass in slow waves: tips move, roots stay
  float close = smoothstep(26., 2.5, far) * (1. - mask(at)) * smoothstep(.60, .70, at.y);
  float wave = noise(vec2(at.x * .55 - uTime * .021, log(far) * .3 + uTime * .006)) - .45;
  float tremble = sin(uTime * 2.1 + at.x * 90. + at.y * 40.) * .16 + sin(uTime * 1.3 + at.x * 37.) * .2;
  vec2 lean = vec2(wave * 1.6 + tremble * smoothstep(-.1, .3, wave), abs(wave) * .35) * .0026 * close;
  return at + lean + ripple(at, 3., .0015);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.80, .60, uLight));
  float water = mask(at);
  if (water > .5) far = reach(at);
  light = alive(light, at, 3., .020) * mix(1.25, 1.08, uLight);
  // the lupins, no two of quite the same blue
  float lupin = smoothstep(1.15, 1.9, light.b / max(max(light.r, light.g), .001)) * step(far, 40.);
  float own = noise(at * vec2(31., 9.));
  light = mix(light, vec3(dot(light, vec3(.33))) * mix(vec3(1.02, .86, 1.28), vec3(.80, .84, 1.46), own), lupin * mix(.45, .72, own)) * (1. - .16 * lupin * uLight);
  // and the paintbrush: the camera's red is stronger than any flower
  float red = smoothstep(1.8, 3.2, light.r / max(max(light.g, light.b), .001)) * step(far, 40.);
  light = mix(light, vec3(dot(light, vec3(.33))) * vec3(1.62, .72, .52), red * .5);
  // flowers and an alpenglow are colour enough: the camera's full colours a little calmer here, the shade a little open
  light = lifted(mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.66, .74, uLight)), mix(.014, .050, uLight));
  return airlight(light, dir, far, 110000., mix(vec3(.050, .052, .085), vec3(.30, .38, .50), uLight));
}
`;

export const load = loadPlate("meadow-tarn", { shader, drift: [0.05, 0.035, 0.018] });

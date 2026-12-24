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
  float tremble = sin(uTime * 3.1 + noise(at * vec2(1.7, .3)) * 40.) * .30 + sin(uTime * 1.9 + at.x * 37.) * .26;
  vec2 lean = vec2(wave * 1.6 + tremble * smoothstep(-.1, .3, wave), abs(wave) * .35) * .0046 * close;
  return at + lean + broken(at, .020);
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
  // the grass of the far meadow, finer than its picture holds: tufts and their shade, longer sideways the farther they stand
  float turf = (1. - water) * smoothstep(30., 70., far) * smoothstep(900., 400., far) * smoothstep(.02, .16, (light.g - light.b) / (light.g + .01));
  float tuft = noise(at * vec2(4.6, 9.4)) * .5 + noise(at * vec2(2.3, 5.7) + .37) * .3 + noise(at * vec2(1.1, 3.3) + .71) * .2 - .5;
  light *= 1. + 2.6 * clamp(tuft, -.22, .16) * turf;
  // flowers and an alpenglow are colour enough: the camera's full colours a little calmer here
  float grey = dot(light, vec3(.2126, .7152, .0722));
  light = mix(vec3(grey), light, mix(.66, .78, uLight));
  // the eye gets used to the shade: it grows brighter there and keeps its own depth, with no veil over it
  light *= 1. + mix(0., 1.62, uLight) * exp(-grey * 13.);
  light = lifted(light, mix(.016, .010, uLight));
  // dry grass far off is straw, not gold, and so is its likeness in the water
  float straw = smoothstep(.0, .5, (light.r - light.b) / (light.r + .02)) * max(step(40., far), water) * uLight;
  light = mix(light, dot(light, vec3(.2126, .7152, .0722)) * vec3(1.02, 1.01, .86), .38 * straw);
  return airlight(light, dir, far, 110000., mix(vec3(.050, .052, .085), vec3(.30, .38, .50), uLight));
}
`;

export const load = loadPlate("meadow-tarn", { shader, drift: [0.05, 0.035, 0.018] });

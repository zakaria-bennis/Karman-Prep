/* The Narrows of Lake George in the first week of October, at sunrise and under the moon (scripts/dev/island-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the maple beside the camera
  float close = smoothstep(40., 14., far) * (1. - mask(at)) * smoothstep(.80, .88, at.x);
  float gust = noise(vec2(uTime * .013 - at.x * .3, uTime * .005)) - .5;
  vec2 lean = vec2(gust * .0030 + sin(uTime * 1.1 + at.y * 40.) * .0003, sin(uTime * .9 + at.x * 50.) * .0004) * close;
  return at + lean + ripple(at, 6., .005);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) // the morning's clouds as well: at full strength the red ones look painted
    return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(1., .70, uLight));
  float water = mask(at);
  if (water > .5) far = reach(at);
  vec3 calm = light;
  light = alive(light, at, 6., .022);
  light += (light - calm) * (1. - uLight) * 1.6; // by night one sees the waves by their gleam alone
  light = lifted(light * mix(1., 1.10, uLight), .011 * uLight);
  // October and a sunrise are colour enough: the camera's full colours a little calmer here
  light = mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(.42, .80, uLight));
  return airlight(light, dir, far, 190000., mix(vec3(.010, .013, .019), vec3(.30, .38, .50), uLight));
}
`;

const EVENING = eveningOf({
  band: [0.2, 0.13, 0.05],
  above: [0.024, 0.036, 0.046],
  at: 0,
  thick: 0.065,
  high: 0.4,
  side: 0.1,
  land: [0.42, 0.4, 0.4],
  own: 0.55,
  snow: [0, 0, 0],
  water: 0.92,
});

export const load = loadPlate("island-lake", {
  shader: shader + EVENING,
  drift: [0.12, 0.08, 0.04],
});

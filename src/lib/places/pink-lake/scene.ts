/* Rose water behind a shore of white salt, by day and in a rose and violet dusk (scripts/dev/pink-lake-scene.py). */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + ripple(at, 3.6, .004);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float grey = dot(light, vec3(.2126, .7152, .0722));
  if (far > 50000.) return mix(vec3(grey), light, mix(.90, .80, uLight));
  // a pink lake is pale to the eye, palest where one sees the sand through it
  float near = smoothstep(60., 9., far) * mask(at);
  light = mix(vec3(grey), light, mix(.86, .84 - .16 * near, uLight)) * (1. + .10 * near * uLight);
  vec3 calm = light;
  light = alive(light, at, 3.6, .020);
  light += (light - calm) * (1. - uLight) * .8; // in the last light one sees the waves by their gleam
  return airlight(light, dir, far, 60000., mix(vec3(.010, .013, .019), vec3(.36, .42, .50), uLight));
}
`;

export const load = loadPlate("pink-lake", { shader, drift: [0.08, 0.07, 0.03] });

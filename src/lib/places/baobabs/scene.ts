/* Wind: light, 2 m/s, to where the clouds go. Old baobabs on a grassy plain at the end of the day, wind in the grass (scripts/dev/baobabs-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) {
  if (look(at).z > .02) { // the leaves high up in the crowns tremble; limbs that thick do not
    float beat = sin(uTime * 2.3 + at.x * 190. + at.y * 130.) + sin(uTime * 3.1 + at.x * 310. - at.y * 90.);
    return far < 300. ? at + leafy(at) * vec2(.00035, .00012) * beat : at;
  }
  return mix(at, breeze(at, far, 60.), standing(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 9.) * .30 * uLight * smoothstep(20., 120., far);
  // where a gust lays the grass over, its blades show the sky: paler bands run through it with the wind, 2 to 3 m/s
  vec2 run = vec2(p.x - windward() * uTime * 2.4, p.y);
  float laid = noise(run / vec2(9., 21.)) * .65 + noise(run / vec2(3.7, 8.) + .4) * .35 - .5;
  light *= 1. + laid * mix(1.1, .42, uLight) * land * standing(at) * smoothstep(140., 30., far) * step(look(at).z, 0.);
  return desertAir(light, at, dir, 24000.);
}
`;

export const load = loadPlate("baobabs", { shader, drift: [0.12, 0.1, 0.04] });

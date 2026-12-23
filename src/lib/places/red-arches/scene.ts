/* A canyon at sunrise through an arch of red rock (scripts/dev/red-arches-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return sky(at, .007); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .5);
  float beyond = smoothstep(60., 400., far);
  light *= 1. - land * beyond * shadows(p, 9.) * mix(.18, .42, uLight);
  // morning haze lies in the canyon, below the rim, and creeps along it
  float high = uEye + dir.z * far, roll = noise(p * .00016 - vec2(uTime * .0009, uTime * .0003));
  float mist = beyond * land * smoothstep(-90., -420., high) * smoothstep(.30, .75, roll) * .42;
  light = mix(light, mix(vec3(.046, .064, .096), vec3(.80, .66, .58), uLight), mist);
  return air(light, at, dir, mix(vec3(.036, .052, .080), vec3(.62, .60, .63), uLight), .000055);
}
`;

export const load = loadPlate("red-arches", { shader, drift: [0.045, 0.045, 0.02] });

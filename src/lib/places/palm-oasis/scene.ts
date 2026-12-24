/* Palms round a pool between two dunes: wind in their leaves and on the water (scripts/dev/palm-oasis-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
const float LEVEL = -3.8; // the top of the water, below the eye
bool onWater(vec3 dir, float far) { return abs(dir.z / length(dir.xy) * far - LEVEL) < .05 * far * .08 + .06; }
vec2 stir(vec2 at, float far) {
  vec3 dir = look(at);
  if (far < 420. && onWater(dir, far)) { // small waves lean what the water shows
    vec2 p = dir.xy / dir.y * far;
    float a = noise(p * .09 + vec2(uTime * .021, -uTime * .013)), b = noise(p * .21 - vec2(uTime * .035, uTime * .02));
    return at + vec2(a - .5, (b - .5) * 1.8) * .006 * smoothstep(400., 60., far);
  }
  return breeze(at, far, 120.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .5);
  light *= 1. - land * shadows(p, 9.) * mix(.14, .24, uLight) * smoothstep(40., 160., far);
  light = desertAir(light, at, dir, 60000.);
  vec3 lit = mix(vec3(.060, .068, .080), vec3(.80, .56, .36), uLight);
  return mix(light, lit, smoking(at, far, 1., 60., 500.) * mix(.34, .20, uLight));
}
`;

export const load = loadPlate("palm-oasis", { shader, drift: [0.06, 0.06, 0.03] });

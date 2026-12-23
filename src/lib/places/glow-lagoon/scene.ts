/* A sheltered lagoon with a curved sand shore: clear and shallow by day, and at night the living light in the water,
 * only where it is stirred (scripts/dev/glow-lagoon-scene.py). The water and its light are a rendered film
 * (lib/places/loop.ts); here are the breath of the night air, the shore trees and the sparks left on the sand. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the shore trees on the right lean a little when a breeze passes
  float trees = smoothstep(18., 30., far) * smoothstep(160., 60., far) * (1. - mask(at)) * smoothstep(.62, .80, at.x)
              * smoothstep(.50, .40, at.y);
  float gust = noise(vec2(uTime * .017 - at.x * .3, uTime * .005)) - .5;
  return at + trees * vec2(gust * .0016 + sin(uTime * 1.2 + at.x * 60.) * .00025, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float night = 1. - uLight, water = mask(at);
  // each spark on the wet sand brightens and dims in its own time
  float spot = smoothstep(.04, .14, light.b - light.r) * (1. - water) * smoothstep(.72, .76, at.y);
  float own = noise(floor(at * vec2(420., 260.)) * vec2(.137, .311) + uTime * .012);
  light *= 1. + (own - .5) * 1.3 * spot * night;
  if (far > 40000.) return light;
  float drift = noise(vec2(at.x * .6 + uTime * .0012, .3 + log(far) * .25 - uTime * .0005));
  float haze = 1. - exp(-far * mix(.00028, .00020, uLight) * (.4 + 1.2 * drift));
  return mix(light, mix(vec3(.020, .032, .058), vec3(.58, .70, .84), uLight), haze);
}
`;

export const load = loadPlate("glow-lagoon", { shader, drift: [0.09, 0.08, 0.03] });

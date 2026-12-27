/* Giant water lilies on a backwater of the rainforest, in the sun and in a green dusk (scripts/dev/lily-lake-scene.py). */
import { SHORE } from "@/lib/places/lake/shore";
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  SHORE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float land = (1. - mask(at)) * step(far, 5000.);
  // the forest stirs; the great leaves on the water lie still, and only rise and sink a little
  float wood = land * smoothstep(.56, .50, at.y);
  vec2 rise = vec2(0., sin(uTime * .55 + noise(at * 1.3) * 12.) * .00035) * land * (1. - wood);
  return at + leaves(at, .0032) * wood + rise + broken(at, .016);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 5000.) return light;
  light = alive(light, at, 2.6, .018);
  light = mist(light, at, dir, far, 1.6, .55, mix(vec3(.050, .044, .038), vec3(.62, .66, .58), uLight));
  // the eye gets used to the shade, or words over it could not be read
  light *= 1. + mix(1.3, 1.9, uLight) * exp(-dot(light, vec3(.2126, .7152, .0722)) * 13.);
  light = lifted(light, mix(.017, .034, uLight));
  return fireflies(light, at);
}
`;

export const load = loadPlate("lily-lake", { shader, drift: [0.05, 0.05, 0.02] });

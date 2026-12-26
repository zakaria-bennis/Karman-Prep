import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${HEIGHTS}
vec2 stir(vec2 at, float far) { return at; }
/** The true way to the ground, over a round Earth: the kept distances end at 50 km. */
float reach(vec3 dir) {
  float down = -dir.z / max(length(dir.xy), .001), way = 7.45e6 * (down - sqrt(max(down * down - 4. * uEye / 14.9e6, 0.)));
  return min(way, 230000.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5) return light;
  float way = far < 40000. ? far : max(reach(dir), 40000.);
  // most of the air lies below 2000 m: the look down passes through less of it than the way is long
  return airlight(light, dir, way * .45, 90000., mix(vec3(.30, .17, .13), vec3(.40, .52, .66), uLight));
}
`;

export const load = loadPlate("red-delta", { shader, drift: [18, 14, 5] });

/* A canyon at sunrise through an arch of red rock (scripts/dev/red-arches-scene.py). The wind is light, 3 m/s, to where
 * the clouds go: it stirs the dry brush under the arch and draws the haze through the canyon. */
import { SHADE } from "@/lib/places/canyons";
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}${SHADE}
// only what grows on the ledge stirs: it is gray and brown, where the rock and the sand under it are red
vec2 stir(vec2 at, float far) {
  if (far > 16. || look(at).z > -.16) return at;
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return mix(at, breeze(at, far, 34.), 1. - smoothstep(.30, .46, (c.r - c.g) / (c.r + .004)));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far), evenly = smoothFar(at);
  vec2 p = ground(dir, evenly, .5);
  light *= 1. - land * shadows(p, 34.) * .46 * uLight * smoothstep(60., 400., far);
  // after sunset the land is lit by the sky alone: where cloud is over it, a wide stretch of it is a little darker
  float over = noise(vec2(p.x - windward() * uTime * 30., p.y) * .00016) * .65 + noise(vec2(p.x - windward() * uTime * 30., p.y + 700.) * .00047) * .35;
  light *= 1. - land * (1. - uLight) * .46 * smoothstep(.40, .64, over) * smoothstep(60., 400., far);
  light = lifted(light, .8 * smoothstep(400., 60., far)); // the arch in shade, opened so words on the glass over it stay read
  light = desertAir(light, at, dir, 110000.);
  // haze lies in the canyon and is drawn through it, thicker in the evening
  float deep = smoothstep(-40., -300., uEye + dir.z * evenly) * smoothstep(900., 2600., far) * land;
  vec2 m = dir.xy * 330. / max(-dir.z, .03) / 2600.; // on one level sheet: the distances go in steps
  float haze = noise(m + vec2(-windward() * uTime * .0052, uTime * .0012)) * .74 + noise(m * 2.1 + vec2(-windward() * uTime * .0092, -uTime * .0018)) * .26;
  return mix(light, mix(vec3(.105, .066, .088), vec3(.42, .44, .52), uLight), deep * smoothstep(.34, .76, haze) * mix(.42, .13, uLight));
}
`;

export const load = loadPlate("red-arches", { shader, drift: [0.045, 0.045, 0.02] });

/* Scanned sea cliffs and shore rocks, with a slow swell working on them (scripts/dev/coast-scene.py). The water is
 * a rendered film of its own (lib/places/loop.ts); here is only the air: haze far off, spray hanging over the surf. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 30000.) return light;
  float level = 1. / (1. + max(uEye + dir.z * far, 0.) * .06);
  float drift = noise(dir.xy * far * .0009 + vec2(uTime * .0016, uTime * .0007));
  float haze = 1. - exp(-far * mix(.00085, .00060, uLight) * (.45 + 1.1 * drift) * (.4 + .6 * level));
  float sun = exp(-pow((dir.x / dir.y + .30) / .5, 2.));
  vec3 night = mix(vec3(.20, .17, .25), vec3(.62, .40, .26), sun);
  vec3 day = mix(vec3(.52, .64, .80), vec3(.90, .90, .86), sun);
  return mix(light, mix(night, day, uLight), haze);
}
`;

// the film cannot follow the near rocks far, so the view leans only a little
export const load = loadPlate("coast", { shader, drift: [0.22, 0.2, 0.1] });

/* Flooded rice terraces under rain clouds in the hills of Yunnan (scripts/dev/rice-terraces-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); light, 1.2 m/s: ripples in patches, a mirror between. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) { return at + rippled(at, far, .014); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(.90, .90, uLight));
  if (far > 45000.) return light;
  // a breath of wind goes over the water, paddy after paddy: its light trembles and is still again
  vec2 p = spot(dir, far);
  float bright = smoothstep(.06, .30, dot(light, vec3(.2126, .7152, .0722)) * mix(4., 1., uLight));
  light *= 1. + shimmer(p, far, 120.) * mix(.40, .55, uLight) * bright;
  light *= mix(1., shadow(at, dir, 9000., .45, 60., 500.), uLight);
  return airlight(light, dir, far, mix(36000., 27000., uLight), mix(vec3(.040, .058, .088), vec3(.42, .45, .45), uLight));
}
`;

export const load = loadPlate("rice-terraces", {
  shader:
    "#define BREEZE 1.2 // light: ripples in patches, a mirror between\n" + OPEN_LAND + shader,
  drift: [0.1, 0.08, 0.05],
});

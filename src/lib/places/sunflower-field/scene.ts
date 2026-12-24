/* Sunflowers facing the morning sun in the hills of Tuscany (scripts/dev/sunflower-field-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); gentle, 3.5 m/s: grass in waves. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .05) * smoothstep(70., 6., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(.72, .66, uLight));
  vec3 sky = light;
  // or the edge of the flowers turns to specks; but the sky behind a petal lends it no mist
  float near = behind(at, far);
  near = min(near > far * 3. ? far : near, 2200.);
  light *= 1. + shimmer(spot(dir, near), near, 60.) * .12;
  light *= mix(1., shadow(at, dir, 3200., .55, 60., 400.), uLight);
  light = airlight(light, dir, near, mix(60000., 52000., uLight), mix(vec3(.120, .078, .036), vec3(.50, .54, .56), uLight));
  return mix(light, sky, smoothstep(17000., 30000., far));
}
`;

export const load = loadPlate("sunflower-field", {
  shader: OPEN_LAND + shader,
  drift: [0.008, 0.008, 0.004],
});

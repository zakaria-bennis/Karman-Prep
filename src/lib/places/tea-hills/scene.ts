/* Tea on the hills of Munnar in Kerala, milk mist in the hollows (scripts/dev/tea-hills-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); light, 1.5 m/s: leaves tremble, mist slides. */
import { HEIGHTS } from "@/lib/places/heights";
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) { return at + sway(at, far, .02) * smoothstep(40., 8., far); }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(.85, .80, uLight));
  if (far > 45000.) return light;
  float near = behind(at, far); // or the sky between two leaves turns to specks
  light *= 1. + shimmer(spot(dir, near), near, 90.) * .06;
  vec3 milk = mix(vec3(.105, .120, .135), vec3(.63, .64, .62), uLight);
  light = airlight(light, dir, near, mix(9000., 7000., uLight), milk);
  // it lies in the hollows between the hills and slides along them; never thick enough to hide a whole hill
  float mist = valleyMist(dir, min(near, 6000.), 160., 62., 26., .0034, 420.);
  return mix(light, milk, min(mist, .82));
}
`;

export const load = loadPlate("tea-hills", {
  shader:
    "#define BREEZE 1.5 // light: leaves tremble, mist slides\n" + OPEN_LAND + HEIGHTS + shader,
  drift: [0.06, 0.05, 0.03],
});

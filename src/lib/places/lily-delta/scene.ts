/* Lilies and tall palms in the clear water of a great delta, early in the morning (scripts/dev/lily-delta-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts); light, 1.2 m/s: ripples in patches, a mirror between. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the water carries small slow ripples; what stands and floats in it hardly stirs
  return at + rippled(at, far, .010) + sway(at, far, .03) * smoothstep(60., 8., far) * (1. - mask(at));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(starless(light, at), mix(1., .72, uLight));
  vec3 sky = light;
  float near = min(behind(at, far), 2600.);
  light = airlight(light, dir, near, mix(30000., 22000., uLight), mix(vec3(.110, .060, .022), vec3(.62, .55, .48), uLight));
  return mix(light, sky, smoothstep(6000., 16000., far));
}
`;

export const load = loadPlate("lily-delta", {
  shader:
    "#define BREEZE 1.2 // light: ripples in patches, a mirror between\n" + OPEN_LAND + shader,
  drift: [0.01, 0.01, 0.005],
});

/* Tulip fields in the Dutch polders, seen from high above a ditch (scripts/dev/tulip-fields-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts), from the right; light to gentle, 3 m/s. From up here a flower that nods
 * moves by less than a dot, so none does: what one sees is gusts running over the beds, small ripples in the ditches
 * and the shadows of clouds, 9 m/s, over fields, trees, farms and mill alike. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
#define BREEZE 3.0
${OPEN_LAND}
// flowers and leaves are green, or full of colour, or pale; the earth between the beds is none of it, and lies still
float grows(vec2 at) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  float green = smoothstep(.02, .10, (c.g - max(c.r, c.b)) / (c.g + .02));
  return max(green, max(smoothstep(.45, .62, (most - least) / (most + .02)), smoothstep(.50, .64, most)));
}
vec2 stir(vec2 at, float far) { return at + rippled(at, far, .0022); }
// the shadow of a cloud lies on whatever stands there: one place on the ground, one light, for the field and the tree on it
float overcast(vec2 at, vec3 dir) {
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 p = spot(dir, min(far9(at, i), 9000.));
    sum += smoothstep(.47, .66, two(p / 2600. + vec2(.31, .12), vec2(WIND * -9., 2.) / 2600.));
  }
  return sum / 9.;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(.92, mix(.90, 1.12, skyAt(at)), uLight));
  // the dull middle of a high view gets its darks back, and white clouds their blue
  float lum = dot(light, vec3(.2126, .7152, .0722));
  light *= mix(1., mix(pow(clamp(lum / .30, .05, 1.6), .22), pow(clamp(lum / .86, .3, 1.5), .9), skyAt(at)), uLight);
  // a red cloud that has sailed before the bluer sky: rose and gray, as they are, and never purple
  float dusk = skyAt(at) * (1. - uLight);
  light.g = mix(light.g, max(light.g, min(light.r, light.b) * .84), dusk);
  light.b = mix(light.b, min(light.b, max(light.r, light.g) * 1.55), dusk);
  // a dimmer afterglow, for words stand on it: by how bright it is, so that no leaf keeps a rim
  light /= 1. + dot(light, vec3(.2126, .7152, .0722)) * mix(1.35, 0., uLight);
  vec3 sky = light;
  // or the edge of what stands there turns to specks; and against the sky, no farther than the last trees
  float near = min(behind(at, far), 9000.);
  light *= 1. + shimmer(spot(dir, near), near, 60.) * mix(.26, .13, uLight) * grows(at) * (1. - mask(at));
  light *= mix(vec3(1.), vec3(.56, .60, .67), overcast(at, dir) * uLight * (1. - mask(at) * .8));
  light = airlight(light, dir, near, mix(20000., 34000., uLight), mix(vec3(.085, .050, .034), vec3(.67, .70, .74), uLight));
  return mix(light, sky, skyAt(at));
}
`;

export const load = loadPlate("tulip-fields", {
  shader,
  drift: [0.25, 0.25, 0.1],
});

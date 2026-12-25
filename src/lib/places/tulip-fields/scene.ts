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
  light *= mix(1., mix(pow(clamp(lum / .30, .05, 1.6), .17), pow(clamp(lum / .86, .3, 1.5), .5), skyAt(at)), uLight);
  // a red cloud that has sailed before the bluer sky: rose and gray, as they are, and never purple
  float dusk = skyAt(at) * (1. - uLight);
  light.g = mix(light.g, max(light.g, min(light.r, light.b) * .84), dusk);
  light.b = mix(light.b, min(light.b, max(light.r, light.g) * 1.55), dusk);
  // a dimmer afterglow, for words stand on it: by how bright it is, so that no leaf keeps a rim
  light /= 1. + dot(light, vec3(.2126, .7152, .0722)) * mix(mix(1.35, 1.05, skyAt(at)), 0., uLight);
  vec3 sky = light;
  // or the edge of what stands there turns to specks; and against the sky, no farther than the last trees
  float near = min(behind(at, far), 9000.);
  light *= 1. + shimmer(spot(dir, near), near, 60.) * mix(.26, .13, uLight) * grows(at) * (1. - mask(at));
  light *= mix(vec3(1.), vec3(.56, .60, .67), overcast(at, dir) * uLight * (1. - mask(at) * .8));
  // the sun is down: the land keeps a third of its light and half its colour, the water all that it mirrors
  float land = (1. - uLight) * (1. - mask(at));
  light = mix(light, mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, .72) * vec3(.50, .52, .58), land);
  light *= 1. + mask(at) * (1. - uLight) * .35;
  // the damp of the evening, brighter toward where the sun went, and mist that begins to lie on the far meadows
  float west = smoothstep(-.35, .45, dir.x);
  vec3 air = mix(mix(vec3(.050, .042, .046), vec3(.34, .165, .055), west), vec3(.67, .70, .74), uLight);
  light = airlight(light, dir, near, mix(11000., 34000., uLight), air);
  float mist = (1. - exp(-under(uEye, uEye + dir.z * near, 3.5, 1.6) * near / 5200.)) * smoothstep(420., 1000., near);
  mist *= .55 + .9 * (two(spot(dir, near) / 1500., vec2(WIND * -1.2, .3) / 1500.) - .35);
  light = mix(light, mix(vec3(.085, .070, .072), vec3(.30, .165, .080), west), clamp(mist, 0., .75) * (1. - uLight));
  return mix(light, sky, skyAt(at));
}
`;

export const load = loadPlate("tulip-fields", {
  shader,
  drift: [0.25, 0.25, 0.1],
});

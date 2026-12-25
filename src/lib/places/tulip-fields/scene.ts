/* Tulip fields in the Dutch polders at the end of an April day, a windmill far off (scripts/dev/tulip-fields-scene.py).
 * Wind: the way the clouds go (plate.json, sky.ts), from the right; gentle, 3.5 m/s: waves run over the beds. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// flowers and leaves are green, or full of colour, or pale; the earth between the beds is none of it, and lies still
float grows(vec2 at) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  float green = smoothstep(.02, .10, (c.g - max(c.r, c.b)) / (c.g + .02));
  return max(green, max(smoothstep(.45, .62, (most - least) / (most + .02)), smoothstep(.42, .56, most)));
}
// a plant's own edge comes along with it: what stands within two dots of one
float plant(vec2 at) {
  vec2 d = 2. / uPlate;
  return max(max(grows(at), max(grows(at + vec2(d.x, 0.)), grows(at - vec2(d.x, 0.)))),
             max(grows(at + vec2(0., d.y)), grows(at - vec2(0., d.y))));
}
// tulips tremble all the time in this wind, and lean and nod where a gust goes over them
vec2 nod(vec2 at) {
  float z = soft(at);
  float gone = smoothstep(.28, .76, two(spot(normalize(look(at)), min(z, 400.)) / 130., vec2(-WIND, .22) * BREEZE / 130.));
  float own = noise(at * vec2(.30, .22)) * 40.;
  float spring = sin(uTime * 7.3 + own) * .6 + sin(uTime * 10.1 + own * 1.7 + 1.) * .4;
  float lean = WIND * (.14 + .52 * gone + (.13 + .17 * gone) * spring);
  return -vec2(lean, abs(lean) * .10) * min(.060 / max(z, 1.6) / uHalf * .5, .0034);
}
vec2 stir(vec2 at, float far) {
  float reach = smoothstep(110., 14., far);
  return reach > 0. ? at + nod(at) * reach * plant(at) : at;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(1., .74, uLight));
  // a red cloud that has sailed before the bluer sky: rose and gray, as they are, and never purple
  float dusk = skyAt(at) * (1. - uLight);
  light.g = mix(light.g, max(light.g, min(light.r, light.b) * .84), dusk);
  light.b = mix(light.b, min(light.b, max(light.r, light.g) * 1.55), dusk);
  // a dimmer afterglow, for words stand on it: by how bright it is, so that no leaf keeps a rim
  light /= 1. + dot(light, vec3(.2126, .7152, .0722)) * mix(1.35, 0., uLight);
  vec3 sky = light;
  // or the edge of the flowers turns to specks; and against the sky, no farther than the last trees
  float near = min(behind(at, far), 1600.);
  light *= 1. + shimmer(spot(dir, near), near, 50.) * mix(.30, .12, uLight) * plant(at); // no gust brightens bare earth
  light *= mix(1., shadow(at, dir, 1500., .45, 30., 200.), uLight);
  light = airlight(light, dir, near, mix(16000., 26000., uLight), mix(vec3(.085, .050, .034), vec3(.60, .54, .50), uLight));
  return mix(light, sky, smoothstep(4000., 12000., far));
}
`;

export const load = loadPlate("tulip-fields", {
  shader: OPEN_LAND + shader,
  drift: [0.01, 0.01, 0.005],
});

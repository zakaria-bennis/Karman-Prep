/* A lowland rainforest in Borneo, in the rain: by day white light between the trunks, at dusk the same wood dark and blue
   (scripts/dev/jungle-scene.py, developed twice by scripts/dev/jungle-rain.py).
   Wind: none to speak of, under 1 m/s, from the left: leaves tremble, mist slides, rain falls almost straight; trunks stand still. */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
// a heavy drop from the crowns strikes a leaf now and then: it dips at once, and swings back in a second or two
float struck(vec2 at) {
  vec2 q = at * vec2(9., 6.), cell = floor(q);
  float k = chance(cell.x + cell.y * 57.), every = 7. + 9. * k;
  float turn = uTime / every + k * 13., since = fract(turn) * every;
  float which = chance(k * 31. + floor(turn));
  vec2 off = (fract(q) - .5) * 2.;
  float whole = smoothstep(1., .15, length(off));
  return step(.45, which) * whole * smoothstep(0., .07, since) * exp(-since * 2.1) * cos(since * 8.5);
}
vec2 stir(vec2 at, float far) {
  float leaf = mask(at);
  return breeze(at, leaf) - vec2(0., .0034) * leaf * struck(at) * smoothstep(.30, .45, at.y);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float off = min(far, 130.);
  // under cloud, wet green is quieter than the camera would have it, and the red flowers too
  float red = smoothstep(.45, .85, 1. - max(light.g, light.b) / max(light.r, .0001));
  light = mix(light, vec3(dot(light, vec3(.2126, .7152, .0722))), red * mix(.42, .30, uLight));
  vec2 aside = (at - vec2(.5, .56)) * vec2(1.7, 1.9);
  float middle = exp(-dot(aside, aside) * dot(aside, aside) * 1.4);
  light = calm(opened(light, .32 * middle), .66, .80);
  // the breath of the wood after rain: thin sheets that slide between the trunks, and white air behind them
  float deep = smoothstep(9., 45., off);
  light += mix(vec3(.0085, .0120, .0140), vec3(.15, .163, .158), uLight) * deep * wandering(dir, off) * .8;
  light = mix(veil(light, off, 85., vec3(.024, .038, .044)), mix(veil(light, off, 135., vec3(.54, .58, .56)), light, .7 * smoothstep(300., 900., far)), uLight);
  light = rain(light, at, off, mix(vec3(.026, .037, .041), vec3(.12, .13, .126), uLight), .05, mix(1.7, 1.3, uLight));
  return damp(light, dir, far, vec3(.005, .009, .010), vec3(.13, .145, .137));
}
`;

export const load = loadPlate("jungle", {
  shader: WOODS + shader,
  drift: [0.045, 0.06, 0.02],
});

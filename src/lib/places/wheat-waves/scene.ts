/* Wheat hills of the Palouse, half green and half gold, with Steptoe Butte behind them (scripts/dev/wheat-waves-scene.py).
 * Wind: to the right, with the clouds, gentle to fresh, 5 m/s, by day and in the evening: gusts run over the wheat in waves,
 * near and far slopes one after the other. Only grain moves and shimmers: the mask (scripts/dev/wheat-waves-mask.py) knows it
 * from soil, tracks and trees. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// how much a gust lays the wheat over at a spot, about -.4 to 1: wide gusts, and in each of them waves a few strides
// apart, long across the wind, that run a little faster than the gust itself. Never one stiff sheet
float laid(vec2 p, float far) {
  float run = p.x * WIND + p.y * .30, over = p.y - p.x * WIND * .30, t = uTime * BREEZE;
  float wide = smoothstep(.36, .66, noise(vec2(run - t, over * .55) / 230.) * .65 + noise(vec2(run - t * .9, over * .6) / 97. + .37) * .35);
  float bend = noise(vec2(run - t, over) / 120. + .61) * 14.;
  float wave = noise(vec2(run - t * 1.25 + bend, over * .30) / 62.) * .62 + noise(vec2(run - t * 1.1 + bend, over * .42) / 27. + .19) * .38;
  float fine = smoothstep(900., 250., far); // the waves close up into one sheen far off
  return wide * mix(.42, smoothstep(.36, .66, wave) * 1.25, fine) - .22;
}
vec2 stir(vec2 at, float far) {
  float grain = mask(at);
  if (grain < .02) return at;
  float z = soft(at), lean = laid(spot(normalize(look(at)), z), z);
  float own = noise(at * vec2(.9, .7)) * 40.;
  float tremble = (sin(uTime * 6.1 + own) * .6 + sin(uTime * 8.7 + own * 1.7) * .4) * (.25 + max(lean, 0.));
  float size = grain * min(.16 / max(z, 25.) / uHalf * .5, .0034);
  return at - vec2(WIND * (lean * 1.5 + tremble * .30), abs(lean) * -.35) * size;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(.95, .84, uLight));
  if (far > 45000.) return light;
  float grain = mask(at), z = soft(at);
  // laid over, the ears show their paler side to the light
  float lean = laid(spot(dir, z), z) * grain * smoothstep(4500., 900., z);
  light *= 1. + lean * mix(vec3(.36, .33, .26), vec3(.40, .38, .27), uLight);
  light *= mix(1., shadow(at, dir, 6500., .55, 260., 900.), uLight);
  return airlight(light, dir, far, mix(60000., 75000., uLight), mix(vec3(.20, .115, .10), vec3(.46, .53, .62), uLight));
}
`;

export const load = loadPlate("wheat-waves", {
  shader: "#define BREEZE 5. // gusts run over the wheat\n" + OPEN_LAND + shader,
  drift: [0.3, 0.2, 0.12],
});

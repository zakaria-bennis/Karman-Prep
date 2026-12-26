/* Wheat hills of the Palouse, half green and half gold, with Steptoe Butte behind them (scripts/dev/wheat-waves-scene.py).
 * Wind: to the right, with the clouds, gentle to fresh, 5 m/s, by day and in the evening: gusts run over the wheat in waves,
 * near and far slopes one after the other. Only grain moves and shimmers: the mask (scripts/dev/wheat-waves-mask.py) knows it
 * from soil, tracks and trees. */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// where the wheat stands that is seen here, in metres. The kept distances go in steps of a few metres, and waves laid on them
// would come out in blocks. So the field below the brow is taken as the smooth bowl it is (fitted to the picture's own points),
// and the hills behind it are eased over a few dots above and below, but never across the brow of a hill
float reach(vec2 at, vec3 dir, float far) {
  vec2 d = dir.xy;
  if (far < 45.) return far; // the brow in front of us: its steps are smaller than an ear is long
  float a = 9.575e-4 * d.y * d.y - 5.853e-4 * d.x * d.y + 3.014e-4 * d.x * d.x, b = .00367 * d.x - .31873 * d.y - dir.z;
  float bowl = (-b + sqrt(max(b * b + 4. * a * .0131, 0.))) / (2. * a);
  if (far < 180.) return bowl;
  float sum = far, all = 1.;
  for (int i = -5; i <= 5; i++) {
    if (i == 0) continue;
    vec2 to = at + vec2(float(i) * .0011, float(i) * .0034);
    float z = texture(uDepth, to).r, w = mask(to);
    z = NEAR * exp(z * log(FAR / NEAR));
    w *= step(abs(log(z / far)), .16) * (1. - abs(float(i)) / 6.);
    sum += z * w;
    all += w;
  }
  return mix(clamp(bowl, 150., 260.), sum / all, smoothstep(180., 215., far));
}
// how much a gust lays the wheat over at a spot, about -.4 to 1: wide gusts, and in each of them waves a few strides
// apart, long across the wind, that run a little faster than the gust itself. Never one stiff sheet
float laid(vec2 p, float far) {
  float run = p.x * WIND + p.y * .30, over = p.y - p.x * WIND * .30, t = uTime * BREEZE;
  float wide = smoothstep(.36, .66, noise(vec2(run - t, over * .55) / 230.) * .65 + noise(vec2(run - t * .9, over * .6) / 97. + .37) * .35);
  float bend = noise(vec2(run - t, over) / 120. + .61) * 14.;
  float wave = noise(vec2(run - t * 1.25 + bend, over * .30) / 62.) * .62 + noise(vec2(run - t * 1.1 + bend, over * .42) / 27. + .19) * .38;
  float fine = smoothstep(520., 190., far); // the waves close up into one sheen far off
  return wide * mix(.42, smoothstep(.36, .66, wave) * 1.25, fine) - .22;
}
vec2 stir(vec2 at, float far) {
  float grain = mask(at);
  if (grain < .02) return at;
  vec3 dir = normalize(look(at));
  float near = soft(at), z = near < 45. ? near : reach(at, dir, far), lean = laid(spot(dir, z), z);
  float own = noise(at * vec2(.9, .7)) * 40.;
  float tremble = (sin(uTime * 6.1 + own) * .6 + sin(uTime * 8.7 + own * 1.7) * .4) * (.25 + max(lean, 0.));
  float size = grain * smoothstep(0., .02, at.x) * smoothstep(1., .98, at.x) * min(.16 / max(z, 8.) / uHalf * .5, .0050);
  return at - vec2(WIND * (lean * 1.5 + tremble * .30), abs(lean) * -.35) * size;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = calm(light, mix(.95, .86, uLight));
  // the photograph of the sky was taken late, its clouds came out yellow and gray: summer clouds are white
  float l = dot(light, vec3(.2126, .7152, .0722)), blue = (light.b - light.r) / (light.b + light.r + .01);
  float cloud = smoothstep(.34, .06, blue) * smoothstep(.10, .45, l) * step(45000., far) * uLight;
  light = mix(light, vec3(.99, 1., 1.02) * l * 1.35, cloud * .8);
  if (far > 45000.) return light;
  float grain = mask(at), z = grain > .01 ? reach(at, dir, far) : far;
  // laid over, the ears show their paler side to the light
  float lean = laid(spot(dir, z), z) * grain * smoothstep(4500., 900., z);
  light *= 1. + lean * mix(vec3(.42, .38, .30), vec3(.46, .45, .38), uLight);
  light *= mix(1., shadow(at, dir, 6500., .55, 260., 900.), uLight);
  return airlight(light, dir, far, mix(90000., 130000., uLight), mix(vec3(.20, .115, .10), vec3(.42, .47, .52), uLight));
}
`;

export const load = loadPlate("wheat-waves", {
  shader: "#define BREEZE 5. // gusts run over the wheat\n" + OPEN_LAND + shader,
  drift: [0.3, 0.2, 0.12],
});

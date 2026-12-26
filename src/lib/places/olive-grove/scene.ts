/* The olive plain below Ostuni in Puglia, seen from the hill: old trees in rows, walls, a white track and farms down to the
   Adriatic: under slow clouds, and at sunrise with the sun just beyond the right edge (scripts/dev/olive-grove-scene.py).
   Wind: light, 3 m/s, the way the clouds go: gusts turn the leaves silver as they cross the rows, cloud
   shadows pass at 7 m/s; earth, walls and trunks lie still. */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
// the clouds sail left by day and right at sunrise, and the wind below goes with them; it holds its breath while the light changes
float downwind() { return uLight > .5 ? DOWNWIND : uStripNight.y > 0. ? -1. : 1.; }
float blowing() { return smoothstep(0., .5, abs(uLight - .5)); }
// where the wind is on the plain, 0 to 1: gusts of a field's width, small ones within them, all going one way
float gusts(vec2 ground) {
  vec2 by = vec2(downwind() * 3.0, .4) * uTime;
  return noise((ground - by) / vec2(150., 210.)) * .6 + noise((ground - by * .9) / 47.) * .4;
}
vec2 stir(vec2 at, float far) {
  float much = mask(at) * smoothstep(700., 150., far);
  if (much <= 0.) return at;
  float z = soft(at), blow = smoothstep(.40, .66, gusts(normalize(look(at)).xy * min(z, 600.)));
  // outer twigs nod about once a second, each crown in its own time; a bough's own sway is slower
  float own = noise(at * vec2(.9, .7)) * 40.;
  float spring = sin(uTime * 5.6 + own) * .55 + sin(uTime * 2.9 + own * 1.7) * .45;
  float lean = downwind() * blowing() * (.03 + .10 * blow + (.03 + .06 * blow) * spring); // metres
  return at - vec2(lean, abs(lean) * .12) * much * min(1. / max(z, 20.) / uHalf * .5, .02);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (dir.z < 0. && far < 30000.) {
    vec2 ground = dir.xy * far;
    // by day the shadows of the clouds, wide and soft, cross the plain
    float over = DOWNWIND * 7. * uTime;
    float shade = noise((ground - vec2(over, 0.)) / 5200.) * .7 + noise((ground - vec2(over, uTime * .6)) / 1900.) * .3;
    light *= mix(1., mix(1.08, .66, smoothstep(.46, .60, shade)), uLight * smoothstep(12000., 6000., far));
    // a gust goes through the crowns, and where it is they show the pale side of their leaves
    float silver = blowing() * mask(at) * smoothstep(.50, .66, gusts(ground)) * smoothstep(2200., 200., far);
    light *= 1. + silver * mix(vec3(.46, .42, .40), vec3(.40, .39, .42), uLight);
  }
  if (dir.z < 0. && uLight < 1.) {
    vec3 dawn = light;
    // far off, distances are taken along the level sea, 208.6 m below the eye: the kept ones go in steps, and steps show
    float level = 208.6 / max(-dir.z, .0036), reach = mix(far, level, smoothstep(3500., 5500., far));
    vec2 ground = dir.xy * reach;
    float shore = smoothstep(6000., 7400., reach); // beyond it lies the sea
    // the sun comes under the clouds in patches: between them the land lies in the sky's own cooler light
    vec2 drift = vec2(downwind() * 7., .8) * uTime;
    float open = noise((ground * vec2(1., .55) - drift) / 3100. + .37) * .65 + noise((ground * vec2(1., .55) - drift) / 1250. + .11) * .35;
    dawn *= mix(mix(vec3(.50, .58, .70), vec3(1.10), smoothstep(.42, .60, open)), vec3(1.), shore);
    // the damp of the night hangs over the plain, warmer toward the sun
    vec3 damp = mix(vec3(.265, .235, .245), vec3(.330, .265, .235), smoothstep(-.3, .4, dir.x));
    dawn = airlight(dawn, dir, min(reach, 9000.), 42000., damp);
    // the sea: darker than the sky over it, in wide lanes where the wind roughens it, with the glow lying on it toward the sun
    vec2 swell = vec2(dir.x * level / 26000., log(level) * .55);
    float lane = noise(swell * .5 - vec2(uTime * .0011 * downwind(), 0.)) * .6 + noise(swell * vec2(1.1, .9) + vec2(uTime * .0016, uTime * .0007)) * .4 - .5;
    float glow = exp(-pow((dir.x - .34) / .16, 2.));
    vec3 water = dawn * vec3(.76, .83, .93) * (1. + lane * .55) + vec3(.24, .135, .06) * glow * smoothstep(-.16, .24, lane);
    dawn = mix(dawn, water, shore * smoothstep(-.0030, -.0062, dir.z));
    light = mix(dawn, light, uLight);
  }
  light = opened(light, .05);
  return calm(light, mix(.88, .80, uLight), mix(.86, .70, uLight * step(dir.z, 0.)));
}
`;

export const load = loadPlate("olive-grove", {
  shader: WOODS + shader,
  drift: [0.6, 0.6, 0.3],
});

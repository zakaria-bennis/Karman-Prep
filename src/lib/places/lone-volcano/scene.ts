/* A lone volcano over its forests, from an open slope: early sun by day, a clear moonlit night
 * (scripts/dev/lone-volcano-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + wind(at, far, 200., .0020);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5) return light;
  // clouds go over, and their shade with them
  light *= mix(1., mix(.50, 1.05, cloudShade(dir, far, 3400.)), smoothstep(150., 900., far) * mix(.55, 1., uLight));
  // the wood's shade opened a little, so that words on the glass over it stay readable; a phone shows mostly wood
#ifdef SMALL
  light = calmed(dappled(lifted(light, 1.6), 2.4), .45);
#else
  light = calmed(dappled(lifted(light, 1.3), 1.0), .45);
#endif
  // stone in the shade has the sky's blue in it, but is still stone: nearly grey, with no spots of colour
  float grey = dot(light, vec3(.3, .5, .2)), cold = clamp((light.b - light.r) / max(light.b, .001), 0., 1.);
  float shade = smoothstep(.17, .06, grey) * smoothstep(400., 1100., far);
  light = mix(light, grey * vec3(.95, 1., 1.07), uLight * max(cold * .9, shade * .5));
  vec3 air = mix(vec3(.013, .018, .028), vec3(.34, .41, .50), uLight);
  light = airlight(light, dir, far, mix(100000., 80000., uLight), air);
  // thin mist, that wanders over the woods in the valley
  float mist = valleyMist(dir, far, 700., -40., 80., mix(.0016, .0006, uLight), 2200.);
  return mix(light, air * mix(2., 1.35, uLight), mist * .6);
}
`;

const EVENING = eveningOf({
  band: [0.115, 0.054, 0.052],
  above: [0.022, 0.025, 0.046],
  at: 0.15,
  thick: 0.12,
  high: 0.5,
  side: -0.25,
  land: [0.9, 0.78, 0.84],
  own: 0.7,
  snow: [0.12, 0.046, 0.04],
});

export const load = loadPlate("lone-volcano", {
  shader: shader + EVENING,
  drift: [0.16, 0.14, 0.06],
});

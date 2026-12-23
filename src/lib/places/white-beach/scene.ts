/* The tide in Hill Inlet, seen from a high lookout: white sand drawn into tongues under clear shallow water
 * (scripts/dev/white-beach-scene.py). Here are the ripples that wander over the water, the net of light on the sand
 * below it by day, the glitter under the moon, the shadows of small clouds, and the breeze in the near trees. */
import { STARS } from "@/lib/places/coasts";
import { loadPlate } from "@/lib/places/plate";

const shader =
  STARS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  // near treetops, low on the right, nod in the breeze
  float trees = smoothstep(150., 90., far) * smoothstep(.70, .78, at.x) * smoothstep(1.0, .90, at.y);
  float gust = noise(vec2(uTime * .015 - at.x * .3, uTime * .005)) - .5;
  vec2 sway = trees * vec2(gust * .0034 + sin(uTime * 1.1 + at.x * 70.) * .00035, 0.);
  // what lies under the water wavers as the ripples pass over it, smaller the further off it is
  vec2 on = look(at).xy / max(-look(at).z, .02) * uEye;
  float a = noise(on / 95. + vec2(uTime * .0050, uTime * .0031)), b = noise(on.yx / 71. - vec2(uTime * .0041, uTime * .0057));
  return at + sway + water * vec2(a - b, (b - .5) * .5) * min(.55 / far, .0030);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 58000.) return light + stars(dir) * (1. - uLight) * .7;
  float water = mask(at);
  // where on the water: worked out, since the stored distance comes in steps
  vec3 to = look(at);
  vec2 on = to.xy / max(-to.z, .004) * uEye;
  // ripples: two sets crossing, so that nothing seems to slide past
  float r = noise(on / vec2(150., 60.) + vec2(uTime * .0036, -uTime * .0062)) + noise(on / vec2(64., 110.) + vec2(-uTime * .0058, -uTime * .0030)) - 1.;
  float sheen = water * smoothstep(2600., 200., far);
  light *= 1. + r * .20 * sheen;
  // under the moon each ripple on its path catches the light in turn
  float path = smoothstep(.10, .45, light.b) * water * (1. - uLight);
  light *= 1. + path * (noise(on / vec2(46., 15.) + vec2(uTime * .009, -uTime * .013)) - .5) * 1.5;
  // the shadows of small clouds cross the bay
  float shade = smoothstep(.56, .74, noise(dir.xy * far / 5200. + vec2(uTime * .00060, uTime * .00022)));
  light *= 1. - .20 * shade * uLight * smoothstep(120., 500., far);
  // no land is further than 9 km; along treetops the stored distance is half the sky's
  float drift = noise(vec2(at.x * .6 + uTime * .0009, .3 + log(far) * .25 - uTime * .0004));
  float haze = 1. - exp(-min(far, 9000.) * mix(.000020, .000022, uLight) * (.5 + drift));
  return mix(light, mix(vec3(.030, .048, .085), vec3(.42, .52, .66), uLight), haze);
}
`;

export const load = loadPlate("white-beach", { shader, drift: [2.4, 1.8, 0.5] });

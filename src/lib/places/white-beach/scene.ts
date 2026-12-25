/* The tide in Hill Inlet, seen from a high lookout: white sand drawn into tongues under clear shallow water
 * (scripts/dev/white-beach-scene.py). Here are the ripples that wander over the water, the net of light on the sand
 * below it by day, the shadows of small clouds, and the breeze in the near trees. By night the moon does the same, more softly. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  // near treetops, low on the right, nod in the breeze
  float trees = smoothstep(150., 90., far) * smoothstep(.70, .78, at.x) * smoothstep(1.0, .90, at.y);
  float gust = noise(vec2(uTime * .015 + at.x * .3, uTime * .005)) - .5;
  vec2 sway = trees * vec2(gust * .0034 + sin(uTime * 1.1 + at.x * 70.) * .00035, 0.);
  // what lies under the water wavers as the ripples pass over it, smaller the further off it is
  vec2 on = look(at).xy / max(-look(at).z, .02) * uEye;
  float a = noise(on / 95. + vec2(uTime * .0050, uTime * .0031)), b = noise(on.yx / 71. - vec2(uTime * .0041, uTime * .0057));
  return at + sway + water * vec2(a - b, (b - .5) * .5) * min(.55 / far, .0030);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 58000.) return light;
  float water = mask(at);
  // where on the water: worked out, since the stored distance comes in steps
  vec3 to = look(at);
  vec2 on = to.xy / max(-to.z, .004) * uEye;
  // ripples: two sets crossing, so that nothing seems to slide past
  float r = noise(on / vec2(150., 60.) + vec2(uTime * .0036, -uTime * .0062)) + noise(on / vec2(64., 110.) + vec2(-uTime * .0058, -uTime * .0030)) - 1.;
  float sheen = water * smoothstep(5200., 300., far);
  light *= 1. + r * mix(.34, .17, uLight) * sheen;
  // wind on the water: wide patches turn from smooth to ruffled, and by night the moon silvers them
  float ruffled = smoothstep(.42, .66, noise(on / vec2(1500., 620.) + vec2(uTime * .0030, uTime * .0012)) * .7 + noise(on / vec2(420., 230.) - vec2(uTime * .0052, uTime * .0020)) * .3);
  light *= 1. + water * (ruffled - .4) * mix(.42, .10, uLight);
  // the shadows of small clouds cross the bay
  float shade = smoothstep(.56, .74, noise(dir.xy * far / 5200. + vec2(uTime * .00060, uTime * .00022)));
  light *= 1. - mix(.34, .24, uLight) * shade * smoothstep(120., 500., far);
  // no land is further than 9 km; along treetops the stored distance is half the sky's
  return airlight(light, dir, min(far, 9000.), mix(80000., 110000., uLight), mix(vec3(.022, .036, .056), vec3(.46, .60, .76), uLight));
}
`;

export const load = loadPlate("white-beach", { shader, drift: [2.4, 1.8, 0.5] });

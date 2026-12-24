/* A birch wood white with hoarfrost, the low sun coming through from behind (scripts/dev/birch-frost-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { GLITTER, SNOWFALL } from "@/lib/places/winter";

const shader = /* glsl */ `
${GLITTER}
${SNOWFALL}
vec2 stir(vec2 at, float far) {
  // the finest twigs high up hang still, then stir a little, one tree after another; trunks and snow never do
  float high = smoothstep(.50, .12, at.y) * smoothstep(3., 9., far) * step(far, 400.);
  float gust = noise(at * vec2(2.1, 1.3) - uTime * vec2(.0120, .0030));
  float sway = sin(uTime * .55 + at.x * 21. + noise(at * 5.) * 9.);
  return at + vec2(sway, sway * .35) * high * smoothstep(.40, .75, gust) * .00075;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the frost mist between the trees moves through the wood, and the sun in it is now here, now there
  vec2 p = vec2(dir.x / dir.y * min(far, 160.), min(far, 160.));
  float mist = noise(p / vec2(70., 110.) + uTime * vec2(.0052, .0031)) * .62 + noise(p / vec2(24., 46.) - uTime * vec2(.0090, -.0048)) * .38;
  float low = exp(-pow(max(dir.z / dir.y, 0.) / .34, 2.));
  float much = smoothstep(9., 90., far) * smoothstep(.34, .72, mist) * low;
  vec3 breath = mix(vec3(.080, .062, .086), mix(vec3(.62, .66, .74), vec3(1.05, .84, .62), smoothstep(.75, .15, at.x)), uLight);
  light = mix(light, breath, much * .40);
  // shade and light on the snow change places, as slowly as the sun moves behind branches
  float dapple = noise(p / vec2(3.4, 6.5) + uTime * vec2(.0085, .0040)) - .5;
  light *= 1. + dapple * .34 * step(dir.z, .0) * smoothstep(70., 4., far);
  // frost lets go of the twigs and sinks through the light, a very little of it
  light = mix(light, SNOW_LIGHT, snowfall(dir, far, .42) * .8);
  return light + light * glitter(at, far, dot(light, vec3(.33))) * 2.2 * uLight;
}
`;

export const load = loadPlate("birch-frost", { shader, drift: [0.08, 0.1, 0.03] });

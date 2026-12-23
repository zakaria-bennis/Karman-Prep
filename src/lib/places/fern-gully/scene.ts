/* Low among ferns in a wet green cleft, light coming down through the leaves, or the moon (scripts/dev/fern-gully-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // only leaves and ferns move, never wood or stone (scripts/dev/woods-leaves.py)
  float gust = noise(vec2(uTime * .011, uTime * .003) + at * .35) - .5;
  return at + mask(at) * vec2(gust * .0030 + sin(uTime * .9 + at.x * 38.) * .0003, sin(uTime * .8 + at.x * 51.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // moonlight has one color
  light = mix(mix(light, dot(light, vec3(.25, .5, .25)) * vec3(.62, .92, 1.42), .8), light, uLight);
  // a leaf with the sun in it is never neon: the purest greens are calmed
  float pure = 1. - min(light.r, light.b) / max(light.g, 1e-4);
  light = mix(light, dot(light, vec3(.25, .6, .15)) * vec3(1.04, 1.03, .80), smoothstep(.55, 1., pure) * .42);
  // the shafts of light swell and fade as leaves move far overhead, each in its own time
  float deep = smoothstep(5., 34., far) * smoothstep(.85, .45, at.y);
  vec2 p = vec2(at.x * 1.3 + at.y * .5, at.y * .22);
  float shaft = noise(p * .8 + vec2(uTime * .0026, -uTime * .0005)) - .5;
  float mist = noise(at * vec2(.7, 1.1) - vec2(uTime * .0030, uTime * .0008)) - .5;
  light *= 1. + deep * (shaft * .75 + mist * .35);
  // patches of sun wander over the ferns
  float near = 1. - smoothstep(6., 18., far);
  float lit = smoothstep(.03, .30, dot(light, vec3(.33)) / mix(.12, 1., uLight));
  return light * (1. + near * lit * (noise(at * 1.4 + vec2(uTime * .0034, uTime * .0016)) - .5) * .7);
}
`;

export const load = loadPlate("fern-gully", { shader, drift: [0.03, 0.045, 0.015] });

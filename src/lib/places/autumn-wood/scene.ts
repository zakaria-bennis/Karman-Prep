/* A hollow deep in fallen leaves under wide gold crowns, by low sun or by the moon (scripts/dev/autumn-wood-scene.py). */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // only leaves move (scripts/dev/woods-leaves.py), those on the trees; what has fallen lies still
  float leaf = mask(at) * smoothstep(.66, .50, at.y);
  float gust = noise(vec2(uTime * .012, uTime * .004) + at * .3) - .5;
  return at + leaf * vec2(gust * .0036 + sin(uTime * .8 + at.x * 31. + at.y * 17.) * .00035,
                          sin(uTime * .7 + at.x * 43.) * .0003);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // moonlight has one color
  light = mix(mix(light, dot(light, vec3(.25, .5, .25)) * vec3(.62, .92, 1.42), .8), light, uLight);
  if (far > 50000.) return light;
  // the crowns move in the sun, so the patches of light on the ground wander, slowly
  float down = -dir.z / max(dir.y, .01);
  vec2 floor_ = dir.xy * min(uEye / max(down, .03), 60.) / 60.;
  float ground = smoothstep(.60, .74, at.y);
  float patches = noise(floor_ * .9 + vec2(uTime * .0019, uTime * .0008)) - .5
                + (noise(floor_ * 2.6 - vec2(uTime * .0031, uTime * .0012)) - .5) * .5;
  float bright = smoothstep(.02, .22, dot(light, vec3(.33)) / mix(.10, 1., uLight));
  light *= 1. + patches * ground * mix(.18, .5, bright);
  // thin warm air between the far trees comes and goes
  float haze = smoothstep(18., 110., far) * (.5 + (noise(at * vec2(.5, .3) + vec2(uTime * .0022, 0.)) - .5) * 1.6);
  return light + mix(vec3(.010, .016, .026), vec3(.105, .088, .060), uLight) * max(haze, 0.);
}
`;

export const load = loadPlate("autumn-wood", { shader, drift: [0.06, 0.09, 0.03] });

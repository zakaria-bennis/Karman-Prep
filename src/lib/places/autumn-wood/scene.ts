/* Maples and hornbeams over a hollow deep in fallen leaves, by low sun or by the moon (scripts/dev/autumn-wood-scene.py). */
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
  if (far > 50000.) return light;
  // the crowns move in the sun, so the patches of light on the ground wander, slowly
  float down = -dir.z / max(dir.y, .01);
  vec2 floor_ = dir.xy * min(uEye / max(down, .03), 60.) / 60.;
  float ground = smoothstep(.60, .74, at.y);
  float patches = noise(floor_ * .9 + vec2(uTime * .0019, uTime * .0008)) - .5
                + (noise(floor_ * 2.6 - vec2(uTime * .0031, uTime * .0012)) - .5) * .5;
  float bright = smoothstep(.02, .22, dot(light, vec3(.33)) / mix(.10, 1., uLight));
  light *= 1. + patches * ground * mix(.18, .5, bright);
  return airlight(light, dir, far, 9000., mix(vec3(.004, .006, .010), vec3(.50, .47, .42), uLight));
}
`;

export const load = loadPlate("autumn-wood", { shader, drift: [0.06, 0.09, 0.03] });

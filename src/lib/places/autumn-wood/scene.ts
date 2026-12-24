/* Maples and hornbeams over a hollow deep in fallen leaves, by low sun or by the moon (scripts/dev/autumn-wood-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at) * smoothstep(.66, .50, at.y));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // a little haze only where the sun comes in, breathing as the crowns move; and now and then a leaf comes down
  float deep = smoothstep(8., 60., min(far, 160.));
  float shaft = beams(at, vec2(-.12, -.45));
  light += mix(vec3(.0070, .0095, .0135), vec3(.26, .20, .11), uLight) * deep * (shaft * .34 + wandering(dir, min(far, 160.)) * .20);
  light = calm(opened(wander(light, at, dir, .60, .5) * mix(1., 1.16, uLight), 2.2), .55, .60);
  light = glare(light, at, vec2(0., 0.), vec3(.45, .36, .23) * (.55 + .45 * shaft));
  light = falling(light, at, min(far, 160.), mix(vec3(.030, .032, .030), vec3(.72, .40, .06), uLight),
                  mix(vec3(.016, .014, .014), vec3(.55, .13, .03), uLight), .075, .15, 1.1);
  light += motes(at, far) * smoothstep(.10, .50, shaft) * mix(vec3(.020, .026, .034), vec3(.80, .62, .34), uLight);
  return damp(light, dir, far, vec3(.004, .006, .010), vec3(.50, .47, .42));
}
`;

export const load = loadPlate("autumn-wood", {
  shader: WOODS + shader,
  drift: [0.06, 0.09, 0.03],
});

/* Wind: light, 3 m/s, to where the clouds go. Ghost gums and spinifex on the red sand of central Australia (scripts/dev/ghost-gums-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// how much a point is one of the thin leaves: dark against the sky, and never the white wood
float leaf(vec2 at) {
  vec3 c = textureLod(uDay, at, 0.).rgb;
  return smoothstep(.50, .34, dot(c, vec3(.3, .5, .2))) * smoothstep(.10, -.02, c.b - c.g);
}
vec2 stir(vec2 at, float far) {
  if (look(at).z > .015) { // the leaves hang on threads and turn in the least wind; the limbs stand
    if (far > 400.) return at;
    float gust = noise(vec2(at.x * .8 - windward() * uTime * .03, uTime * .006)) - .3;
    float beat = sin(uTime * 2.6 + at.x * 230. + at.y * 170.) + .7 * sin(uTime * 4.1 + at.x * 410. - at.y * 120.);
    return at + leaf(at) * vec2(.00045, .00020) * beat * (.6 + 2. * gust);
  }
  return mix(at, breeze(at, far, 60.), standing(at) * .8);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 8.) * mix(.08, .26, uLight) * smoothstep(20., 160., far);
  return desertAir(light, at, dir, 90000.);
}
`;

export const load = loadPlate("ghost-gums", { shader, drift: [0.1, 0.09, 0.04] });

/* A sheltered lagoon with a curved sand shore: clear and shallow by day, and at night the living light in the water,
 * only where it is stirred (scripts/dev/glow-lagoon-scene.py). The water and its light are a rendered film
 * (lib/places/loop.ts); here are the breath of the night air, the shore trees and the sparks left on the sand. */
import { STARS } from "@/lib/places/coasts";
import { loadPlate } from "@/lib/places/plate";

const shader =
  STARS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the shore trees on the right lean a little when a breeze passes
  float trees = smoothstep(18., 30., far) * smoothstep(160., 60., far) * (1. - mask(at)) * smoothstep(.62, .80, at.x)
              * smoothstep(.50, .40, at.y);
  float gust = noise(vec2(uTime * .017 - at.x * .3, uTime * .005)) - .5;
  return at + trees * vec2(gust * .0016 + sin(uTime * 1.2 + at.x * 60.) * .00025, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float night = 1. - uLight, water = mask(at);
  // each spark on the wet sand brightens and dims in its own time
  float spot = smoothstep(.04, .14, light.b - light.r) * (1. - water) * smoothstep(.72, .76, at.y);
  float own = noise(floor(at * vec2(420., 260.)) * vec2(.137, .311) + uTime * .012);
  light *= 1. + (own - .5) * 1.3 * spot * night;
  // the wave throws a little of its light onto the wet sand just below it
  if (at.y > .70 && night > .01) {
    float thrown = 0.;
    for (int i = 1; i < 9; i++) {
      // spread wider the further it falls, as light does
      float wide = float(i) * .0060;
      vec3 up = (texture(uNight, at - vec2(wide, float(i) * .0095)).rgb + texture(uNight, at - vec2(-wide, float(i) * .0095)).rgb
        + texture(uNight, at - vec2(wide * .4, float(i) * .0095 + .004)).rgb) / 3.;
      thrown += max(up.b * up.b - up.r * up.r - .05, 0.) * (1. - float(i) / 9.);
    }
    light += vec3(.003, .022, .056) * thrown * (1. - .55 * water) * night;
  }
  if (far > 40000.) return light + stars(dir) * night * .8;
  float drift = noise(vec2(at.x * .6 + uTime * .0012, .3 + log(far) * .25 - uTime * .0005));
  float haze = 1. - exp(-far * mix(.00028, .00020, uLight) * (.4 + 1.2 * drift));
  return mix(light, mix(vec3(.020, .032, .058), vec3(.58, .70, .84), uLight), haze);
}
`;

export const load = loadPlate("glow-lagoon", { shader, drift: [0.09, 0.08, 0.03] });

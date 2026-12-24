/* Wind: light, 2 m/s, to where the clouds go. Palms round a pool between two dunes: wind in their leaves and on the water (scripts/dev/palm-oasis-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
const float LEVEL = -3.8; // the top of the water, below the eye
bool onWater(vec3 dir, float far) { return abs(dir.z / length(dir.xy) * far - LEVEL) < .05 * far * .08 + .06; }
vec2 stir(vec2 at, float far) {
  vec3 dir = look(at);
  if (far < 420. && onWater(dir, far)) { // ripples run over still water and break up what it mirrors, most of all upward
    vec2 p = dir.xy / dir.y * far;
    float w = windward();
    vec2 run = vec2(p.x - w * uTime * .55, p.y * .6);
    float a = noise(run * .11) - .5, b = noise(run * .31 + vec2(w * uTime * .02, .3)) - .5, c = noise(run * .83 + .7) - .5;
    float gust = smoothstep(.36, .66, noise(vec2(p.x - w * uTime * .8, p.y) * .013)); // calm here, ruffled there
    float up = (a * .5 + b * .8 * smoothstep(160., 40., far) + c * .7 * smoothstep(60., 15., far)) * mix(.35, 1.4, gust);
    for (float much = .020; much > .002; much *= .5) {
      vec2 q = at + vec2(b * .15, up) * much;
      if (onWater(look(q), soft(q))) return q;
    }
    return at;
  }
  return mix(at, breeze(at, far, 120.), leafy(at));
}
// the oil lamps among the palms: across, up, and how large one looks; flames are never quite still
vec3 lamp(vec2 at, vec3 one, float k) {
  float d = length((at - one.xy) * vec2(1.6, 1.)) / one.z;
  float flame = .92 + .08 * sin(uTime * 5.3 + k * 2.1) * sin(uTime * 2.9 + k * 4.7);
  return vec3(1., .47, .13) * flame * (.30 / (1. + d * d * 14.) + .05 * exp(-d * .9));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .5);
  light *= 1. - land * shadows(p, 9.) * mix(.14, .24, uLight) * smoothstep(40., 160., far);
  light = desertAir(light, at, dir, 60000.);
  if (uLight < 1. && at.y > .5 && at.y < .8) {
    vec3 glow = lamp(at, vec3(.1099, .6706, .035), 0.) + lamp(at, vec3(.2846, .6234, .022), 1.) + lamp(at, vec3(.3021, .6269, .026), 2.)
              + lamp(at, vec3(.6250, .6215, .016), 3.) + lamp(at, vec3(.7369, .6126, .018), 4.) + lamp(at, vec3(.5353, .6058, .014), 5.)
              + lamp(at, vec3(.8081, .6212, .020), 6.);
    light += glow * .5 * (1. - uLight);
  }
  return light;
}
`;

export const load = loadPlate("palm-oasis", { shader, drift: [0.06, 0.06, 0.03] });

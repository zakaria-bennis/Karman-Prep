/* Lake Pukaku in the season of the lupins, by day and under the southern lights (scripts/dev/lake-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { WATER } from "./water";

const shader =
  WATER +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the wind goes through the lupins: tips move, roots stay
  float close = smoothstep(26., 9., far) * (1. - mask(at)) * smoothstep(.72, .80, at.y) * smoothstep(.12, .30, abs(at.x - .45));
  float gust = noise(vec2(at.x * .6 - uTime * .021, uTime * .006)) - .45;
  vec2 lean = vec2(gust * .0030 + sin(uTime * 1.9 + at.x * 80. + at.y * 35.) * .00030, 0.) * close;
  return at + lean + ripple(at, 3.4, .0065);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the lights breathe; only what is green follows
  float green = smoothstep(.0, .25, (light.g - light.b) / (light.g + light.b + .004)) * step(50000., far);
  float swell = along(at.x * .31 + uTime * .0012, .0021) * 1.5 + along(at.x * 1.3 - uTime * .0019, .0043) * .8;
  light *= 1. + swell * green * (1. - uLight);
  if (far > 50000.) return light;
  float water = mask(at);
  if (water > .5) far = reach(at);
  // the green light lies in the water under it, broken by the waves
  float under = exp(-pow((at.x - .20) / .19, 2.)) * smoothstep(1.02, .58, at.y) + .35 * exp(-pow((at.x - .42) / .16, 2.)) * smoothstep(.80, .58, at.y);
  light += vec3(.0045, .0190, .0095) * under * water * (1. - uLight) * (1. + 1.6 * along(at.x * .31 + uTime * .0012, .0021));
  light = alive(light, at, 3.4, .021);
  // the camera's full colours would turn dry grass to lime, and the lupins' night to neon
  float grey = dot(light, vec3(.2126, .7152, .0722)), land = (1. - water) * smoothstep(60., 1500., far);
  light = mix(light, mix(vec3(grey), light, .62) * mix(vec3(1.), vec3(1.07, .97, .96), uLight * smoothstep(.75, .35, grey)), land);
  light = mix(light, vec3(grey), .45 * (1. - uLight) * (1. - water) * (1. - land));
  return airlight(light, dir, far, 100000., mix(vec3(.010, .013, .019), vec3(.30, .38, .50), uLight));
}
`;

export const load = loadPlate("lake", { shader, drift: [0.16, 0.1, 0.05] });

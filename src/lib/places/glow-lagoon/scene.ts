/* A bay with a curved sand shore, on a clear late morning and by night (scripts/dev/glow-lagoon-scene.py). The waves are
 * real, filmed, up to where they run out on our own sand, and by night the living light wakes where that same water
 * breaks (scripts/dev/glow-lagoon-film.py; lib/places/loop.ts plays it). Here are the breeze in the shore trees, the
 * shadows of clouds and the sea air. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the trees on the bank lean a little when a breeze passes
  float trees = smoothstep(26., 40., far) * smoothstep(200., 80., far) * (1. - mask(at)) * smoothstep(.60, .74, at.x)
              * smoothstep(.47, .40, at.y);
  float gust = noise(vec2(uTime * .017 + at.x * .3, uTime * .005)) - .5;
  return at + trees * vec2(gust * .0016 + sin(uTime * 1.2 + at.x * 60.) * .00025, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 40000.) return light;
  float drift = noise(vec2(at.x * .6 + uTime * .0012, .3 + log(far) * .25 - uTime * .0005));
  light = airlight(light, dir, min(far, 9000.), mix(34000., 26000., drift), mix(vec3(.012, .020, .032), vec3(.42, .56, .72), uLight));
  // the shadows of small clouds pass over the wood
  float shade = smoothstep(.46, .68, noise(dir.xy * far / 900. + vec2(uTime * .0042, uTime * .0015)));
  light *= (1. - .30 * shade * uLight * (1. - mask(at)) * smoothstep(40., 160., far));
  // the camera's full colours would make this pale sand orange and this water neon
  float grey = dot(light, vec3(.2126, .7152, .0722)), warm = smoothstep(-.1, .35, (light.r - light.b) / (light.r + light.b + .001));
  float low = smoothstep(.40, .42, at.y);
  return mix(vec3(grey), light, mix(1., mix(mix(1., .74, uLight), mix(.45, .42, uLight), warm), low));
}
`;

export const load = loadPlate("glow-lagoon", { shader, drift: [0.09, 0.08, 0.03] });

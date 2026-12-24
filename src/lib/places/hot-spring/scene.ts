/* Wind: light, 1.5 m/s, to where the clouds go. A hot spring in rings of colour, its steam drifting off with the morning wind (scripts/dev/hot-spring-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
const vec3 POOL = vec3(-2., 282., -69.); // from the eye, in metres: right, ahead, up
// how thick the steam is at a point: it leaves the water in sheets, thins as it climbs and leans with the wind
float steam(vec3 p) {
  vec3 q = p - POOL;
  float up = q.z;
  if (up < 0. || up > 42.) return 0.;
  q.x -= windward() * up * .9;
  float over = 1. - smoothstep(30., 62. + up * .5, length(q.xy * vec2(1., .95)));
  if (over <= 0.) return 0.;
  vec2 way = vec2(q.x - windward() * uTime * 1.5, q.y + up * .7 - uTime * .35);
  float big = noise(way * .0095 + vec2(0., up * .007 - uTime * .005));
  float fine = noise(way * .031 + vec2(uTime * .008, -up * .03));
  float thick = smoothstep(.40, .82, big * .68 + fine * .36);
  return over * thick * exp(-up / 13.);
}
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .4);
  light *= 1. - land * shadows(p, 7.) * mix(.12, .20, uLight);
  light = desertAir(light, at, dir, 70000.);
  // the view passes through the steam in ten steps, from where it enters the layer above the water
  float down = min(dir.z, -.02);
  float a = max((POOL.z + 42.) / down, 170.), b = min(min((POOL.z) / down, far), 420.);
  if (b <= a) return light;
  float step_ = (b - a) / 10., clear = 1., shake = fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5);
  for (int i = 0; i < 10; i++) clear *= exp(-steam(dir * (a + (float(i) + shake) * step_)) * step_ * .030);
  vec3 white = mix(vec3(.050, .062, .082), vec3(.92, .95, 1.), uLight);
  return mix(white, light, clear);
}
`;

export const load = loadPlate("hot-spring", { shader, drift: [0.2, 0.2, 0.1] });

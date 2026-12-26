/* The delta of the Betsiboka, Madagascar, from 4000 m (scripts/dev/red-delta-scene.py).
   Wind: 8 m/s at the height of the clouds, to the left, light on the water. Low clouds sail between the camera and the land and by
   day drop their shadows where the sun puts them; the river creeps toward the bay, every arm its own way (mirror.webp holds
   the current, red-delta-maps.py), and the last sun glitters only under itself. Nothing on land stirs: no leaf is seen from here. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

/** The low clouds, the farthest first: metres to the right at the start, metres ahead, size (1: 1500 m of picture), which of the
 *  eight in front.webp. They stand in loose flocks, as over real shores, and leave the river's fork open. */
const FLOCK: [number, number, number, number][] = [
  [-21000, 62000, 2.2, 3],
  [-9000, 57000, 1.9, 0],
  [3500, 54000, 2.1, 5],
  [17500, 51000, 2.3, 2],
  [23500, 47000, 1.7, 6],
  [-16500, 43000, 1.9, 7],
  [-13200, 40500, 1.4, 1],
  [9000, 38000, 1.6, 4],
  [13800, 35500, 2.0, 0],
  [-14800, 31000, 1.5, 5],
  [-3500, 29000, 1.0, 6],
  [11500, 25500, 1.5, 3],
  [8900, 23600, 0.9, 1],
  [-10900, 21500, 1.3, 2],
  [-8200, 20200, 0.8, 4],
  [6900, 15400, 1.05, 7],
  [-6600, 12600, 0.95, 0],
  [5050, 10300, 0.8, 5],
];

const shader = /* glsl */ `
${HEIGHTS}
#define FLOCK ${FLOCK.length}
const vec4 flock[FLOCK] = vec4[FLOCK](${FLOCK.map((c) => `vec4(${c.map((n) => n.toFixed(2)).join(", ")})`).join(", ")});
const float FOOT = 1250., SPAN = 1500.; // metres: how high the clouds stand, and how much of the world one picture of them shows
vec2 stir(vec2 at, float far) { return at; }
/** The true way to the sea's level, over a round Earth: the kept distances end at 50 km. */
float reach(vec3 dir) {
  float flat_ = max(length(dir.xy), .001), down = -dir.z / flat_;
  return min(7.45e6 * (down - sqrt(max(down * down - 4. * uEye / 14.9e6, 0.))), 230000.) / flat_;
}
/** Where a cloud is now, metres to the right: once out of sight it comes in again at the other side. */
float sailed(vec4 c) {
  float side = c.y * .62 + 1500.;
  return mod(c.x + DOWNWIND * 8. * uTime + side, 2. * side) - side;
}
/** How much of the sun the low clouds take from a spot on the ground. */
float shaded(vec2 p) {
  float dark = 0., ragged = noise(p / 2600.) * .6 + noise(p / 760. + .4) * .4 - .5;
  for (int i = 0; i < FLOCK; i++) {
    vec4 c = flock[i];
    vec2 d = (p - vec2(sailed(c), c.y) - FOOT * 1.19 * vec2(-.951, .309)) / (c.z * vec2(430., 300.));
    dark = max(dark, smoothstep(1.25, .72, length(d) + ragged * 1.5));
  }
  return dark;
}
/** Low clouds over what lies behind them. */
vec3 sailing(vec3 behind, vec3 dir, vec3 air) {
  vec3 eye = uCam + vec3(0., 0., uEye);
  float up = atan(dir.z, length(dir.xy));
  for (int i = 0; i < FLOCK; i++) {
    vec4 c = flock[i];
    vec3 to = vec3(sailed(c), c.y, FOOT - c.y * c.y / 14.9e6 + 100. * c.z) - eye;
    float way = length(to.xy), size = SPAN * c.z;
    vec2 q = vec2((dir.x / dir.y * to.y - to.x) / size + .5, .5 - (up - atan(to.z, way)) * length(to) / size * 2.);
    if (q != clamp(q, .004, .996)) continue;
    vec2 tile = (vec2(mod(c.w, 4.), floor(c.w / 4.)) + q) * vec2(.25, 1. / 6.);
    float cover = texture(uFront, tile + vec2(0., 2. / 3.)).g;
    if (cover < .004) continue;
    vec3 a = texture(uFront, tile).rgb, b = texture(uFront, tile + vec2(0., 1. / 3.)).rgb;
    vec3 cloud = mix(b * b * 3. * .34, a * a * 3. * .62, uLight);
    behind = mix(behind, airlight(cloud, dir, length(to) * .42, 90000., air), cover);
  }
  return behind;
}
/** Streaks on the river, drawn out along its own way and carried by it: they set out anew every 50 seconds, half of them at a time. */
float streaks(vec2 p, vec2 way) {
  float sum = 0., fast = length(way);
  vec2 along = way / max(fast, .02) * 46.;
  for (int k = 0; k < 2; k++) {
    float age = fract(uTime / 50. + float(k) * .5), v = 0.;
    vec2 q = p - way * 1.9 * (age - .5) * 50. + float(k) * 317.;
    for (int i = -2; i < 3; i++) v += noise((q + along * float(i)) / 1500.) * .5 + noise((q + along * float(i)) / 610.) * .5;
    sum += (v / 5. - .5) * (1. - abs(age * 2. - 1.));
  }
  return sum;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 air = mix(vec3(.30, .17, .13), vec3(.43, .52, .58), uLight);
  if (isSky(far) > .5) return light;
  float way = reach(dir);
  vec2 p = dir.xy * way + uCam.xy;
  float wet = mask(at), near = smoothstep(34000., 9000., way);
  if (wet > .01) {
    vec2 run = texture(uMirror, at).gb * 2. - 1.;
    light *= 1. + wet * near * streaks(p, run) * mix(.9, 1.1, uLight);
    // breaths of wind go over the water: ruffled it shows less of the sky, smooth it shines
    vec2 gone = vec2(DOWNWIND * 5. * uTime, 1.4 * uTime);
    float breath = noise((p - gone) / vec2(9000., 5200.)) * .55 + noise((p - gone * 1.15) / vec2(3300., 1900.)) * .45 - .5;
    light *= 1. + wet * mix(1.0, .55, uLight) * breath * smoothstep(60000., 12000., way);
    // glitter: under the sun alone, 9 degrees left of the middle
    float off = degrees(atan(dir.x, dir.y)) + 9., path = exp(-off * off / 60.) * (1. - uLight) * wet;
    if (path > .02) {
      vec2 cell = gl_FragCoord.xy / 260.;
      float spark = noise(cell + vec2(uTime * .021, 0.)) * noise(cell * 1.31 - vec2(uTime * .017, .3));
      light *= 1. + path * smoothstep(.30, .52, spark) * .8;
    }
  }
  if (uLight > 0.) light *= 1. - uLight * .58 * shaded(p) * smoothstep(90000., 40000., way);
  // most of the air lies below 2000 m: the look down passes through less of it than the way is long
  light = airlight(light, dir, way * .42, 105000., air);
  return sailing(light, dir, air);
}
`;

export const load = loadPlate("red-delta", { shader, drift: [70, 45, 16] });

/* The delta of the Betsiboka, Madagascar, from 4000 m (scripts/dev/red-delta-scene.py).
   Wind: 11 m/s at the height of the clouds, to the left, light on the water. Low clouds sail between the camera and the land and by
   day drop their shadows where the sun puts them; the river creeps toward the bay, every arm its own way (mirror.webp holds
   the current, red-delta-maps.py), and the last sun glitters only under itself. Nothing on land stirs: no leaf is seen from here. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

/** The low clouds, the farthest first: metres to the right at the start, metres ahead, size (1: 1500 m of picture), which of the
 *  eight in front.webp. They stand in banks, one leaning on the next, as clouds do over warm land, and leave the river's fork open. */
const FLOCK: [number, number, number, number][] = [
  [-31500, 72000, 3.0, 6],
  [-27500, 70500, 2.4, 0],
  [28500, 66000, 3.2, 5],
  [25000, 64500, 2.2, 7],
  [22000, 63500, 1.3, 1],
  [-25300, 56000, 2.8, 4],
  [-22700, 54500, 1.9, 2],
  [21000, 47000, 3.0, 3],
  [18900, 46000, 2.2, 0],
  [17000, 45200, 1.2, 6],
  [-17300, 37500, 2.4, 1],
  [-15700, 36600, 1.4, 7],
  [12600, 27500, 2.6, 2],
  [11000, 26900, 1.7, 5],
  [9900, 26400, 0.9, 6],
  [7500, 16200, 1.9, 0],
  [6400, 15700, 1.1, 3],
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
  return mod(c.x + DOWNWIND * 11. * uTime + side, 2. * side) - side;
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
/** The softer shade of clouds that stand far higher than the camera and go twice as fast, 0 to 1. */
float veiled(vec2 p) {
  vec2 gone = vec2(DOWNWIND * 16. * uTime, 3. * uTime);
  float v = noise((p - gone) / vec2(15000., 11000.)) * .5 + noise((p - gone * 1.1) / vec2(6100., 4700.) + .3) * .32 + noise((p - gone * 1.2) / vec2(2500., 2100.) + .7) * .18;
  return smoothstep(.40, .62, v);
}
/** How much a cloud hides at a place in its picture: whole within, and round it the thin torn mist every real one has. */
float covers(vec2 tile, vec2 q, vec2 world) {
  float core = texture(uFront, tile).g, thin = 0.;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7854 + .4;
    vec2 by = vec2(cos(a), sin(a) * 1.4) * (i % 2 == 0 ? .020 : .042);
    vec2 to = clamp(q + by, .01, .99) - q;
    thin += texture(uFront, tile + to * vec2(.25, 1. / 6.)).g / 8.;
  }
  float torn = noise(world * 1.9) * .6 + noise(world * 4.7) * .4;
  return clamp(mix(core, thin, .45) * smoothstep(.0, .55, thin + (torn - .45) * .7) + thin * (1. - core) * smoothstep(.35, .75, torn) * .35, 0., 1.);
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
    float cover = covers(tile + vec2(0., 2. / 3.), q, q + c.w * .37);
    if (cover < .004) continue;
    vec3 a = texture(uFront, tile).rgb, b = texture(uFront, tile + vec2(0., 1. / 3.)).rgb;
    a = mix(a, vec3(dot(a, vec3(.3, .4, .3))) * vec3(.98, 1., 1.03), .75); // the camera makes much of the sun's little yellow
    vec3 cloud = mix(mix(b * b, vec3(dot(b * b, vec3(.3, .5, .2))), .3) * 3. * .5 * vec3(1.24, 1., .87), a * a * 3. * .92, uLight);
    cloud = airlight(cloud, dir, length(to) * mix(.75, .70, uLight), 140000., mix(vec3(.42, .27, .21), vec3(.82, .87, .92), uLight));
    behind = mix(behind, cloud, cover);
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
/** An evening one can read by: what glows is held back, and keeps its colour. */
vec3 held(vec3 light) { return light / (1. + (1. - uLight) * 1.1 * dot(light, vec3(.3, .5, .2))); }
vec3 seen(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 air = mix(vec3(.30, .17, .13), vec3(.50, .56, .59), uLight);
  // where sea and sky meet, 226 km off, both are lost in the same bright air: no camera sees a line there
  vec3 low = mix(vec3(.70, .40, .17), vec3(.80, .86, .88), uLight);
  if (isSky(far) > .5) {
    light = mix(light, low * mix(vec3(1.5, 1.42, 1.3), vec3(1.), uLight), exp(-max(dir.z + .034, 0.) * mix(75., 48., uLight)) * .98);
    return dir.z < .01 ? sailing(light, dir, air) : light;
  }
  float way = reach(dir);
  vec2 p = dir.xy * way + uCam.xy;
  float wet = mask(at), near = smoothstep(34000., 9000., way);
  if (wet > .01) {
    vec2 run = texture(uMirror, at).gb * 2. - 1.;
    light *= 1. + wet * near * streaks(p, run) * mix(.6, .9, uLight);
    // breaths of wind go over the water: ruffled it shows less of the sky, smooth it shines
    vec2 gone = vec2(DOWNWIND * 6. * uTime, 2. * uTime);
    float breath = noise((p - gone) / vec2(9000., 6400.)) * .32 + noise((p - gone * vec2(1.1, -1.5)) / vec2(3300., 2500.)) * .32 + noise((p - gone * vec2(.6, 2.4)) / vec2(1500., 1150.)) * .36 - .5;
    light *= 1. + wet * mix(2.5, .8, uLight) * breath * smoothstep(90000., 16000., way);
    // and by day the silty river takes a pale sheen of sky where the wind has smoothed it
    light += wet * uLight * smoothstep(-.05, .22, breath) * smoothstep(60000., 12000., way) * vec3(.016, .021, .024);
    light = mix(light, max(mix(vec3(dot(light, vec3(.3, .5, .2))), light, 1.25), 0.), wet * (1. - uLight));
    // glitter: under the sun alone, 9 degrees left of the middle
    float off = degrees(atan(dir.x, dir.y)) + 9., path = exp(-off * off / 60.) * (1. - uLight) * wet;
    if (path > .02) {
      // single waves, far finer than a dot: only their coming and going shows
      vec2 cell = floor(gl_FragCoord.xy / 1.6);
      float one = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5), two = fract(one * 91.7);
      light *= 1. + path * near * (smoothstep(.55, 1., sin(uTime * (.8 + one * 1.4) + two * 6.283)) * .15 - .03);
    }
  }
  // after the sun the land keeps little of its red: what lights it is the blue overhead
  light = mix(light, dot(light, vec3(.3, .5, .2)) * vec3(.86, .92, 1.04), (1. - uLight) * (1. - wet) * .5 * smoothstep(70000., 55000., way));
  light *= 1.09 - mix(.30, .37, uLight) * veiled(p) * smoothstep(120000., 40000., way);
  // leaves in the sun are yellow green, and the air over them is not that blue
  light *= mix(vec3(1.), mix(vec3(1.06, 1.09, 1.04), vec3(1.26, 1.16, .84), smoothstep(.95, 1.3, light.g / max(light.r, .001))), uLight * (1. - wet) * smoothstep(60000., 15000., way));
  light *= mix(1., 1.10, uLight * wet);
  if (uLight > 0.) light *= 1. - uLight * .58 * shaded(p) * smoothstep(90000., 40000., way);
  // most of the air lies below 2000 m: the look down passes through less of it than the way is long
  // and the bay is green with the earth in it, however blue the sky it mirrors
  float red = smoothstep(.0, .10, light.r - light.g), green = smoothstep(-.01, .04, light.b - light.r);
  vec3 earth = mix(light, vec3(dot(light, vec3(.3, .5, .2))), mix(.10, .24, red)) * mix(vec3(.90, .93, .70), vec3(.80, .75, .66), red); // rust, no orange
  vec3 bay = mix(light, vec3(dot(light, vec3(.3, .5, .2))), .22) * vec3(.94, 1.01, .88);
  light = mix(light, mix(earth, bay, green), uLight * wet);
  light = airlight(light, dir, way * .42, 140000., air);
  light = mix(light, low, smoothstep(75000., 215000., way) * .98);
  return sailing(light, dir, air);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) { return held(seen(light, at, dir, far)); }
`;

export const load = loadPlate("red-delta", { shader, drift: [70, 45, 16] });

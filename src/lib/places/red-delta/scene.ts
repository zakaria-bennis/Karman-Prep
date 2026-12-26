/* The delta of the Betsiboka, Madagascar, from 4000 m (scripts/dev/red-delta-scene.py).
   Wind: 16 m/s at the height of the clouds, to the left, light on the water. The clouds stand higher than the camera: what one sees of
   them here is their soft shade going over land and water. The river creeps toward the bay, every arm its own way (mirror.webp holds
   the current, red-delta-maps.py), with small waves running along it. Nothing on land stirs: no leaf is seen from here. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${HEIGHTS}
const vec3 GREY = vec3(.3, .5, .2);
vec2 stir(vec2 at, float far) { return at; }
/** The true way to the sea's level, over a round Earth: the kept distances end at 50 km. */
float reach(vec3 dir) {
  float flat_ = max(length(dir.xy), .001), down = -dir.z / flat_;
  return min(7.45e6 * (down - sqrt(max(down * down - 4. * uEye / 14.9e6, 0.))), 230000.) / flat_;
}
/** The soft shade of the clouds overhead, 0 to 1: great ones, with ragged sides. */
float shade(vec2 p, float ragged) {
  vec2 gone = vec2(DOWNWIND * 16. * uTime, 3. * uTime);
  float v = noise((p - gone) / vec2(15000., 11000.)) * .48 + noise((p - gone * 1.1) / vec2(6100., 4700.) + .3) * .32 + noise((p - gone * 1.2) / vec2(2500., 2100.) + .7) * .20 * ragged + .10 * (1. - ragged);
  return smoothstep(.40, .60, v);
}
/** What the river carries, drawn out along its own way and moving with it at "fast" m/s: sets out anew every "lasts" seconds, half of it at a time. */
float carried(vec2 p, vec2 way, float fast, float lasts, float size, float long_) {
  float sum = 0.;
  vec2 along = way / max(length(way), .02) * long_;
  for (int k = 0; k < 2; k++) {
    float age = fract(uTime / lasts + float(k) * .5), v = 0.;
    vec2 q = p - way * fast * (age - .5) * lasts + float(k) * 317.;
    for (int i = -3; i < 4; i++) v += noise((q + along * float(i)) / size) * .5 + noise((q + along * (float(i) + .4)) / size * 1.4) * .5;
    sum += (v / 7. - .5) * (1. - abs(age * 2. - 1.));
  }
  return sum;
}
/** The land after the sun has gone: its own green and every crown, as the day shows them, by the light of the sky alone. */
vec3 dusk(vec3 drawn, vec2 at, vec3 dir, float way) {
  vec3 day = texture(uDay, at).rgb;
  day *= day * uTopDay;
  float level = dot(day, GREY);
  // flatter than under the sun, for light comes from everywhere; and more of it from the side that still glows
  vec3 own = day * pow(max(level, .004) / .10, -.22) * mix(vec3(1.), vec3(.86, 1.10, .92), .6);
  float side = degrees(atan(dir.x, dir.y)) + 9.;
  vec3 sky = mix(vec3(.30, .31, .36), vec3(.50, .36, .27), exp(-side * side / 700.) * .75);
  return mix(drawn, own * sky * 1.35, .85);
}
/** An evening one can read by: what glows is held back, and keeps its colour. */
vec3 held(vec3 light) { return light / (1. + (1. - uLight) * 1.1 * dot(light, GREY)); }
vec3 seen(vec3 light, vec2 at, vec3 dir, float far) {
  // where sea and sky meet, 226 km off, both are lost in the same bright air: no camera sees a line there
  vec3 low = mix(vec3(.70, .40, .17), vec3(.80, .86, .88), uLight);
  if (isSky(far) > .5) return mix(light, low * mix(vec3(1.5, 1.42, 1.3), vec3(1.), uLight), exp(-max(dir.z + .034, 0.) * mix(75., 48., uLight)) * .98);
  float way = reach(dir);
  vec2 p = dir.xy * way + uCam.xy;
  float wet = smoothstep(.15, .85, mask(at)), near = smoothstep(30000., 9000., way);
  if (uLight < 1.) light = mix(light, dusk(light, at, dir, way), (1. - uLight) * (1. - wet) * smoothstep(75000., 50000., way));
  if (wet > .01) {
    vec2 run = texture(uMirror, at).rg * 2. - 1.;
    // the earth in the water, at the river's own pace, and small waves before the wind, quicker and finer
    float slow = carried(p, run, 1.9, 50., 1700., 170.), quick = carried(p + 911., run, 4.5, 26., 950., 130.);
    light *= 1. + wet * near * (slow * mix(1.0, 1.1, uLight) + quick * mix(1.5, .9, uLight));
    // by day a sheen of sky lies on it, the more the flatter one looks
    light += wet * uLight * vec3(.050, .062, .070) * smoothstep(.52, .16, -dir.z) * (.7 + 1.2 * quick * near);
    // in the evening it keeps the sky's glow far off and under the bright part of the sky, and is quiet and deep near us
    float side = degrees(atan(dir.x, dir.y)) + 9., glow = exp(-side * side / 420.);
    vec3 rich = max(mix(vec3(dot(light, GREY)), light, 1.25), 0.);
    light = mix(light, rich * vec3(1.07, .99, .90) * mix(.82 + .22 * glow, 1.02 + .20 * glow, smoothstep(7000., 34000., way)), wet * (1. - uLight));
  }
  light *= mix(1.20, 1.13, uLight) - mix(.46, .49, uLight) * mix(1., .85, wet) * shade(p, 1. - wet) * smoothstep(120000., 40000., way);
  // leaves in the sun are yellow green, and the air over them is not that blue
  vec3 leaf = mix(vec3(1.06, 1.09, 1.04), vec3(1.26, 1.16, .84), smoothstep(.95, 1.3, light.g / max(light.r, .001)));
  light *= mix(vec3(1.), leaf, uLight * (1. - wet) * smoothstep(60000., 15000., way));
  // rust, no orange; and the bay is green with the earth in it, however blue the sky it mirrors
  float red = smoothstep(.0, .10, light.r - light.g), green = smoothstep(-.01, .04, light.b - light.r);
  vec3 earth = mix(light, vec3(dot(light, GREY)), mix(.10, .24, red)) * mix(vec3(.90, .93, .70), vec3(.79, .71, .65), red);
  vec3 bay = mix(light, vec3(dot(light, GREY)), .22) * vec3(.94, 1.01, .88);
  light = mix(light, mix(earth, bay, green) * 1.10, uLight * wet);
  // most of the air lies below 2000 m: the look down passes through less of it than the way is long
  vec3 air = mix(vec3(.30, .19, .16), vec3(.50, .56, .59), uLight);
  light = airlight(light, dir, way * mix(.62, .42, uLight), 140000., air);
  return mix(light, low, smoothstep(75000., 215000., way) * .98);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) { return held(seen(light, at, dir, far)); }
`;

export const load = loadPlate("red-delta", { shader, drift: [70, 45, 16] });

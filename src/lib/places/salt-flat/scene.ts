/* Wind: none but a breath now and then, to the left, where the high clouds go. A salt flat under a finger's depth of water: the evening sky twice, its clouds sailing in both (salt-flat-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
vec2 stir(vec2 at, float far) { return at; }
// a breath of wind on water a finger deep: it only leans the mirror, more where one looks down on it
vec2 leaning(vec2 p, float far) {
  float a = noise(p * .011 + vec2(uTime * .006, uTime * .002)), b = noise(p * .034 - vec2(uTime * .011, uTime * .004));
  float gust = smoothstep(.35, .8, noise(p * .0021 + vec2(uTime * .0011, 0.)));
  return vec2(a - .5, b - .5) * (.15 + gust) * .016 / (1. + far * .012);
}
// where the breeze ruffles it the mirror dulls, in long patches that wander off to the left: 1 is still water
float ruffled(vec2 p, float far) {
  vec2 q = vec2(p.x + uTime * 1.3, p.y);
  float n = noise(q * vec2(.05, .022)) * .6 + noise(q * vec2(.013, .006) + 7.) * .4;
  return 1. - smoothstep(.42, .68, n) * mix(.24, .13, uLight) * smoothstep(3., 14., far);
}
// dusky air before the hills, the same above the water as in it
vec3 dusk(vec3 light, vec3 dir, float far) {
  vec3 glow = mix(vec3(.022, .030, .045), vec3(.25, .185, .185), uLight);
  light = airlight(light, dir, far, 260000., glow);
  return mix(light, glow * 1.5, .5 * exp(-abs(dir.z) / .0045)); // thickest where the plain ends, so no line is drawn there
}
// a point above the horizon by day, as it is before anything moves; the hills with their air
vec3 above(vec3 light, vec2 at, vec3 dir) {
  float share, d = exact(at, share), hill = share * step(3000., d) * (1. - step(97000., d));
  // the sun stands behind them, so by day they are nearly shapes; by night they have the moon's own cold light
  float level = dot(light, vec3(.3, .6, .1));
  light = mix(light, mix(level * vec3(.70, .84, 1.02), mix(vec3(level), light, .7) * .55, uLight), hill);
  return mix(light, dusk(light, dir, d), share * step(3000., d) * (1. - step(97000., d)));
}
// the moon is about to rise there: a little light low over the plain, and as much in the water
vec3 rising(vec3 dir) {
  float to = dir.x / dir.y - .20;
  return (1. - uLight) * vec3(.034, .040, .050) * exp(-abs(dir.z) / .085) * exp(-to * to / .055);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (dir.z < -.0004) {
    float water = mask(at), near = uEye / -dir.z; // how much of the sky it gives back there, and how far off it lies
    vec2 over = onPicture(vec3(dir.xy, -dir.z));
    vec2 moved = clamp(over + leaning(dir.xy * near, near), .001, .999);
    over = clamp(over, .001, .999);
    if (water < .02) return light;
    vec3 up = vec3(dir.xy, -dir.z);
    vec3 a = texture(uDay, over).rgb, c = texture(uDay, moved).rgb, b = texture(uNight, moved).rgb;
    // the thinnest ripple spreads each star a very little
    for (int i = -1; i <= 1; i++) b = max(b, texture(uNight, moved + vec2(0., float(i) * .0004)).rgb * (1. - .3 * abs(float(i))));
#ifdef CLOUDS_BY_DAY
    c = clouds(uCloudsDay, uSkyDay, uStripDay, c, moved);
#endif
    vec3 day = above(c * c * uTopDay, moved, up) - a * a * uTopDay;
    vec3 air = b; // the stars are left out of the still water, and drawn here where it leans
    float open_ = skyAt(moved);
    for (int i = 0; i < 5; i++) {
      float t = float(i) * 1.2566;
      vec2 by = moved + vec2(cos(t), sin(t) * 1.6) * .0024;
      air = min(air, texture(uNight, by).rgb);
      open_ = min(open_, skyAt(by)); // beside the hills the darkest is a hill, not the air
    }
    vec3 star = max(b * b * .97 - air * air - .0006, 0.) * 1.2 * uTopNight * open_ / sqrt(water);
    vec3 hills = texture(uNight, moved).rgb;
    hills *= hills * uTopNight;
    star += above(hills, moved, up) - hills;
    light = max(light + water * mix(star, day, uLight), 0.);
    return light * mix(1., ruffled(dir.xy * near, near), water) + water * rising(dir);
  }
  return above(light, at, dir) + rising(dir);
}
`;

export const load = loadPlate("salt-flat", { shader, drift: [0.03, 0.02, 0.01] });

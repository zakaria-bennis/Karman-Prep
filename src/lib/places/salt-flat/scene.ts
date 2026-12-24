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
  // far off, where one looks along the water, even that breath draws a mirror out in fine level rows
  float rows = noise(vec2(p.x / far * 21. + uTime * .05, log(far) * 9. - uTime * .21)) - .5;
  return vec2(a - .5, b - .5) * (.15 + gust) * .016 / (1. + far * .012) + vec2(0., rows * (.4 + gust) * .011 * smoothstep(25., 90., far));
}
// where the breeze ruffles it the mirror dulls, in long patches that wander off to the left: 1 is still water
float ruffled(vec2 p, float far) {
  vec2 q = vec2(p.x + uTime * 1.3, p.y);
  float n = noise(q * vec2(.05, .022)) * .6 + noise(q * vec2(.013, .006) + 7.) * .4;
  return 1. - smoothstep(.42, .68, n) * mix(.24, .13, uLight) * smoothstep(3., 14., far);
}
// what the sunset of the day leaves behind when the stars are out: rose low over the plain, violet above it
vec3 afterglow(vec3 dir) {
  float to = dir.x / dir.y + .06, up = abs(dir.z);
  return (vec3(.150, .062, .030) * exp(-up / .040) + vec3(.034, .021, .036) * exp(-up / .15)) * (.30 + .70 * exp(-to * to / .13));
}
// dusky air before the hills, the same above the water as in it: the lower, the more of it, and here thicker than there,
// so their feet are lost in the light behind them and no line is drawn where the plain ends
vec3 dusk(vec3 light, vec3 dir, float far) {
  light = airlight(light, dir, far, 260000., mix(vec3(.030, .020, .026), vec3(.25, .185, .185), uLight));
  vec3 low = mix(vec3(.022, .018, .028) + afterglow(vec3(dir.xy, 0.)) * vec3(.34, .40, .48), vec3(.52, .385, .30), uLight);
  float thick = .72 + .44 * noise(vec2(dir.x / dir.y * 5. - uTime * .004, .7));
  return mix(light, low, min(thick * exp(-abs(dir.z) / .0062), 1.));
}
// a point above the horizon by day, as it is before anything moves; the hills with their air
vec3 above(vec3 light, vec2 at, vec3 dir) {
  float share, d = exact(at, share), hill = share * step(3000., d) * (1. - step(97000., d));
  // the light stands behind them by day and by night, so they are nearly shapes
  float level = dot(light, vec3(.3, .6, .1));
  light *= mix(vec3(1.02, .92, 1.03), vec3(1.), uLight);
  light = mix(light + (1. - uLight) * afterglow(dir), mix(level * vec3(.30, .22, .32), mix(vec3(level), light, .7) * .55, uLight), hill);
  return mix(light, dusk(light, dir, d), share * step(3000., d) * (1. - step(97000., d)));
}
// what the water shows of the picture at a point above the horizon
vec3 mirrored(vec2 moved, vec3 up, float water) {
  float edge = onPicture(vec3(up.xy, .0016)).y;
  moved.y = edge - abs(edge - moved.y); // never past the brim
  vec3 c = texture(uDay, moved).rgb, b = texture(uNight, moved).rgb;
#ifdef CLOUDS_BY_DAY
  c = clouds(uCloudsDay, uSkyDay, uStripDay, c, moved);
#endif
  vec3 air = b;
  float open_ = skyAt(moved);
  for (int i = 0; i < 5; i++) {
    float t = float(i) * 1.2566;
    vec2 by = moved + vec2(cos(t), sin(t) * 1.6) * .0024;
    air = min(air, texture(uNight, by).rgb);
    open_ = min(open_, skyAt(by)); // beside the hills the darkest is a hill, not the air
  }
  // a star is a point, and shows in shallow water where the wide sky no longer does
  vec3 star = max(b * b * .97 - air * air - .0006, 0.) * uTopNight * open_ * (1. / sqrt(water) - 1.);
  b = stars(b, moved);
  return mix(above(b * b * uTopNight, moved, up) + star, above(c * c * uTopDay, moved, up), uLight);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (dir.z < .0008) {
    // where water and air meet the picture has neither: one row of it would be a black line
    float brim = step(-.0014, dir.z);
    dir.z = min(dir.z, -.0014);
    light *= (1. - brim) * mix(vec3(.66, .56, .62), vec3(1.), uLight);
    float water = max(mask(at), brim), near = uEye / -dir.z; // how much of the sky it gives back there, and how far off it lies
    if (water < .02) return light;
    vec2 over = onPicture(vec3(dir.xy, -dir.z));
    vec2 moved = clamp(over + leaning(dir.xy * near, near), .001, .999);
    vec3 up = vec3(dir.xy, -dir.z), seen = mirrored(moved, up, water);
    if (near > 25.) { // far off no edge in it stays sharp
      seen += mirrored(moved + vec2(0., .0021), up, water) + mirrored(moved - vec2(0., .0021), up, water);
      seen /= 3.;
    }
    light += water * seen;
    return light * mix(1., ruffled(dir.xy * near, near), water);
  }
  return above(light, at, dir);
}
`;

export const load = loadPlate("salt-flat", { shader, drift: [0.03, 0.02, 0.01] });

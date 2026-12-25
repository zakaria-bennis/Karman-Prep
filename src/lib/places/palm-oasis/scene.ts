/* Wind: light, 2 m/s, to where the clouds go. Palms round a pool between two dunes: wind in their leaves and on the water (scripts/dev/palm-oasis-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
const float LEVEL = -3.8; // the top of the water, below the eye
// how much of the ground around a point is open water: 0 on the shore, 1 well out on the pool, never a step between them
float open(vec2 at) {
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 2.39996, r = .0042 * sqrt(float(i));
    vec2 by = at + vec2(cos(a), sin(a) * 1.6) * r;
    vec3 dir = look(by);
    float off = far(by);
    sum += off < 420. ? 1. - smoothstep(.10, mix(.20, .60, smoothstep(.76, .84, by.y)), abs(dir.z / length(dir.xy) * off - LEVEL)) : 0.; // the stored distance is true to .08 m of height
  }
  return smoothstep(.70, 1., sum / 9.);
}
// Leaves, out to their thin ends: these are too fine to look green, so they are told by standing nearer than the sand behind them,
// close to where a crown is green. Bare sand between them, their shadows and the trunks below lie still
float frond(vec2 at, float far) {
  float green = leafy(at);
  if (green >= .99 || far > 260.) return green;
  vec2 one = 1.5 / vec2(textureSize(uDepth, 0));
  float crown = 0., near = 9., behind = 0.;
  for (int i = 0; i < 8; i++) {
    vec2 way = vec2(cos(float(i) * .7854), sin(float(i) * .7854));
    crown += (leafy(at + way * vec2(.010, .016)) + leafy(at + way * vec2(.022, .034))) / 16.;
    near = min(near, texture(uDepth, at + way * one).r);
    behind = max(behind, texture(uDepth, at + way * vec2(.007, .011)).r);
  }
  // a trunk goes on straight above and below; no leaf does
  float d = near + .006, trunk = 1.;
  for (int i = 0; i < 4; i++) {
    float up = (float(i) - 1.5) * .022;
    float a = texture(uDepth, at + vec2(0., up)).r, b = texture(uDepth, at + vec2(.0016, up)).r, c = texture(uDepth, at + vec2(-.0016, up)).r;
    trunk *= step(min(a, min(b, c)), d);
  }
  return (1. - trunk) * max(green, smoothstep(.03, .12, crown) * smoothstep(.004, .012, behind - near) * smoothstep(.715, .70, at.y));
}
vec2 upright; // this point before the ripples moved it, for what stands in front of the water
float wet;
vec2 stir(vec2 at, float far) {
  vec3 dir = look(at);
  upright = at;
  wet = dir.z < -.004 ? open(at) : 0.;
  if (wet > 0.) { // ripples run over still water and break up what it mirrors, most of all upward
    vec2 p = dir.xy * (LEVEL / dir.z); // on the water's own level: the stored distance goes in steps, and they show as blocks
    float w = windward(), away = length(p);
    vec2 run = vec2(p.x - w * uTime * .55, p.y * .6);
    float a = noise(run * .11) - .5, b = noise(run * .31 + vec2(w * uTime * .02, .3)) - .5, c = noise(run * .83 + .7) - .5;
    float gust = smoothstep(.36, .66, noise(vec2(p.x - w * uTime * .8, p.y) * .013)); // calm here, ruffled there
    float up = (a * .5 * smoothstep(150., 60., away) + b * .8 * smoothstep(80., 25., away) + c * .7 * smoothstep(36., 12., away)) * mix(.35, 1.4, gust);
    return at + vec2(b * .15, up) * .018 * wet;
  }
  return mix(at, breeze(at, far, 260.), frond(at, far) * min(1., 55. / far)); // the same sway looks smaller farther off
}
// The oil lamps among the palms. In the picture each is a bare white ball; here the ball goes, and a small lantern hangs there on
// its post, behind whatever stands in front of it. The posts stand in the shallow water: their feet are halfway between a lamp and
// its mirror image. one: across, up, how far off in metres, the ball's size; high: metres above the water
vec3 lamp(vec3 light, vec2 at, vec4 one, float high, float k) {
  vec2 off = upright - one.xy, mirrored = at - one.xy;
  if (abs(off.x) > .06 || off.y < -.10 || off.y > .24) return light;
  float ball = length(off * vec2(1., uPlate.y / uPlate.x)) / one.w;
  if (ball < 2.4) {
    vec2 by = vec2(one.w * 2.6, 0.);
    vec3 l = texture(uNight, one.xy - by).rgb, r = texture(uNight, one.xy + by).rgb;
    vec3 behind = mix(l, r, smoothstep(-1.5, 1.5, off.x / one.w));
    light = mix(light, behind * behind * uTopNight, smoothstep(2.4, 1.7, ball));
  }
  vec2 grid = vec2(1., -uPlate.y / uPlate.x) * 2. * uHalf * one.z, m = off * grid, w = mirrored * grid;
  float lean = (one.x - .5) * 2. * uHalf * sin(uPitch); // the camera looks up a little, so what is upright leans outward
  m.x += lean * m.y;
  w.x += lean * w.y; // metres from the flame: right, up
  float dot_ = 2. * uHalf * one.z / uSize.x; // a dot of the screen, in metres: nothing here is drawn sharper than that
  float flame = .92 + .08 * sin(uTime * 5.3 + k * 2.1) * sin(uTime * 2.9 + k * 4.7);
  float there = max(smoothstep(.90, .94, far(upright) / one.z), step(length(m), .3));
  vec2 e = vec2(dot_, -dot_) * .7;
  float post = smoothstep(e.x, e.y, abs(m.x + .015 * sin(m.y * 3. + k)) - .022) * smoothstep(e.x, e.y, m.y + .13) * smoothstep(e.y, e.x, m.y + high);
  float below = smoothstep(e.x, e.y, abs(w.x + .015 * sin(w.y * 3. + k)) - .022) * smoothstep(e.x, e.y, w.y + high) * smoothstep(e.y, e.x, w.y + high * 2.) * wet;
  float wide = mix(.085, .060, smoothstep(-.13, .13, m.y));
  float body = smoothstep(e.x, e.y, abs(m.x) - wide) * smoothstep(e.x, e.y, abs(m.y) - .13);
  float roof = smoothstep(e.x, e.y, abs(m.x) - max(.10 - (m.y - .13) * .9, 0.)) * smoothstep(e.y, e.x, m.y - .125) * smoothstep(e.x, e.y, m.y - .215);
  light *= 1. - .6 * below;
  light = mix(light, light * .25, post * there);
  // the glass is lit by the flame in it, which is a small tongue, narrow above
  float tongue = exp(-pow(length(vec2(m.x * (1.1 + 5. * clamp(m.y + .02, 0., .12)), (m.y + .02) * .62)) / max(.030, dot_ * .8), 2.));
  vec3 lit = vec3(1., .47, .13) * (.30 + .55 * exp(-length(m) / .07)) + vec3(1.6, .95, .38) * tongue;
  light = mix(light, lit * flame, body * there);
  light = mix(light, vec3(.010, .006, .004), max(roof, body * smoothstep(-.095 + dot_, -.095 - dot_, m.y)) * there);
  float d = length(m) / .5; // its light in the air and on what is near
  return light + vec3(1., .47, .13) * flame * (.045 * exp(-d * 1.6) + .012 * exp(-d * .45)) * (1. - .6 * roof);
}
// The sky with its clouds as they stand just now. By day a cloud only pales the blue behind it: the strip's own tint, laid over a
// deep blue, would turn it green
vec3 sky(float day, vec2 at) {
  if (day < .5) return max(texture(uSkyNight, at).rgb + passing(uCloudsNight, uStripNight, at) - .5, 0.);
  vec3 own = texture(uSkyDay, at).rgb;
  float more = dot(passing(uCloudsDay, uStripDay, at) - .5, vec3(.3, .5, .2)) * 1.6;
  return more > 0. ? mix(own, vec3(.93, .94, .96), min(more / max(.94 - dot(own, vec3(.3, .5, .2)), .05), 1.)) : own * (1. + more * .6);
}
// A point on the skyline is part land, part sky, as the picture itself has it: the moving sky stops there in hard steps. So there
// the picture's own soft edge comes back, with what the clouds have changed since behind the part of it that is sky
vec3 rim(sampler2D still, float day, vec2 at, vec2 clear, float part) {
  return max(texture(still, at).rgb + part * (sky(day, at) - texture(still, clear).rgb), 0.);
}
vec3 edged(vec3 light, vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0)), away = vec2(0.);
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 by = vec2(i % 3 - 1, i / 3 - 1);
    float is = skyAt(at + by * one);
    sum += is / 9.;
    away += by * is;
  }
  float edge = 1. - smoothstep(.55, 1., abs(sum * 2. - 1.));
  if (edge <= 0.) return light;
  vec2 clear = at + normalize(away + vec2(0., -.01)) * one * 4.;
  if (min(skyAt(clear), min(skyAt(clear + one), skyAt(clear - one))) < .99) return light; // among leaves there is no clear sky to measure
  vec3 a = rim(uDay, 1., at, clear, sum), b = rim(uNight, 0., at, clear, sum);
  return mix(light, mix(b * b * uTopNight, a * a * uTopDay, uLight), edge);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  if (uLight > 0. && skyAt(at) > 0.) {
    vec3 blue = sky(1., at);
    light = mix(light, blue * blue * uTopDay, skyAt(at) * uLight);
  }
  light = edged(light, at);
  // the drawn ripples begin all at once, in one level row: above it they thin out in streaks that come and go with the breeze
  float above = (.7295 - at.y) / .045;
  if (above > 0. && above < 1. && wet > 0.) {
    vec2 on = dir.xy * (LEVEL / dir.z) - vec2(windward() * uTime * .3, 0.);
    float streak = noise(vec2(on.x * .06 + uTime * .013, on.y * .15)) * .6 + noise(vec2(on.x * .37, on.y * .5 - uTime * .05)) * .4;
    vec2 by = at + vec2(0., .002 + .076 * above);
    vec3 a = texture(uDay, by).rgb, b = texture(uNight, by).rgb;
    light = mix(light, mix(b * b * uTopNight, a * a * uTopDay, uLight), smoothstep(above * .62 + .10, above * .62 + .32, streak) * smoothstep(1., .45, above) * wet * mix(.8, .3, uLight) * smoothstep(.09, .04, b.r - b.b)); // never a lamp's image twice
  }
  light += uLight * vec3(.0075, .0080, .0085) * exp(-dot(light, vec3(.3, .5, .2)) * 9.); // words stand here: the deepest shade by day is opened a little
  vec2 p = ground(dir, smoothFar(at), .5);
  light *= 1. - land * shadows(p, 9.) * .24 * uLight * smoothstep(40., 160., far);
  light = desertAir(light, at, dir, 60000.);
  // wet sand at the shore, seen flat, mirrors the blue of the sky in one hard line: here it lies in the shade of the bank
  float blue = smoothstep(.0, .25, (light.b - light.r) / (light.b + .004)) * smoothstep(.615, .625, at.y) * (1. - wet) * smoothstep(.735, .725, at.y);
  light = mix(light, dot(light, vec3(.3, .5, .2)) * vec3(.62, .47, .34), blue * .85);
  // water gives back less light than it gets, and spreads it: no lamp's image outshines the lamp
  light *= 1. - vec3(.66, .80, .84) * wet * (1. - uLight) * smoothstep(.05, .35, light.r - light.b);
  if (uLight < 1. && at.y > .5 && at.y < .95) {
    vec3 lamps = light;
    lamps = lamp(lamps, at, vec4(.1099, .6706, 35.3, .0037), 2.27, 0.);
    lamps = lamp(lamps, at, vec4(.3021, .6269, 53., .0024), 2.86, 1.);
    lamps = lamp(lamps, at, vec4(.6250, .6215, 78.6, .0017), 2.1, 2.);
    lamps = lamp(lamps, at, vec4(.8081, .6212, 62.6, .0021), 2.7, 3.);
    lamps = lamp(lamps, at, vec4(.2846, .6234, 75.6, .0018), 2.4, 4.);
    lamps = lamp(lamps, at, vec4(.5353, .6058, 118., .0014), 2.8, 5.);
    lamps = lamp(lamps, at, vec4(.7369, .6126, 106.7, .0015), 2.4, 6.);
    light = mix(lamps, light, uLight);
  }
  return light;
}
`;

export const load = loadPlate("palm-oasis", { shader, drift: [0.06, 0.06, 0.03] });

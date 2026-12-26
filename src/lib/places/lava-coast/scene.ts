/* Lava running over the black cliffs of Kilauea's shore into the sea, Hawaii (scripts/dev/lava-coast-scene.py). Wind: the
   trade wind from the east south east, 4 m/s, away from us and to the right, where the clouds, the steam and the swell all go. The steam is a
   simulation of our own, played as a film that holds no colours, only how much of it there is, how sunlit it is and how lit by the
   lava (scripts/dev/lava-coast-steam.py): here it gets its colours and its mirror in the sea. The lava creeps and its glow
   breathes slowly; nothing flashes. */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${WATER}
const float AWAY = 272.; // metres to where the lava meets the sea
// the steam at a place in the picture: how much, how sunlit, how lit by the lava
vec3 sheet(sampler2D film, vec2 p, float planes) {
  float x = clamp(p.x, .002, .998), y = clamp(p.y, .003, .997);
  float a = texture(film, vec2(x, y / planes)).g, s = texture(film, vec2(x, (y + 1.) / planes)).g;
  return vec3(a, s, planes > 2.5 ? texture(film, vec2(x, (y + 2.) / planes)).g : 0.);
}
vec3 steam(vec2 at, float day) {
  vec2 p = (at - uFrontBox.xy) / (uFrontBox.zw - uFrontBox.xy);
  if (p != clamp(p, 0., 1.)) return vec3(0.);
  vec3 f;
  if (day > .5) f = uFlow.y == 0. ? sheet(uFront, p, 3.) : uFlow.x == 0. ? sheet(uDayA, p, 2.) : mix(sheet(uDayA, p, 2.), sheet(uDayB, p, 2.), uFlow.x);
  else f = uFlow.w == 0. ? sheet(uFront, p, 3.) : uFlow.z == 0. ? sheet(uNightA, p, 3.) : mix(sheet(uNightA, p, 3.), sheet(uNightB, p, 3.), uFlow.z);
  f.x = smoothstep(.012, 1., f.x) * .97;
  return f;
}
vec3 coloured(vec3 f, float day) {
  if (day > .5) return mix(vec3(.17, .22, .30), vec3(1.42, 1.35, 1.24), pow(f.y, 1.25));
  float hot = f.z * f.z;
  return vec3(.036, .036, .046) + vec3(.070, .062, .070) * f.y + vec3(1., .205, .025) * hot * 2.3;
}
vec3 steamed(vec3 light, vec2 at) {
  vec3 a = light, b = light;
  if (uLight > 0.) { vec3 f = steam(at, 1.); a = mix(light, coloured(f, 1.), f.x); }
  if (uLight < 1.) { vec3 f = steam(at, 0.); b = mix(light, coloured(f, 0.), f.x); }
  return mix(b, a, uLight);
}
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  if (water < .01) return at;
  // the swell lifts the surf at the foot of the wall and lets it down again
  vec3 d = look(at);
  vec2 p = d.xy / max(-d.z, .002) * uEye;
  float heave = sin(uTime * .72 - p.y * .10 + p.x * .02 + noise(p / 90.) * 7.) * smoothstep(420., 120., far);
  vec2 by = vec2(0., heave * .0011) * mask(at + vec2(0., .006)) * mask(at - vec2(0., .006));
  return at + by + ripple(at, 7., .0026);
}
// A point on the skyline is part land, part sky, but the sailing sky stops there in hard steps. So the picture's own soft edge
// comes back, with what the clouds have changed since behind the part of it that is sky
vec3 rim(vec3 still, vec3 was, vec3 now, float part) { return max(still + part * (now - was), 0.); }
vec3 edged(vec3 light, vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0)), away = vec2(0.);
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 by = vec2(i % 3 - 1, i / 3 - 1);
    float is = skyAt(at + by * one);
    sum += is / 9.;
    away += by * is;
  }
  if (sum <= 0. || sum >= 1.) return light;
  float edge = 1. - smoothstep(.55, 1., abs(sum * 2. - 1.));
  vec2 clear = at + normalize(away + vec2(0., -.01)) * one * 4.;
  if (min(skyAt(clear), min(skyAt(clear + one), skyAt(clear - one))) < .99) return light;
  vec3 day = texture(uDay, clear).rgb, dusk = texture(uNight, clear).rgb;
  vec3 a = rim(texture(uDay, at).rgb, day, clouds(uCloudsDay, uSkyDay, uStripDay, day, clear), sum);
  vec3 b = rim(texture(uNight, at).rgb, dusk, clouds(uCloudsNight, uSkyNight, uStripNight, dusk, clear), sum);
  return mix(light, mix(b * b * uTopNight, a * a * uTopDay, uLight), edge);
}
vec3 sea(vec3 light, vec2 at, float water) {
  vec3 d = look(at);
  float down = max(-d.z / d.y, .0006);
  vec2 p = vec2(d.x / d.y, 1.) * uEye / down;
  // foam: what is far brighter than the sea round it. It thins and thickens as each swell comes in and draws back
  float white = smoothstep(.30, .62, dot(texture(uDay, at).rgb, vec3(.2, .4, .4))) * smoothstep(700., 300., p.y);
  float wash = noise(p / vec2(19., 27.) + vec2(uTime * .009, -uTime * .017)) * .6 + noise(p / vec2(7., 9.) + vec2(uTime * .017, -uTime * .029)) * .4;
  light *= 1. + water * white * (wash - .5) * 1.5;
  light = mix(light, alive(light, at, 9., .034), 1. - .6 * white);
  // the steam and its glow in the sea: a rough mirror draws them out downwards, broken by the crests
  float r = p.y;
  if (r < AWAY) {
    float crest = rippled(p, r);
    // every wave face throws it another way: it lies on the water in level dashes, wider and more broken toward us
    float dash = noise(p / vec2(9., 2.6) + vec2(uTime * .021, -uTime * .083)) * .55 + noise(p / vec2(21., 7.) + vec2(-uTime * .009, -uTime * .046)) * .45;
    crest = clamp(crest + (dash - .5) * 4.6, -1.3, 1.3);
    float aside = (noise(p / vec2(6., 1.9) + vec2(.4, -uTime * .071)) - .5) * mix(4., 26., smoothstep(AWAY, 60., r));
    vec3 a = vec3(0.), b = vec3(0.);
    for (int i = 0; i < 9; i++) {
      float up = (float(i) + .5 + .8 * crest) / 9.;
      vec2 over = onPicture(vec3(d.x / d.y * AWAY + (float(i % 3) - 1.) * 2.2 + aside, AWAY, down * AWAY - 2. * uEye + up * up * 62.));
      if (uLight > 0.) { vec3 f = steam(over, 1.); a += (coloured(f, 1.) - vec3(.42, .52, .66)) * f.x / 9.; }
      if (uLight < 1.) { vec3 f = steam(over, 0.); b += (coloured(f, 0.) - vec3(.05, .055, .07)) * f.x / 9.; }
    }
    float shows = (.16 + .84 * pow(1. - min(down * 1.6, 1.), 5.)) * (1. - .7 * white);
    light += water * shows * smoothstep(AWAY, AWAY - 14., r) * mix(max(b, 0.) * max(.95 + .85 * crest, .06), a * .30 * (1. + .6 * crest), uLight);
  }
  return max(light, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = edged(light, at);
  float water = mask(at);
  if (far < 50000.) {
    // the lava creeps down under its skin: darker rafts of crust pass over it, a hand's breadth a second, and its glow breathes
    float hot = smoothstep(.10, .34, light.r - 2.2 * light.b - .55 * light.g) * (1. - water) * step(far, 420.);
    vec3 on = normalize(dir) * far;
    float crust = noise(vec2(on.x * .11, on.z * .055 + uTime * .0105)) * .6 + noise(vec2(on.x * .27 + .3, on.z * .13 + uTime * .021)) * .4;
    light *= 1. + hot * (smoothstep(.32, .62, crust) - .62) * .62;
    if (water > .01) light = mix(light, sea(light, at, water), water);
    light = mix(light, lifted(light, .012), uLight * (1. - water));
    light = airlight(light, dir, min(far, 9000.), mix(60000., 52000., uLight), mix(vec3(.085, .080, .105), vec3(.40, .45, .49), uLight));
  }
  // the last light after sunset is rose here, under a violet cloud
  light *= mix(vec3(1.04, .95, 1.05), vec3(1.), uLight);
  return steamed(light, at);
}
`;

export const load = loadPlate("lava-coast", { shader, drift: [0.5, 0.45, 0.14] });

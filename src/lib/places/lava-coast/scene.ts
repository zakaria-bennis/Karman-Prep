/* Lava running over the black cliffs of Kilauea's shore into the sea, Hawaii (scripts/dev/lava-coast-scene.py). Wind: the
   trade wind from the east south east, 4 m/s, away from us and to the right, where the clouds, the steam and the swell all go. The steam is a
   simulation of our own, played as a film that holds no colours, only how much of it there is, how sunlit it is and how lit by the
   lava (scripts/dev/lava-coast-steam.py): here it gets its colours and its mirror in the sea. The lava creeps and its glow
   breathes slowly; nothing flashes. */
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${WATER}
#ifdef SMALL
#define ROUND 8 // how often it looks about: half as often on a phone
#define DOWN 5
#else
#define ROUND 14
#define DOWN 9
#endif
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
  f.x = smoothstep(.012, .96, f.x); // what is thick hides even the lava
  return f;
}
vec3 coloured(vec3 f, float day) {
  if (day > .5) return mix(vec3(.17, .19, .235), vec3(1.24, 1.15, 1.02), pow(f.y, 1.25));
  float hot = f.z * f.z;
  return vec3(.036, .036, .046) + vec3(.070, .062, .070) * f.y + vec3(1., .205, .025) * hot * 2.8;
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
  float heave = sin(uTime * .63 - 2.2 * (p.x * .045 + p.y * .021 + 4. * noise(p / 170.))) * smoothstep(420., 120., far);
  vec2 by = vec2(0., heave * .0022) * mask(at + vec2(0., .006)) * mask(at - vec2(0., .006));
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
// the picture's own waves stand still: here the sea without them, and over it the trade wind's waves, each length at its own
// speed, away from us and to the right, in groups and never one straight crest
float roomy = 0.; // 1 in open water, 0 where surf or rock lies near
vec3 calmed(vec2 at) {
  vec3 a = vec3(0.), b = vec3(0.);
  float n = 0.;
  for (int i = 0; i < ROUND; i++) {
    float t = float(i) * 2.39996, d = sqrt((float(i) + .5) / float(ROUND));
    vec2 by = at + vec2(cos(t) * .075, sin(t) * .022) * d;
    vec3 q = texture(uDay, by).rgb, w = texture(uNight, by).rgb;
    float is = smoothstep(.95, 1., mask(by)) * smoothstep(.46, .34, dot(q, vec3(.2, .4, .4))) + .002;
    a += q * q * is;
    b += w * w * is;
    n += is;
  }
  roomy = smoothstep(.64, .97, n / float(ROUND));
  if (n < .1) { // hard by the rock there is nothing round it to ask
    vec3 q = texture(uDay, at).rgb, w = texture(uNight, at).rgb;
    return mix(w * w * uTopNight, q * q * uTopDay, uLight);
  }
  return mix(b * uTopNight, a * uTopDay, uLight) / n;
}
// the picture's own waves, sent on their way: the sea runs 3 m/s with the wind for seven seconds, away from us and to the right,
// while another piece of it takes over; all of it moves as one, or it would twist like marble
vec3 running(vec3 still, vec3 mean, vec2 p) {
  vec3 sum = vec3(0.);
  float all = 0., both = 0.;
  for (int i = 0; i < 2; i++) {
    float turn = uTime / 7. + float(i) * .5, part = fract(turn), much = 1. - abs(part * 2. - 1.);
    vec2 aside = vec2(noise(vec2(floor(turn) * .37, .2)), noise(vec2(floor(turn) * .37, .7))) - .5; // never the same piece again
    vec2 from = p - vec2(1.55, 2.6) * 7. * (part - .5) + aside * vec2(26., 9.);
    vec2 by = onPicture(vec3(from, -uEye));
    vec3 a = texture(uDay, by).rgb, b = texture(uNight, by).rgb;
    // never a piece of foam, of rock or from beyond the picture
    much *= smoothstep(.97, 1., mask(by)) * smoothstep(.97, 1., mask(by + vec2(0., .004))) * smoothstep(.97, 1., mask(by - vec2(0., .006))) * smoothstep(.40, .30, dot(a, vec3(.2, .4, .4))) * smoothstep(.0, .10, min(by.x, 1. - by.x)) * smoothstep(1., .985, by.y);
    much = much * much + .0004;
    vec3 c = mix(b * b * uTopNight, a * a * uTopDay, uLight);
    sum += c * much;
    all += much;
    both += much * much;
  }
  // two pieces laid over one another are flatter than one: that is given back
  vec3 now = max(mean + (sum / all - mean) * all / sqrt(both), mean * .62);
  return mix(still, now, smoothstep(.0008, .03, all));
}
vec3 sea(vec3 light, vec2 at, float water) {
  vec3 d = look(at);
  float down = max(-d.z / d.y, .0006);
  vec2 p = vec2(d.x / d.y, 1.) * uEye / down;
  // foam: what is far brighter than the sea round it. It thins and thickens as each swell comes in and draws back
  float white = smoothstep(.34, .60, dot(texture(uDay, at).rgb, vec3(.2, .4, .4))) * smoothstep(700., 300., p.y);
  vec3 still = light;
  vec3 open_ = calmed(at);
  // what the sea is there in the large stays: how light, how green
  vec3 there = running(light, open_, p);
  light = mix(light, there, smoothstep(700., 420., p.y) * roomy);
  // by day the steam hides the lava from the sea too: no orange lies on it. Clean water has two thirds as much red as green here
  vec3 clean = vec3(min(light.r, light.g * .66), min(light.g, light.b * .745), light.b);
  light = mix(light, clean, uLight * roomy * (1. - white) * smoothstep(.0, .10, light.r - light.g * .60 + .05));
  light = mix(light, alive(light, at, 5., .040), 1. - .6 * white);
  // the foam: every ten seconds a swell runs in, washes up white, and draws back torn, the water showing through it
  float along_ = p.x * .045 + p.y * .021 + 4. * noise(p / 170.), run_ = .5 + .5 * sin(uTime * .63 - along_ * 2.2);
  vec2 drift_ = vec2(uTime * .9, uTime * -.7) + vec2(0., 3.2) * sin(uTime * .63 - along_ * 2.2);
  float wash = noise((p + drift_) / vec2(23., 31.)) * .55 + noise((p + drift_ * 1.3) / vec2(8., 10.)) * .45;
  float hole = smoothstep(.40, .62, wash + .20 * (.5 - run_));
  light = mix(light, mix(open_ * vec3(1.05, 1.35, 1.3), still, .12), white * hole * .92);
  light *= 1. + white * (1. - hole) * (.5 - .5 * run_) * -.22;
  // the steam and its glow in the sea: a rough mirror draws them out downwards, broken by the crests
  float r = p.y;
  if (r < AWAY) {
    float crest = rippled(p, r);
    // every wave face throws it another way: it lies on the water in level dashes, wider and more broken toward us
    float dash = noise(p / vec2(95., 30.) + vec2(uTime * .021, -uTime * .083)) * .55 + noise(p / vec2(230., 75.) + vec2(-uTime * .009, -uTime * .046)) * .45;
    crest = clamp(crest + (dash - .5) * 4.6, -1.3, 1.3);
    float aside = (noise(p / vec2(70., 24.) + vec2(.4, -uTime * .071)) - .5) * mix(4., 26., smoothstep(AWAY, 60., r));
    vec3 a = vec3(0.), b = vec3(0.);
    for (int i = 0; i < DOWN; i++) {
      float up = (float(i) + .5 + .8 * crest) / float(DOWN);
      vec2 over = onPicture(vec3(d.x / d.y * AWAY + (float(i % 3) - 1.) * 2.2 + aside, AWAY, down * AWAY - 2. * uEye + up * up * 62.));
      if (uLight > 0.) { vec3 f = steam(over, 1.); a += (coloured(f, 1.) - vec3(.42, .52, .66)) * f.x / float(DOWN); }
      if (uLight < 1.) { vec3 f = steam(over, 0.); b += (coloured(f, 0.) - vec3(.05, .055, .07)) * f.x / float(DOWN); }
    }
    float shows = (.16 + .84 * pow(1. - min(down * 1.6, 1.), 5.)) * (1. - .7 * white) * mix(.35, 1., roomy); // hardly any in the strip under the rock
    light += water * shows * smoothstep(AWAY, AWAY - 14., r) * mix(max(b, 0.) * max(.95 + .85 * crest, .06), max(dot(a, vec3(.33)), 0.) * vec3(.34, .39, .42) * (1. + .6 * crest), uLight);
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
    // after sunset the rock beside it takes its glow
    if (uLight < 1. && far < 420. && water < .99) {
      float near_ = 0.;
      for (int i = 0; i < ROUND; i++) {
        float t = float(i) * 2.39996, d = .034 * sqrt((float(i) + .5) / float(ROUND));
        vec3 q = texture(uNight, at + vec2(cos(t), sin(t) * 1.6) * d).rgb;
        near_ += smoothstep(.12, .5, q.r * q.r - 1.4 * q.b * q.b) * (1. - .55 * d / .034) / float(ROUND);
      }
      vec3 rock = texture(uDay, at).rgb;
      light += (1. - uLight) * (1. - water) * (1. - hot) * rock * rock * vec3(1., .20, .025) * min(near_, .4) * 1.5;
    }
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

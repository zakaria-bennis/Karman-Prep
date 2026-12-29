/* The Wind River in the Yukon's red September land (scripts/dev/red-tundra-scene.py). Wind: gentle, 4 m/s, from the left, to where the
   clouds go. Clouds and by day their shadows sail over the plain, gusts run over the shrubs, the river slides north, away from
   us, at two metres a second, and shows the clouds of the moment. Gravel, rock and banks lie still.
   The map (depth.webp, blue): 0 gravel and rock, .45 what grows, .7 to 1 the river, and with it which way it runs there. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// how much of a point is river, and which way it runs: to the right, and away from the eye. The true channel gave the ways (the scene
// script, "mask"): the water bends with it, round bars and past islets
float river(vec2 at, out vec2 runs) {
  vec2 size = vec2(textureSize(uDepth, 0)), q = at * size - .5, f = fract(q);
  ivec2 p = ivec2(floor(q));
  float wet = 0.;
  runs = vec2(0.);
  for (int i = 0; i < 4; i++) {
    ivec2 by = ivec2(i % 2, i / 2);
    float m = texelFetch(uDepth, clamp(p + by, ivec2(0), ivec2(size) - 1), 0).b, way = radians((m - .7) / .3 * 200. - 60.);
    float is = step(.68, m) * mix(1. - f.x, f.x, float(by.x)) * mix(1. - f.y, f.y, float(by.y));
    wet += is;
    runs += is * vec2(sin(way), cos(way));
  }
  runs = normalize(runs + vec2(0., 1e-4));
  return wet;
}
// tongues of smooth and ruffled water: lumps drawn out along the way it runs. They slide with it for a while and melt into the next ones,
// each at its own moment, so that nothing is torn where the river bends
float carried(vec2 p, vec2 runs, float size, float seed) {
  float sum = 0., turn = noise(p / 900. + seed) * 3.;
  for (int k = 0; k < 2; k++) {
    float beat = uTime / 22. + turn + float(k) * .5, part = fract(beat), much = 1. - abs(part * 2. - 1.);
    vec2 q = p - runs * 2. * 22. * (part - .5) + vec2(floor(beat) * 377., seed * 991. + float(k) * 211.);
    float n = 0.;
    for (int i = 0; i < 4; i++) n += noise((q + runs * (float(i) - 1.5) * size * .8) / (size * 16.));
    sum += (n * .25 - .5) * much;
  }
  return sum;
}
float shrub(vec2 at) { float m = mask(at); return smoothstep(.22, .40, m) * smoothstep(.68, .52, m); }
// where a point of the river lies, in metres: its level is known (it falls 4.5 metres in a thousand), the kept distances go in steps
vec2 afloat(vec3 dir) {
  float wide = length(dir.xy), down = -dir.z / wide, t = 4000.;
  for (int i = 0; i < 3; i++) t = 381.6 / max(down - .0045 * dir.y / wide - t / 14.9e6, .012);
  return dir.xy / wide * t;
}
vec2 stir(vec2 at, float far) {
  if (far > 2600.) return at;
  // from up here a shrub sways by less than a dot; what one sees of it is a faint life in the nearest ones
  float gust = noise(vec2(at.x * .6 - windward() * uTime * .012, at.y + uTime * .004));
  float small = noise(at * vec2(5.1, 7.3) + vec2(-windward() * uTime * .05, uTime * .021)) - .5;
  float much = shrub(at) * smoothstep(2600., 700., far);
  return at + much * vec2(.00085 * small * (.4 + gust), 0.);
}
vec3 overhead(vec2 to) {
  float v = clamp(1. - to.y / radians(MIRROR), .01, .99) * .5;
  vec2 q = vec2(to.x / 6.2832 + .5, v);
  return exp((mix(texture(uMirror, q + vec2(0., .5)).rgb, texture(uMirror, q).rgb, uLight) * 2. - 1.) * 1.4); // 1.4: mirror.py
}
// The river was drawn under a sky without clouds: here they are laid on it, where they stand by now. They go as fast as the ones over
// the land (sky.ts), and the flatter one looks, the more of them the water gives back and the less of its own gray green
vec3 mirrored(vec3 dir, float tilt) {
  float up = asin(clamp(-dir.z + tilt, .004, .54)), gone = -windward() * radians(.075) * uTime;
  vec3 there = vec3(0.);
  for (int i = 0; i < 5; i++) there += overhead(vec2(atan(dir.x, dir.y) + gone, up + (float(i) - 2.) * .012)) * .2;
  float most = max(there.r, max(there.g, there.b)), all = mix(1.45, 1.9, uLight);
  there = mix(there, vec3(dot(there, vec3(.3, .5, .2))), .35 * uLight) * min(1., all / most); // held back as a whole, or its colour turns
  float back = .02 + .98 * pow(1. - sin(up), 5.);
  return mix(vec3(1.), there, back / (back + mix(.05, .11, uLight)));
}
// how much of a point is sky: along the skyline it is a mixture, and there the sailing sky would stop in hard steps
float open(vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0));
  float sum = 0.;
  for (int i = 0; i < 9; i++) sum += skyAt(at + vec2(i % 3 - 1, i / 3 - 1) * one) / 9.;
  return sum;
}
vec3 moment(vec3 a, vec3 b) { return mix(b * b * uTopNight, a * a * uTopDay, uLight); }
// the sky as it stands now, with its clouds
vec3 heaven(vec2 at) {
  vec3 a = texture(uDay, at).rgb, b = texture(uNight, at).rgb;
  return moment(clouds(uCloudsDay, uSkyDay, uStripDay, a, at), clouds(uCloudsNight, uSkyNight, uStripNight, b, at));
}
// shadows of large clouds on the plain: a kilometre across, torn at their edges, sailing at 9 metres a second
float shade(vec2 p) {
  p.x -= windward() * 9. * uTime;
  float v = noise(p * .000105 + .37) * .62 + noise(p * .00031 + .11) * .28 + noise(p * .0011) * .10;
  return smoothstep(.50, .62, v);
}
vec3 land(vec3 light, vec2 at, vec3 dir) {
  float share, near = exact(at, share);
  vec2 p, runs;
  float wet = river(at, runs), reach = near;
  if (wet > 0.) {
    p = afloat(dir);
    reach = min(length(p), 60000.);
    // what the current carries downstream; slack along the banks, and gone where it is too small to see
    vec2 one = vec2(.0045, .0045);
    float slack = min(min(mask(at + one * vec2(1., .3)), mask(at - one * vec2(1., .3))), min(mask(at + one * vec2(0., .8)), mask(at - one * vec2(0., .8))));
    float seen = smoothstep(7000., 1500., reach) * mix(.35, 1., step(.6, slack));
    float ruffle = carried(p, runs, 26., .1) * 1.5 + (carried(p, runs, 9., .5) * 1.7 + carried(p, runs, 3.6, .8) * 1.3 * smoothstep(3000., 900., reach)) * seen;
    float gust = noise(vec2(p.x - windward() * 4. * uTime, p.y) * vec2(.0011, .0016) + .2);
    vec3 above = mirrored(dir, ruffle * .016);
    // in the evening the low sky ahead is gold and rose, and the river lies under it
    above *= mix(vec3(1.10, .97, .92), vec3(1.), uLight);
    light *= mix(vec3(1.), above * (1. + ruffle * .42 * (.5 + gust)), wet);
  } else {
    if (share > .6) reach = mix(reach, smoothFar(at), smoothstep(700., 1500., near)); // the kept distances go in steps
    p = dir.xy * reach;
  }
  // by day the shadows of the clouds cross the land; after sunset nothing throws one
  if (uLight > 0.) {
    float dark = shade(p) * smoothstep(24000., 9000., reach);
    light *= mix(vec3(1.), mix(vec3(1.07), vec3(.43, .455, .50), dark), uLight * mix(1., .35, wet));
  }
  // a gust turns the leaves over, and their paler side shows: on what grows only
  float grows = shrub(at) * smoothstep(5200., 1200., reach);
  if (grows > 0.) {
    vec2 by = vec2(p.x - windward() * 4. * uTime, p.y);
    float gust = noise(by * vec2(.0034, .0021)) * .55 + noise(by * vec2(.011, .0083)) * .45;
    light *= 1. + grows * (smoothstep(.42, .66, gust) - .42) * mix(.17, .15, uLight);
  }
  // clear northern air; in the evening it holds the glow of where the sun went, at the left
  float left = smoothstep(.45, -.55, dir.x);
  vec3 glow = mix(mix(vec3(.085, .070, .105), vec3(.40, .175, .075), left), mix(vec3(.46, .47, .53), vec3(.62, .52, .47), left), uLight);
  return airlight(light, dir, reach, mix(80000., 100000., uLight), glow);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float reach) {
  float sky = open(at);
  if (sky >= .999) return light;
  if (sky <= .001) return land(light, at, dir);
  // on the skyline: the clean sky from just above it and the clean land from just below, as much of each as the point holds
  vec2 up = at - vec2(0., 3.5 / 1200.), down = at + vec2(0., 3. / 1200.);
  if (far(down) < .7 * far(at)) down = at; // a thin far ridge over a near hill: never the hill's own color
  vec3 below = land(moment(texture(uDay, down).rgb, texture(uNight, down).rgb), down, normalize(look(down)));
  return mix(below, heaven(up), smoothstep(.12, .88, sky));
}
`;

export const load = loadPlate("red-tundra", { shader, drift: [2.4, 2.0, 0.7] });

/* The Mosel's bend at Trittenheim among autumn vines (scripts/dev/vineyards-scene.py). Wind: light, from the side the clouds come from. Clouds
   and by day their shadows sail over the valley, gusts run over the vines and turn their leaves, the river slides north, away
   from us, at half a metre a second and shows the clouds of the moment, and mist lies on it, drifts, lifts and thins out.
   Tracks, walls, houses and banks lie still. The map (depth.webp, blue): 0 what lies still, .45 what grows, .7 to 1 the river, and with it
   which way it runs there. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

/** The middle of the river, metres to the right and ahead of the eye; the scene script's "mask" prints it. */
const MIDDLE = [
  [-1500, 1750],
  [-1270, 1210],
  [-987, 907],
  [-700, 725],
  [-430, 688],
  [-178, 808],
  [4, 1043],
  [50, 1337],
  [-57, 1924],
  [-287, 2478],
  [-571, 3007],
  [-830, 3548],
  [-1034, 4112],
  [-1161, 4694],
  [-1032, 5278],
  [-904, 5864],
  [-1078, 6740],
  [-813, 7873],
  [477, 8533],
];
const middle = MIDDLE.map(([x, y]) => `vec2(${x}., ${y}.)`).join(", ");

const shader = /* glsl */ `
const float RIVER = 112.; // metres above the sea, as uEye is
const vec2 MIDDLE[${MIDDLE.length}] = vec2[](${middle});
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
    float beat = uTime / 26. + turn + float(k) * .5, part = fract(beat), much = 1. - abs(part * 2. - 1.);
    vec2 q = p - runs * .6 * 26. * (part - .5) + vec2(floor(beat) * 377., seed * 991. + float(k) * 211.);
    float n = 0.;
    for (int i = 0; i < 4; i++) n += noise((q + runs * (float(i) - 1.5) * size * .8) / (size * 16.));
    sum += (n * .25 - .5) * much;
  }
  return sum;
}
float shrub(vec2 at) { float m = mask(at); return smoothstep(.22, .40, m) * smoothstep(.68, .52, m); }
// where a point of the river lies, in metres: its level is known, the kept distances go in steps
vec2 afloat(vec3 dir) {
  float wide = length(dir.xy), down = -dir.z / wide, t = 4000.;
  for (int i = 0; i < 3; i++) t = (uEye - RIVER) / max(down - t / 14.9e6, .012);
  return dir.xy / wide * t;
}
// from up here a leaf sways by less than a dot: nothing is pushed about, what one sees of the wind is the paler side of the leaves
vec2 stir(vec2 at, float far) { return at; }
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
// shadows of clouds on the valley: some hundred metres across, torn at their edges, sailing at 9 metres a second
float shade(vec2 p) {
  p.x -= windward() * 9. * uTime;
  float v = noise(p * .000135 + .37) * .60 + noise(p * .00041 + .11) * .28 + noise(p * .0014) * .12;
  return smoothstep(.50, .62, v);
}
// metres from a spot to the middle of the river
float off(vec2 p) {
  float best = 1e9;
  for (int i = 0; i < ${MIDDLE.length - 1}; i++) {
    vec2 a = p - MIDDLE[i], b = MIDDLE[i + 1] - MIDDLE[i], c = a - b * clamp(dot(a, b) / dot(b, b), 0., 1.);
    best = min(best, dot(c, c));
  }
  return sqrt(best);
}
// Mist on the river: a blanket with a soft, level top that follows the bend, thickest over the water, thin up the slopes and toward us,
// parted into a few slow banks. What hides a point is all of it between the eye and there; .y says how much of that lies in the light
vec2 mist(vec3 dir, float reach, vec2 pixel) {
  const float TOP = 120.;
  if (dir.z > -.004) return vec2(0.);
  float a = (uEye - RIVER - TOP) / -dir.z, b = min(reach, (uEye - RIVER) / -dir.z);
  if (b <= a) return vec2(0.);
  // nothing beside the valley: three looks at the line through the layer tell
  if (min(off(dir.xy * a), min(off(dir.xy * (a + b) * .5), off(dir.xy * b))) > 700.) return vec2(0.);
  float through = 1., bright = 0., part = (b - a) / 18.;
  float shift = .5 + .30 * (fract(52.9829189 * fract(dot(pixel, vec2(.06711056, .00583715)))) - .5);
  vec2 blown = vec2(-windward() * 1.3, .5) * uTime;
  for (int i = 0; i < 18; i++) {
    vec3 p = dir * (a + part * (float(i) + shift));
    p.z += uEye - RIVER;
    // seen this flat, a round lump would be a level streak: its lumps are long, up and down the valley, as the valley draws them out
    vec2 q = (p.xy + blown) * vec2(1., .30);
    float bank = noise(q / 2300. + .13) * .65 + noise(q / 900. + .4) * .35;
    float curl = noise((q + p.z * vec2(.9, .6)) / 1050. - vec2(0., uTime * .0004)) * .60
      + noise((q + p.z * vec2(-1.3, .9)) / 430. + vec2(uTime * .0006, 0.)) * .40;
    float gone = smoothstep(1250., 3600., p.y); // near us only a breath of it
    float lot = mix(.10, 1., gone) * mix(.22, 1., smoothstep(.36, .62, bank));
    float d = off(p.xy) / mix(130., 250., gone) + .9 * (curl - .5);
    float high = mix(16., 46., gone) + 50. * (curl - .5);
    float thick = lot * exp(-d * d * step(0., d)) * smoothstep(high + 26., high - 18., p.z) * smoothstep(7900., 5200., p.y);
    float lost = exp(-thick * part * .0046 * mix(.75, 1., uLight));
    bright += through * (1. - lost) * (.45 * smoothstep(.36, .64, curl) + .55 * smoothstep(-6., 58., p.z));
    through *= lost;
  }
  return vec2(1. - through, bright);
}
vec3 veiled(vec3 light, vec3 dir, float reach, vec2 pixel) {
  vec2 m = mist(dir, reach, pixel);
  if (m.x <= 0.) return light;
  float high = m.y / m.x;
  // by day the sun is on its tops and its foot is blue with shade; after sunset it holds the rose of the sky
  vec3 white = mix(mix(vec3(.205, .150, .205), vec3(.345, .225, .270), high), mix(vec3(.36, .40, .47), vec3(.88, .85, .79), high), uLight);
  return mix(light, white, m.x * .84);
}
vec3 land(vec3 light, vec2 at, vec3 dir) {
  float share, near = exact(at, share);
  vec2 p, runs;
  float wet = river(at, runs), reach = near;
  if (wet > 0.) {
    p = afloat(dir);
    reach = min(length(p), 60000.);
    vec2 one = vec2(.0045, .0045);
    float slack = min(min(mask(at + one * vec2(1., .3)), mask(at - one * vec2(1., .3))), min(mask(at + one * vec2(0., .8)), mask(at - one * vec2(0., .8))));
    float seen = smoothstep(6000., 1200., reach) * mix(.35, 1., step(.6, slack));
    float ruffle = carried(p, runs, 30., .1) * 1.1 + (carried(p, runs, 11., .5) * 1.2 + carried(p, runs, 4.2, .8) * .8 * smoothstep(2400., 800., reach)) * seen;
    float gust = noise(vec2(p.x - windward() * 3. * uTime, p.y) * vec2(.0013, .0019) + .2);
    vec3 above = mirrored(dir, ruffle * .014);
    light *= mix(vec3(1.), above * (1. + ruffle * .30 * (.4 + gust)), wet);
  } else {
    if (share > .6) reach = mix(reach, smoothFar(at), smoothstep(700., 1500., near)); // the kept distances go in steps
    p = dir.xy * reach;
  }
  // by day the shadows of the clouds cross the valley; after sunset nothing throws one
  if (uLight > 0.) {
    float dark = shade(p) * smoothstep(20000., 8000., reach);
    light *= mix(vec3(1.), mix(vec3(1.05), vec3(.50, .525, .57), dark), uLight * mix(1., .35, wet));
  }
  // a gust turns the leaves over, and their paler side shows: on what grows only
  float grows = shrub(at) * smoothstep(5200., 1000., reach);
  if (grows > 0.) {
    vec2 by = vec2(p.x - windward() * 3.5 * uTime, p.y - .6 * uTime);
    float gust = noise(by * vec2(.0036, .0024)) * .55 + noise(by * vec2(.012, .0091)) * .45;
    light *= 1. + grows * (smoothstep(.42, .66, gust) - .42) * mix(.17, .13, uLight);
  }
  // the damp air of an October valley, blue by day; in the evening it holds the rose of the sky
  vec3 glow = mix(vec3(.225, .125, .155), vec3(.42, .47, .54), uLight);
  light = airlight(light, dir, reach, mix(70000., 74000., uLight), glow);
  return veiled(light, dir, reach, gl_FragCoord.xy);
}
vec3 valley(vec3 light, vec2 at, vec3 dir) {
  float sky = open(at);
  if (sky >= .999) return light;
  if (sky <= .001) return land(light, at, dir);
  // on the skyline: the clean sky from just above it and the clean land from just below, as much of each as the point holds
  vec2 up = at - vec2(0., 3.5 / 1200.), down = at + vec2(0., 3. / 1200.);
  if (far(down) < .7 * far(at)) down = at; // a thin far ridge over a near hill: never the hill's own color
  vec3 below = land(moment(texture(uDay, down).rgb, texture(uNight, down).rgb), down, normalize(look(down)));
  return mix(below, heaven(up), smoothstep(.12, .88, sky));
}
// By day the photographed sky leans to violet and the full autumn to neon under the shared camera (camera.ts): both are calmed a little
vec3 live(vec3 light, vec2 at, vec3 dir, float reach) {
  vec3 c = valley(light, at, dir);
  float grey = dot(c, vec3(.2126, .7152, .0722)), up = skyAt(at);
  vec3 calm = mix(vec3(grey), c, mix(.86, .80, up)) * mix(vec3(1.), vec3(1.05, 1.13, 1.09), up);
  // and the shaded slope on the right is opened, as a photographer opens it: with light, not with haze
  calm *= mix(1. + mix(1.1, .45, smoothstep(.34, .50, abs(at.x - .5))) * exp(-grey / .075), 1., up);
  // after sunset the gold of the vines still shows
  c *= mix(1.20, 1.05, up);
  return max(mix(c, calm, uLight), 0.);
}
`;

export const load = loadPlate("vineyards", { shader, drift: [3.2, 2.8, 0.9] });

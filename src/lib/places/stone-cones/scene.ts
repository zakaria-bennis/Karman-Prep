/* The stone cones of Goreme, Cappadocia, in the middle of April: apricots in flower between them, in the morning and just after sunset
   (scripts/dev/stone-cones-scene.py). Wind: light, 2.5 m/s, to where the clouds go. Clouds and by day their shadows sail over the
   valley, twigs and blossoms stir, a few petals from a tree beside us float past. Rock, soil and grass lie still.
   The mask (depth.webp, blue): 1 where a tree or a bush stands. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// Twigs lean when a gust comes by and tremble on their own. From up here the nearest tree moves by a dot or two, a far one hardly
vec2 stir(vec2 at, float far) {
  if (far > 1500.) return at;
  float gust = noise(vec2(at.x * .7 - windward() * uTime * .016, at.y * 1.3 + uTime * .003));
  float small = noise(at * vec2(6.1, 8.3) + vec2(-windward() * uTime * .045, uTime * .024)) - .5;
  float nod = sin(uTime * 3.1 + noise(at * 5.) * 40.);
  vec2 by = vec2(windward() * (gust - .5) * .0011 + small * .0016 + nod * .00022 * gust, small * .0004) * min(1., 260. / far);
  return at + by * min(mask(at), mask(at + by)); // a leaf never borrows from the rock beside it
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
// shadows of the clouds: some hundred metres across, torn at their edges, sailing at 7 metres a second
float shade(vec2 p) {
  p.x -= windward() * 7. * uTime;
  float v = noise(p * .00019 + .71) * .60 + noise(p * .00052 + .13) * .28 + noise(p * .0017) * .12;
  return smoothstep(.51, .63, v);
}
vec3 land(vec3 light, vec2 at, vec3 dir) {
  float share, near = exact(at, share), reach = smoothFar(at);
  if (abs(reach - near) > near * .06) reach = near;
  vec2 p = dir.xy * reach;
  if (uLight > 0.) light *= mix(vec3(1.), mix(vec3(1.05), vec3(.44, .47, .53), shade(p)), uLight * smoothstep(26000., 9000., reach));
  // a gust turns leaves and blossoms over: on what grows only
  vec2 by = vec2(p.x - windward() * 2.5 * uTime, p.y);
  float gust = noise(by * vec2(.0061, .0037)) * .55 + noise(by * vec2(.019, .013)) * .45;
  light *= 1. + mask(at) * smoothstep(3200., 900., reach) * (smoothstep(.42, .66, gust) - .42) * mix(.22, .17, uLight);
  if (uLight < 1.) {
    // the lilac of the sky lies on everything pale: a camera set for the hour keeps rock the colour of rock, and its shade blue gray
    float level = dot(light, vec3(.3, .5, .2)), lamp = smoothstep(.25, .75, (light.r - light.b) / (light.r + .02)) * smoothstep(.20, .45, light.r);
    vec3 calm = mix(vec3(level), light, .92) * vec3(.98, 1.04, .90);
    light = mix(mix(calm * .80, light, lamp), light, uLight);
  }
  vec3 glow = mix(vec3(.150, .105, .125), vec3(.47, .54, .64), uLight);
  return airlight(light, dir, reach, mix(38000., 48000., uLight), glow);
}
// Loose petals at one distance from us, in metres: they sink about a metre a second, swing, turn, and go with the wind
float petals(vec2 at, vec3 dir, float d, float seed) {
  float cell = .16 * d + .8;
  vec2 p = dir.xz / dir.y * d;
  p.x -= windward() * 2.1 * uTime;
  float lane = floor(p.x / cell), own = fract(sin(lane * 91.7 + seed) * 4375.85);
  p.y += uTime * (.8 + .3 * own) + own * 57.;
  vec2 which = vec2(lane, floor(p.y / cell));
  vec3 r = fract(sin(vec3(dot(which, vec2(12.99, 78.23)), dot(which, vec2(39.35, 11.14)), dot(which, vec2(73.16, 52.24))) + seed) * 43758.55);
  vec2 q = (fract(p / cell) - .5 - (r.xy - .5) * .5) * cell;
  q.x -= .10 * sin(uTime * (1.5 + r.x) + r.z * 40.);
  float turn = uTime * (1.2 + r.y * 1.4) + r.z * 40.;
  q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
  q.y /= .18 + .60 * abs(sin(turn * .8 + r.x * 6.)); // it shows its edge, then its face
  float size = .008 + .004 * r.x, soft = max(.35 * size, d * .0011);
  float some = mix(1., .3, smoothstep(.34, .10, abs(at.x - .5))); // few of them where the words stand
  return step(1. - .055 * some, fract(r.z * 37.)) * smoothstep(size + soft, size - soft, length(q));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float reach) {
  float sky = open(at);
  if (sky >= .999) light = heaven(at);
  else if (sky <= .001) light = land(light, at, dir);
  else {
    // on the skyline: the clean sky from just above it and the clean land from just below, as much of each as the point holds
    vec2 up = at - vec2(0., 3.5 / 1200.), down = at + vec2(0., 2. / 1200.);
    if (far(down) < .7 * far(at) || skyAt(down) > .1) down = at; // a thin far ridge over a near cone: never the cone's own colour
    vec3 below = land(moment(texture(uDay, down).rgb, texture(uNight, down).rgb), down, normalize(look(down)));
    light = mix(below, skyAt(up) > .99 ? heaven(up) : light, smoothstep(.12, .88, sky));
  }
  float some = clamp(petals(at, dir, 5.5, 1.) + petals(at, dir, 9., 7.) + petals(at, dir, 15., 13.), 0., 1.);
  return mix(light, mix(vec3(.20, .165, .175), vec3(.84, .76, .76), uLight), some * .8);
}
`;

export const load = loadPlate("stone-cones", { shader, drift: [2.0, 1.6, 0.6] });

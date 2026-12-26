/* Lake Azas in Tuva, its larches gold in September (scripts/dev/larch-lake-scene.py). Wind: light, 4 m/s, from the left, to where the
   clouds go. Clouds sail, and by day their shadows cross the woods and the lake; breaths of wind darken the water in patches that travel,
   fine ripples run before them, and the lake shows the clouds of the moment. Shores, stones and open bog lie still.
   The map (depth.webp, blue): 0 bare ground and stones, .45 what grows, 1 water. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// how much of a point is water: between the dots of the map, never mixed with the gray of the plants
float water(vec2 at) {
  vec2 size = vec2(textureSize(uDepth, 0)), q = at * size - .5, f = fract(q);
  ivec2 p = ivec2(floor(q)), most = ivec2(size) - 1;
  float wet = 0.;
  for (int i = 0; i < 4; i++) {
    ivec2 by = ivec2(i % 2, i / 2);
    float m = texelFetch(uDepth, clamp(p + by, ivec2(0), most), 0).b;
    wet += step(.75, m) * mix(1. - f.x, f.x, float(by.x)) * mix(1. - f.y, f.y, float(by.y));
  }
  return wet;
}
float plant(vec2 at) { float m = mask(at); return smoothstep(.22, .40, m) * smoothstep(.62, .48, m); }
// where a point of the lake lies, in metres: its level is known, the kept distances go in steps
vec2 afloat(vec3 dir) {
  float wide = length(dir.xy), down = -dir.z / wide, t = 4000.;
  for (int i = 0; i < 4; i++) t = 383.8 / max(down - t / 14.9e6, .008);
  return dir.xy / wide * t;
}
vec2 stir(vec2 at, float far) {
  float wet = mask(at);
  if (wet > .9) { // what the water mirrors trembles, and only water moves into its place
    vec2 p = at * vec2(9., 34.), to = at + vec2((noise(p * .9 + vec2(-windward() * uTime * .010, uTime * .021)) - .5) * .0011, 0.);
    return mask(to) > .9 && mask(to + sign(to - at) * vec2(.0012, 0.)) > .9 ? to : at;
  }
  if (far > 2200.) return at;
  // from up here a crown sways by less than a dot; what one sees of it is a faint life in the nearest ones
  float gust = noise(vec2(at.x * .6 - windward() * uTime * .012, at.y + uTime * .004));
  float small = noise(at * vec2(4.1, 5.3) + vec2(-windward() * uTime * .045, uTime * .019)) - .5;
  return at + plant(at) * smoothstep(2200., 700., far) * vec2(.0008 * small * (.4 + gust), 0.);
}
vec3 overhead(vec2 to) {
  float v = clamp(1. - to.y / radians(MIRROR), .01, .99) * .5;
  vec2 q = vec2(to.x / 6.2832 + .5, v);
  return exp((mix(texture(uMirror, q + vec2(0., .5)).rgb, texture(uMirror, q).rgb, uLight) * 2. - 1.) * 1.4); // 1.4: mirror.py
}
// The lake was drawn under a sky without clouds: here they are laid on it, where they stand by now, drawn out up and down as ripples
// do. They go as fast as the ones over the land (sky.ts); the flatter one looks, the more of them the water gives back
vec3 mirrored(vec3 dir, float tilt) {
  float up = asin(clamp(-dir.z, .004, .54)) + mix(.05, .10, uLight) + tilt, gone = -windward() * radians(.075) * uTime;
  vec3 there = vec3(0.);
  // from 13 spots around, or the few dots of the kept clouds would show on the water as upright bands
  for (int i = 0; i < 13; i++) there += overhead(vec2(atan(dir.x, dir.y) + gone + (mod(float(i) * 5., 13.) - 6.) * .0032, up + (float(i) - 6.) * .009)) / 13.;
  float most = max(there.r, max(there.g, there.b)), all = mix(1.4, 1.7, uLight);
  there = mix(there, vec3(dot(there, vec3(.3, .5, .2))), .35 * uLight) * min(1., all / most); // held back as a whole, or its color turns
  there = mix(vec3(1.), there, mix(1., .6, uLight)); // by day the wind breaks them up: the lake stays deep blue
  float back = .02 + .98 * pow(1. - clamp(-dir.z, 0., 1.), 5.);
  return mix(vec3(1.), there, back / (back + mix(.05, .10, uLight)));
}
// how much of a point is sky: along the skyline it is a mixture, and there the sailing sky would stop in hard steps
float open(vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0));
  float sum = 0.;
  for (int i = 0; i < 9; i++) sum += skyAt(at + vec2(i % 3 - 1, i / 3 - 1) * one) / 9.;
  return sum;
}
vec3 moment(vec3 a, vec3 b) { return mix(b * b * uTopNight, a * a * uTopDay, uLight); }
// the yellow round a low sun must not turn green in our strong colors
vec3 ripe(vec3 c) { return vec3(c.r, mix(c.g, min(c.g, c.r * .74), smoothstep(1.3, 1.9, c.r / max(c.b, .001)) * (1. - uLight)), c.b); }
vec3 heaven(vec2 at) { // the sky as it stands now, with its clouds
  vec3 a = texture(uDay, at).rgb, b = texture(uNight, at).rgb;
  return ripe(moment(clouds(uCloudsDay, uSkyDay, uStripDay, a, at), clouds(uCloudsNight, uSkyNight, uStripNight, b, at)));
}
// shadows of large clouds: a kilometer across, torn at their edges, sailing at 9 meters a second
float shade(vec2 p) {
  p.x -= windward() * 9. * uTime;
  float v = noise(p * .000105 + .61) * .62 + noise(p * .00031 + .23) * .28 + noise(p * .0011) * .10;
  return smoothstep(.50, .62, v);
}
// Lumps of a size in metres, longer across the wind by so much. The kept noise begins again after five lumps: three layers, turned each its
// own way and of sizes that never meet, leave no grid to see
float lumps(vec2 p, float size, float across) {
  p.y /= across;
  float sum = 0.;
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 1.13 + .4, c = cos(a), n = sin(a), k = float(i);
    sum += noise(vec2(c * p.x - n * p.y, n * p.x + c * p.y) / (size * 5. * (1. + .37 * k + .11 * k * k)) + .31 * k) - .5;
  }
  return .5 + sum * .62;
}
// breaths of wind on the lake: broad patches with torn rims, longer across the wind than along it, that travel and slowly change
float breath(vec2 p) {
  vec2 q = vec2(p.x - windward() * 4. * uTime, p.y + uTime * .5);
  float wide = noise(q * vec2(.00062, .00041) + vec2(0., uTime * .0004));
  return smoothstep(.40, .66, wide * .55 + lumps(q, 90., 1.6) * .30 + lumps(q + 700., 30., 2.) * .15);
}
vec3 land(vec3 light, vec2 at, vec3 dir) {
  float share, near = exact(at, share), wet = water(at), reach = near;
  vec2 p;
  if (wet > 0.) {
    p = afloat(dir);
    reach = min(length(p), 60000.);
    float blown = breath(p);
    // ripples run before the wind, finest close by; where they are too small to see the patch alone is left
    vec2 q = vec2(p.x - windward() * 2.2 * uTime, p.y);
    float ripple = (lumps(q, 15., 2.4) - .5) * smoothstep(5200., 1800., reach)
                 + (lumps(vec2(q.x + uTime * windward() * .8, q.y), 6., 2.4) - .5) * smoothstep(2000., 800., reach);
    vec3 lies = mirrored(dir, ripple * .02 + blown * .03);
    lies *= 1. + ripple * mix(.05, .17, blown);
    // ruffled water turns to the higher, darker sky; the calm between lies pale and smooth
    lies *= mix(mix(vec3(1.07, 1.05, 1.03), vec3(.94, 1.04, 1.01), uLight), mix(vec3(.80, .83, .88), vec3(.74, .84, .86), uLight), blown);
    light *= mix(vec3(1.), lies, wet);
  } else {
    if (share > .6) reach = mix(reach, smoothFar(at), smoothstep(700., 1500., near)); // the kept distances go in steps
    p = dir.xy * reach;
  }
  // by day the shadows of the clouds cross the land and the lake; a low evening sun throws none
  if (uLight > 0.) {
    float dark = shade(p) * smoothstep(26000., 10000., reach);
    light *= mix(vec3(1.), mix(vec3(1.06), vec3(.55, .58, .63), dark), uLight * mix(1., .45, wet));
  }
  // a gust turns the soft needles over, and their paler side shows: on what grows only
  float grows = plant(at) * smoothstep(5200., 1200., reach) * (1. - wet);
  if (grows > 0.) {
    vec2 by = vec2(p.x - windward() * 4. * uTime, p.y);
    float gust = noise(by * vec2(.0021, .0013)) * .5 + lumps(by, 22., 1.4) * .5;
    light *= 1. + grows * (smoothstep(.42, .66, gust) - .42) * mix(.17, .15, uLight);
  }
  light *= mix(mix(vec3(1.41, 1.28, 1.16), vec3(1.), wet), vec3(1.), uLight); // the last sun stays on the gold while the sky fades
  // the nearest larches are further turned: gold, where the drawing left them a little green
  light *= mix(vec3(1.), vec3(1.07, .97, .88), plant(at) * smoothstep(3200., 900., reach) * (1. - wet) * uLight);
  // clear northern air, blue between the hills; in the evening it holds the rose of the low sky, gold at the right
  float right = smoothstep(-.15, .55, dir.x);
  vec3 glow = mix(mix(vec3(.23, .175, .23), vec3(.40, .25, .17), right), mix(vec3(.38, .43, .53), vec3(.29, .345, .46), right), uLight);
  return airlight(light, dir, reach, mix(80000., 105000., uLight), glow);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float reach) {
  float sky = open(at);
  if (sky >= .999) return ripe(light);
  if (sky <= .001) return land(light, at, dir);
  // on the skyline: the clean sky from just above it and the clean land from just below, as much of each as the point holds
  vec2 up = at - vec2(0., 3.5 / 1200.), down = at + vec2(0., 3. / 1200.);
  if (far(down) < .7 * far(at)) down = at; // a thin far ridge over a near hill: never the hill's own color
  vec3 below = land(moment(texture(uDay, down).rgb, texture(uNight, down).rgb), down, normalize(look(down)));
  return mix(below, heaven(up), smoothstep(.12, .88, sky));
}
`;

export const load = loadPlate("larch-lake", { shader, drift: [2.4, 2.0, 0.7] });

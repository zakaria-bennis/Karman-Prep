/* Saguaros, brittlebush and palo verde in flower over the Avra Valley, west of Tucson, at half past ten on a morning late in
   April and at sunset, when a storm stands far off (scripts/dev/saguaro-bloom-scene.py). Wind: light, 3 m/s, to the right with
   the clouds. Bushes and their flowers nod; a saguaro weighs six tons and does not. The mask says which is which. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// what sways: the mask says it, but only below the horizon. Above it the mask holds how much of a dot is open sky, in the
// evening (its upper four bits) and by day (the lower four)
float swaying(vec2 at) { return mask(at) * step(look(at).z, -.002); }
vec2 opened(ivec2 p) {
  int code = int(texelFetch(uDepth, clamp(p, ivec2(0), textureSize(uDepth, 0) - 1), 0).b * 255. + .5);
  return vec2(code >> 4, code & 15) / 15.;
}
vec2 opened(vec2 at) {
  vec2 q = at * vec2(textureSize(uDepth, 0)) - .5, f = fract(q);
  ivec2 p = ivec2(floor(q)), x = ivec2(1, 0), y = ivec2(0, 1);
  return mix(mix(opened(p), opened(p + x), f.x), mix(opened(p + y), opened(p + x + y), f.x), f.y);
}
// The moving sky stops up to two dots before a plant's edge, and there the packed sky stood still as a pale rim. a: how
// much of this dot is sky; that much of its light is changed from the packed sky to the sky as it is now
vec3 edged(vec3 light, sampler2D pic, sampler2D strip, sampler2D own, vec4 lies, float top, vec2 at, float a) {
  vec3 sky = vec3(0.);
  float n = 0.;
  for (int i = 1; i <= 24; i++) {
    float turn = float(i) * 2.39996, r = .0006 * sqrt(float(i));
    vec2 to = at + vec2(cos(turn), sin(turn) * 1.6) * r;
    vec2 open_ = opened(ivec2(to * vec2(textureSize(uDepth, 0))));
    float w = step(1.99, open_.x + open_.y) / float(i);
    vec3 c = texture(pic, to).rgb;
    sky += c * c * w;
    n += w;
  }
  if (n <= 0.) return light;
  vec3 c = texture(pic, at).rgb, now = max(texture(own, at).rgb + passing(strip, lies, at) - .5, 0.);
  return (max(c * c - a * sky / n, 0.) + a * now * now) * top; // a plant's own part is never less than black
}
// a lean when a gust comes by, and a nod about once a second; the same sway looks smaller the farther off it is
vec2 stir(vec2 at, float far) {
  float plant = swaying(at);
  if (far > 110. || plant <= .02) return at;
  float nod = sin(uTime * 6. - at.x * 50. + noise(at * 3.) * 9.) * (.3 + noise(vec2(at.x * .8 - uTime * .05, at.y)));
  vec2 lean = (breeze(at, far, 110.) - at) * 1.5 + vec2(nod * .0008, 0.) * smoothstep(110., 25., far);
  return at + lean * plant * min(1., 16. / far);
}
// sheet lightning deep inside the far storm: a slow glow, never a flash, once in some twenty seconds. It takes two
// seconds to come and four to go
float storm(vec3 dir) {
  float t = uTime / 21. + .55, n = floor(t), a = fract(sin(n * 91.7) * 4375.5), b = fract(sin(n * 47.3 + 1.) * 7531.1);
  float s = fract(t) * 21. - 4. * b;
  float pulse = smoothstep(0., 2.2, s) * (1. - smoothstep(2.2, 7., s));
  vec2 off = (dir.xz / dir.y - vec2(-.38 + .34 * a, .13 + .06 * b)) * vec2(4.2, 9.);
  return pulse * exp(-dot(off, off)) * (.6 + .4 * a);
}
// rain that falls out of that storm and dries up before it lands: long soft threads, drawn out by the wind below
float rain(vec3 dir) {
  float x = dir.x / dir.y, up = dir.z / dir.y;
  float lies = x - up * .55 - uTime * .00012;
  float thread = noise(vec2(lies * 1.9, up * .22 + uTime * .0011)) * .6 + noise(vec2(lies * 6.1 + .3, up * .35 + uTime * .0021)) * .4;
  float where = smoothstep(-.47, -.36, x) * smoothstep(-.10, -.26, x);
  return where * smoothstep(.25, .75, thread) * smoothstep(.004, .035, up) * smoothstep(.13, .075, up);
}
// the farthest land that has a part in this point: a twig before the valley carries the valley's light at its edge too
float behind(vec2 at, float one) {
  ivec2 size = textureSize(uDepth, 0), p = ivec2(clamp(at, 0., .9999) * vec2(size));
  float most = 0.;
  for (int i = 0; i < 9; i++) {
    float d = texelFetch(uDepth, clamp(p + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), size - 1), 0).r;
    if (d < .996) most = max(most, d);
  }
  return max(one, NEAR * exp(most * log(FAR / NEAR)));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float share, one = exact(at, share), land = 1. - step(50000., far);
#if defined(CLOUDS_BY_DAY) && defined(CLOUDS_BY_NIGHT)
  vec2 open_ = dir.z > .001 && one < 3000. ? opened(at) : vec2(0.);
  if (max(open_.x, open_.y) > .01) {
    vec3 day = vec3(0.), night = vec3(0.);
    if (uLight > 0.) day = edged(light, uDay, uCloudsDay, uSkyDay, uStripDay, uTopDay, at, open_.y);
    if (uLight < 1.) night = edged(light, uNight, uCloudsNight, uSkyNight, uStripNight, uTopNight, at, open_.x);
    light = mix(night, day, uLight);
    share *= 1. - mix(open_.x, open_.y, uLight);
  }
#endif
  vec2 p = ground(dir, smoothFar(at), 0.);
  // seen so flat, the steps of the stored distance tore every shadow on the valley floor into level dashes. The floor
  // lies 200 m below us and is even: reckon from that
  float floor_ = smoothstep(1800., 3200., one) * smoothstep(-.004, -.010, dir.z);
  p = mix(p, dir.xy * 200. / max(-dir.z, .008), floor_);
  light *= 1. - land * shadows(p, 9.) * .34 * uLight * smoothstep(60., 300., far);
  // where a gust passes, flowers turn their paler side; soil does not
  float wave = noise(vec2(p.x - uTime * 3., p.y * .8) * .012) * .6 + noise(vec2(p.x - uTime * 3.4, p.y) * .034) * .4;
  light *= 1. + land * swaying(at) * (smoothstep(.44, .72, wave) - .3) * .16 * smoothstep(6., 30., far) * smoothstep(900., 300., far);
  // the valley under the storm: its light comes and goes in wide patches, as the cloud lets it through
  float under = noise(vec2(p.x - uTime * 14., p.y * .7) * .000045) * .6 + noise(vec2(p.x - uTime * 14., p.y * .8) * .00013) * .4;
  // (by the distance of the single point: a mixed one drew a thin dark line round every spine)
  light *= 1. - share * (1. - uLight) * smoothstep(1500., 5000., behind(at, one)) * mix(.72, .30, smoothstep(.40, .66, under));
  // the last light is warm: pale soil under a violet cloud would pass for snow
  light *= mix(vec3(1.), vec3(1.05, .95, .80), share * (1. - uLight) * smoothstep(1500., 300., one));
  // and the survey's own hair-thin bands there run together, as they do in a lens
  vec3 near_ = vec3(0.), own = mix(texture(uNight, at).rgb, texture(uDay, at).rgb, uLight);
  for (int i = -2; i <= 2; i++) {
    vec2 to = at + vec2(0., float(i) * .0011);
    near_ += mix(texture(uNight, to).rgb, texture(uDay, to).rgb, uLight) / 5.;
  }
  light *= mix(vec3(1.), clamp(near_ * near_ / max(own * own, .0004), .6, 1.6), smoothstep(4500., 6500., one) * .85 * share * smoothstep(-.012, -.020, dir.z));
  // its scrub is as green at dusk as it was in the morning, only darker
  light *= mix(vec3(1.), vec3(.93, .97, .95), floor_ * share * (1. - uLight));
  float clear = mix(70000., 110000., uLight);
  // a dot on the far skyline is half sky, and half its haze left it dark: a fringe of dashes along the mountains
  light = share > .3 && share < .7 && one > 12000.
    ? airlight(light, dir, one, clear, mix(vec3(.016, .020, .027), vec3(.42, .50, .62), uLight))
    : desertAir(light, at, dir, clear);
  // the photograph's haze is lilac, which belongs to an earlier hour: at half past ten it is white and blue
  light *= mix(vec3(1.), vec3(.90, 1.02, 1.), (1. - share) * uLight * mix(.45, 1., smoothstep(.30, .10, dir.z)));
  if (uLight < 1.) {
    float sky = (1. - share) * (1. - uLight), cloud = dot(light, vec3(.3, .5, .2));
    light *= 1. - sky * rain(dir) * .55;
    light += sky * storm(dir) * vec3(.62, .70, .95) * (.02 + cloud * .55);
  }
  // white words stand on glass before the band of last light: what is brightest is held down, the dark cloud stays
  float loud = max(dot(light, vec3(.2126, .7152, .0722)) - .10, 0.);
  float held = (1. - uLight) * loud * 1.3;
  // yellow light held down would turn olive: it goes to orange, as it does lower down in a real sky
  float gold = held / (1. + held) * smoothstep(.0, .5, (light.r - light.b) / (light.r + light.b + .001));
  return light / (1. + held) * mix(vec3(1.), vec3(1.22, .90, .72), gold);
}
`;

export const load = loadPlate("saguaro-bloom", { shader, drift: [0.08, 0.08, 0.03] });

/* Mount Fuji over Lake Kawaguchi in April, under a cherry tree in flower (scripts/dev/blossom-volcano-scene.py).
 * The mask is where the lake is. Wind: light, a metre a second, from the right: clouds, petals and mist go left with it. */
import { eveningOf } from "@/lib/places/evening";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  vec2 to = at;
  // the boughs near us lift and sink in a breath of wind, the trunk and the far shore stand still
  float bough = smoothstep(13., 9., far) * smoothstep(.62, .30, at.y);
  float gust = noise(vec2(uTime * .05 + at.x * .8, uTime * .017)) - .35;
  to += bough * vec2(sin(uTime * .53 + at.x * 7. + at.y * 3.), .7 * sin(uTime * .41 + at.x * 9.)) * (.0007 + .0013 * gust);
  // slow, low ripples: longer near us, a fine tremble far out
  float lake = mask(at);
  if (lake > .01) {
    vec3 dir = look(at);
    float d = min(uEye / max(-dir.z / dir.y, 1e-4), 3000.);
    vec2 p = vec2((at.x - .5) * 2.6, log(d) * 1.7);
    float a = noise(p * vec2(1.7, 3.0) + vec2(uTime * .006, uTime * .026)) - .5;
    float b = noise(p * vec2(3.9, 8.0) - vec2(uTime * .011, -uTime * .041)) - .5;
    float size = .0052 * smoothstep(420., 12., d) + .0009;
    vec2 by = vec2(b * .25, a + b * .7) * size;
    to += by * lake * mask(at + by) * mask(at + by * 2.); // never onto the bank
  }
  return to;
}
// Loose petals at one distance from us, in metres: they sink about a metre a second, swing, turn, and go left with the
// wind. How much of one covers this point, and how pink it is.
vec2 petals(vec2 at, vec3 dir, float far, float d, float seed) {
  if (far < d) return vec2(0.);
  float cell = .11 * d + .5;
  vec2 p = dir.xz / dir.y * d + uTime * vec2(.85, 0.);
  float lane = floor(p.x / cell);
  float own = fract(sin(lane * 91.7 + seed) * 4375.85);
  p.y += uTime * (1. + .35 * own) + own * 57.;
  vec2 which = vec2(lane, floor(p.y / cell));
  vec3 r = fract(sin(vec3(dot(which, vec2(12.99, 78.23)), dot(which, vec2(39.35, 11.14)), dot(which, vec2(73.16, 52.24))) + seed) * 43758.55);
  vec2 q = (fract(p / cell) - .5 - (r.xy - .5) * .5) * cell;
  q.x -= .10 * sin(uTime * (1.6 + r.x) + r.z * 40.);
  float turn = uTime * (1.2 + r.y * 1.4) + r.z * 40.;
  q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
  float face = abs(sin(turn * .8 + r.x * 6.)); // it shows its edge, then its face
  q.y /= .14 + .60 * face;
  float size = .0085 + .0045 * r.x;
  float open = mix(1., .3, smoothstep(.34, .10, abs(at.x - .5))); // few of them where the words stand
  float soft = max(.35 * size, d * .0011);
  return vec2(step(1. - .10 * open, fract(r.z * 37.)) * smoothstep(size + soft, size - soft, length(q)), fract(r.x * 17.) * (1.2 - .5 * face));
}
// The small town on the far shore, as its lamps are seen from here: in groups, most of them warm, each low among the
// trees, and drawn out long in the water under it, where every ripple breaks it.
vec3 lamps(vec2 at, vec3 dir, float far, float lake) {
  vec3 all = vec3(0.);
  float x = dir.x / dir.y, z = dir.z / dir.y;
  if (abs(z + .0016) > .075 || (lake < .5 && (far < 700. || far > 9000.))) return all;
  for (int k = 0; k < 3; k++) {
    float wide = k == 0 ? .0052 : k == 1 ? .0110 : .0900;
    float cell = floor(x / wide);
    vec3 r = fract(sin(vec3(cell * 12.99, cell * 39.35, cell * 73.16) + float(k) * 5.1) * 43758.55);
    // three small groups close together, long dark shore between them
    float cx = cell * wide;
    float town = exp(-pow((cx + .335) / .034, 2.)) + .9 * exp(-pow((cx - .118) / .020, 2.)) + exp(-pow((cx - .395) / .046, 2.));
    if (r.x > (k == 2 ? .16 : .0) + (k == 0 ? .42 : .30) * town) continue;
    float off = x - (cell + .3 + .4 * r.y) * wide, high = (2.5 + (k == 1 ? 30. * r.y * r.z : 5. * r.z)) / 1150.; // a few stand up the slope
    float power = (.05 + 1.0 * pow(r.z, 4.)) * (k == 2 ? 1.5 : 1.);
    float room = .4 * pow(.3 * wide, 2.); // its glow is round, and ends before the next one's room
    vec3 warm = r.z > .76 && r.z < .83 ? vec3(.72, .88, 1.) : r.z < .90 ? vec3(1., .70, .40) : vec3(1., .80, .56);
    float up = z + uEye / 1150. - high;
    if (lake < .5) {
      float away = off * off + up * up;
      all += warm * power * (exp(-away / .0000007) * 2.2 + exp(-away / min(room, .000012)) * .16 + exp(-away / min(room, .00016)) * .006);
    } else {
      float down = -z - high; // its image starts as deep as it stands high, and trails toward us
      float shake = (noise(vec2(z * 90., uTime * .21 + r.x)) - .5) * .0022;
      float broken = smoothstep(.30, .62, noise(vec2(z * 210. + uTime * .16, r.y * 9. + x * 4.)));
      all += warm * power * exp(-pow((off + shake) / .0010, 2.)) * smoothstep(-.0010, .0015, down) * exp(-max(down, 0.) / .016) * mix(.35, 1., broken) * .55;
    }
  }
  return all;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 petal = mix(vec3(.150, .150, .185), vec3(.86, .76, .78), uLight);
  vec2 near = petals(at, dir, far, 5., 1.), next = petals(at, dir, far, 8.5, 7.), last = petals(at, dir, far, 14., 13.);
  float some = near.x * .8 + next.x * .85 + last.x * .8;
  petal *= mix(vec3(1.), vec3(1., .72, .80), clamp(near.x * near.y + next.x * next.y + last.x * last.y, 0., 1.));
  float lake = mask(at);
  // the moonlit sky lies in the water a little darker than it is, and as blue
  light *= mix(vec3(1.), mix(vec3(.62, .78, .90), vec3(1.), uLight), lake);
  // the night air between us and the mountain
  float away = smoothstep(4000., 14000., far) * (1. - step(50000., far));
  light = mix(light, vec3(.026, .050, .085), away * .46 * (1. - uLight));
  // the trees keep the moon off the bank and off each other: what stands near us is nearly dark, but for a few edges
  float close = smoothstep(60., 14., far) * (1. - uLight);
  float shone = smoothstep(.02, .16, dot(light, vec3(.3, .5, .2)));
  light *= 1. - close * mix(.74, .40, shone);
  // the last of the morning mist along the foot of the far shore, higher here, gone there, and the water shows it too
  float roll = noise(vec2(at.x * 1.6 + uTime * .0030, uTime * .0016)) * .55 + noise(vec2(at.x * 4.7 + uTime * .0062, 3.)) * .30 + noise(vec2(at.x * 11. + uTime * .0090, .6)) * .15;
  float high = lake > .5 ? -dir.z / dir.y * 1150. - uEye : uEye + dir.z / dir.y * 1150.;
  float top = 3. + 22. * noise(vec2(at.x * 3.1 + uTime * .0045, .2 + uTime * .0010)) * roll;
  float where = lake > .5 ? step(-dir.z / dir.y, .09) : smoothstep(700., 1300., far) * (1. - step(50000., far));
  float mist = where * smoothstep(.30, .85, roll) * exp(-pow(max(high, 0.) / top, 1.4)) * (lake > .5 ? .6 : 1.);
  light = mix(light, mix(vec3(.030, .044, .060), vec3(.60, .66, .74), uLight), mist * .34);
  return mix(light, petal, clamp(some, 0., 1.) * .85);
}
// How much of the sky the water shows here. The picture was drawn with its ripples, so its own mirror tells: the sky in it is
// bright, the woods and the bare slopes are dark. Toward the left, where the moon stood, all of it is brighter. Snow is as
// bright as the sky, so there the mountain's own outline tells, thrown up and down by level ripples.
float mirrored(vec2 at) {
  vec3 own = pow(texture(uNight, at).rgb, vec3(2.));
  float full = .088 + .16 * smoothstep(.50, .10, at.x);
  vec3 dir = look(at);
  dir /= dir.y;
  float up = -dir.z, beside = 0., below = 0., outline = 0.;
  float rows = noise(vec2(dir.x * 2.3 + uTime * .006, up * 23. - uTime * .016)) + .5 * noise(vec2(dir.x * 5.1 - uTime * .011, up * 47. + uTime * .027)) - .75;
  for (int i = -5; i < 6; i++) {
    vec2 there = clamp(onPicture(vec3(dir.x, 1., max(up + .006 * float(i), .002))), .001, .999);
    float bough = step(far(there), 300.); // the boughs over us lie elsewhere in it
    if (i < 0) below += max(skyAt(there), bough * step(.08, up)) / 5.;
    else beside += max(skyAt(there), bough) / 6.;
    there = clamp(onPicture(vec3(dir.x, 1., max(up + .011 * rows + .0003 * float(i), .002))), .001, .999);
    outline += max(skyAt(there), bough) / 11.;
  }
  float open = smoothstep(.62, .82, dot(own, vec3(.2126, .7152, .0722)) / full) * smoothstep(0., .5, beside);
  open = mix(open, 1., smoothstep(.4, 1., below));
  return mix(open, outline, smoothstep(.325, .331, at.x) * smoothstep(.622, .616, at.x));
}
// the lamps are not dimmed by the evening: they shine in it
vec3 lit(vec3 light, vec2 at, vec3 dir, float far) {
  return uLight < 1. ? light + lamps(at, dir, far, mask(at)) * (1. - uLight) : light;
}
`;

const EVENING = eveningOf({
  band: [0.235, 0.118, 0.048],
  above: [0.02, 0.04, 0.074],
  at: 0.03,
  thick: 0.1,
  high: 0.5,
  side: 0.25,
  land: [0.54, 0.54, 0.6],
  own: 0.5,
  snow: [0.062, 0.036, 0.026],
  water: 0.9,
  mirror: "mirrored",
  soft: true,
});

export const load = loadPlate("blossom-volcano", {
  shader: shader + EVENING,
  drift: [0.1, 0.08, 0.05],
});

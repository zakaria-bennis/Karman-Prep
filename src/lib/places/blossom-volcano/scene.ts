/* Mount Fuji over Lake Kawaguchi in April, under a cherry tree in flower (scripts/dev/blossom-volcano-scene.py).
 * The mask is where the lake is. Wind: light, a metre a second, from the right: clouds, petals and mist go left with it. */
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
    float d = min(far, uEye / max(-dir.z / dir.y, 1e-4));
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
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 petal = mix(vec3(.150, .150, .185), vec3(.86, .76, .78), uLight);
  vec2 near = petals(at, dir, far, 5., 1.), next = petals(at, dir, far, 8.5, 7.), last = petals(at, dir, far, 14., 13.);
  float some = near.x * .8 + next.x * .85 + last.x * .8;
  petal *= mix(vec3(1.), vec3(1., .72, .80), clamp(near.x * near.y + next.x * next.y + last.x * last.y, 0., 1.));
  // a last thread of morning mist along the foot of the far shore
  float roll = noise(vec2(at.x * 2.2 + uTime * .0035, uTime * .0016)) * .6 + noise(vec2(at.x * 6.1 + uTime * .0050, 3.)) * .4;
  float mist = smoothstep(700., 1300., far) * (1. - step(50000., far)) * smoothstep(.35, .8, roll) * exp(-abs(uEye + dir.z * 1150. - 6.) / 9.);
  light = mix(light, mix(vec3(.030, .044, .060), vec3(.66, .69, .74), uLight), mist * .45);
  return mix(light, petal, clamp(some, 0., 1.) * .85);
}
`;

export const load = loadPlate("blossom-volcano", { shader, drift: [0.1, 0.08, 0.05] });

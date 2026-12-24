/* A village pond in Bengal in the monsoon rain, palms round it (scripts/dev/rain-pond-scene.py).
 * Wind: light, 2 metres a second, from the left: it slants the rain and sways the palms. */
import { loadPlate } from "@/lib/places/plate";
import { STREAM } from "@/lib/places/streams";
import { ALIVE } from "@/lib/places/streamsAlive";

const shader = /* glsl */ `
#define CURRENT 0.
#define REACH .02
#define BED 0.
${STREAM}
${ALIVE}
/** The rings of raindrops: every hand's width of the pond is struck about once in a second and a half. A drop's ring
 *  opens .23 metres a second, the slowest a ripple can run, and is gone within the second. "x, y": how it bends the
 *  mirror, "z": the light on its rim. */
vec3 struck(vec2 p) {
  vec3 all = vec3(0.);
  for (int k = 0; k < 3; k++) {
    float size = .26, own = float(k) * 17.;
    vec2 q = p / size + vec2(own * .37, own * .61), cell = floor(q);
    float when = chance(dot(cell, vec2(1., 57.)) + own), often = 1.2 + .9 * when;
    float turn = uTime / often + when * 7., n = floor(turn), age = fract(turn) * often;
    float at = dot(cell, vec2(1., 57.)) + own + n * 3.1;
    // it stays inside its own square, or it would be cut off at the edge
    vec2 off = (q - cell - .5 - (vec2(chance(at), chance(at + 9.)) - .5) * .30) * size;
    float r = length(off), front = .23 * age;
    float wave = exp(-pow((r - front) / .011, 2.)) - .55 * exp(-pow((r - front + .020) / .013, 2.));
    wave *= exp(-age * 5.2) * smoothstep(.0, .03, age) * smoothstep(.10, .075, r);
    all += vec3(off / max(r, .004) * wave, wave);
    // the drop that jumps back up where it struck
    all.z += 1.6 * exp(-r * r / .00005) * smoothstep(.05, .08, age) * smoothstep(.20, .14, age);
  }
  return all;
}
vec2 stir(vec2 at, float far) {
  vec2 to = at + lean(at, far, .0022);
  float w = wet(at);
  if (w > 0.) {
    vec2 p = onWater(look(at), 0.);
    vec2 by = mirrored(at, ripples(p, far) * .0040);
    by += struck(p).xy * vec2(.010, .016) * smoothstep(16., 5., far);
    to += by * w * wet(at + by);
  }
  return to;
}
/** Rain between here and there: at each distance streaks as long as a drop falls (6.5 metres a second) in a 50th of a
 *  second, slanted by the wind, fine and faint. */
float rain(vec2 at, float far) {
  float wide = uPlate.x / uPlate.y, sum = 0.;
  for (int k = 0; k < 5; k++) {
    float away = 1.8 * pow(1.7, float(k));
    if (away > far) continue;
    float tall = 2. * uHalf * away / wide; // metres from top to bottom there
    vec2 p = vec2(at.x * wide * tall, at.y * tall);
    p.x -= p.y * .28; // two metres a second aside, six and a half down
    p.y -= uTime * 6.5;
    float lane = floor(p.x / .055), own = chance(lane + float(k) * 71.);
    float y = p.y / 1.9 + own * 9., n = floor(y);
    float there = chance(n * 13. + lane + float(k) * 31.);
    float x = fract(p.x / .055) - .2 - .6 * chance(n + lane * 3.);
    float dot_ = 2. * uHalf * away / uSize.x; // how wide one dot of the screen is there
    float thin = max(.0011, dot_ * .8);
    float s = fract(y) * 1.9 - there * 1.6;
    float streak = smoothstep(0., .05, s) * smoothstep(.13, .10, s) * exp(-pow(x * .055 / thin, 2.));
    sum += streak * step(.18, there) * .0011 / thin;
  }
  return sum;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float w = wet(at);
  if (w > 0.) {
    light *= 1. + clamp(ripples(onWater(dir, 0.), far).y * .07, -.25, .25) * w;
    vec3 sky = mix(vec3(.046, .051, .055), vec3(.62, .68, .70), uLight);
    // far off the single rings run together into a dull, trembling gray
    float dull = smoothstep(6., 22., far) * (.75 + .5 * noise(vec2(at.x * 9., log(far) * 5. + uTime * .13)));
    light = mix(light, sky * .55, w * dull * .16);
    light += sky * struck(onWater(dir, 0.)).z * w * smoothstep(17., 5., far) * .34;
  }
  // the air itself is full of water, more in some gusts than in others
  float gust = .75 + .5 * noise(vec2(at.x * .8 - uTime * .010, .3 + uTime * .004));
  vec3 air = mix(vec3(.038, .043, .046), vec3(.66, .71, .72), uLight);
  light = mix(light, air, 1. - exp(-min(far, 160.) / mix(190., 185., uLight) * gust));
  return light + air * min(rain(at, far), 1.) * .30;
}
`;

export const load = loadPlate("rain-pond", { shader, drift: [0.035, 0.035, 0.015] });

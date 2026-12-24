/* Blocks of old glacier ice on a black beach, with the first sun behind them (scripts/dev/black-sand-ice-scene.py).
 * The mask is where the sea is. */
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  vec2 to = at;
  vec3 dir = look(at);
  float d = min(uEye / max(-dir.z / dir.y, 1e-4), 3000.);
  float water = mask(at);
  if (water > .01) { // the sea lifts and settles a very little; the ice and the sand lie still
    vec2 p = vec2((at.x - .5) * 2.7, log(d) * 1.2);
    float a = noise(p * vec2(1.4, 2.6) + vec2(uTime * .0050, uTime * .0240)) - .5;
    float b = noise(p * vec2(3.4, 7.4) - vec2(uTime * .0090, -uTime * .0400)) - .5;
    vec2 by = vec2(b * .25, a + b * .7) * (.0020 * smoothstep(400., 14., d) + .0005);
    to += by * water * mask(at + by) * mask(at + by * 2.);
  }
  return to;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float d = min(uEye / max(-dir.z / dir.y, 1e-4), 3000.);
  vec2 on = vec2(dir.x / dir.y * d, d);
  float water = mask(at);
  // the swell comes in out of the dark in long low backs, and each of them passes the light on to the next
  float bend = noise(on / vec2(160., 90.) + uTime * .0016) - .5;
  float back = sin(log(d) * 26. + bend * 9. + uTime * .42) * .5 + .5;
  float lane = noise(vec2(on.x / 120. + bend * .4, log(d) * .9 + uTime * .0120)) * .65
             + noise(vec2(on.x / 38. - bend * .3, log(d) * 2.3 + uTime * .0210)) * .35;
  light *= 1. + water * ((lane - .5) * .62 + (back - .5) * .12 * smoothstep(900., 60., d));
  // a thin film of water still runs off the sand near by, and what it mirrors comes and goes
  float beach = (1. - water) * step(dir.z, -.006) * smoothstep(40., 3., far);
  float level = smoothstep(.16, -.02, uEye + dir.z / dir.y * far * dir.y); // low sand is wet, high sand is dry
  float film = noise(on / vec2(2.6, 5.) + vec2(uTime * .0040, uTime * .0170)) - .5;
  light *= 1. + beach * level * film * .40;
  // the breath of the surf hangs over the sea and drifts along the shore
  float roll = noise(vec2(at.x * 1.1 - uTime * .0042, uTime * .0013)) * .6 + noise(vec2(at.x * 3.6 - uTime * .0085, .3)) * .4;
  float spray = smoothstep(60., 1200., far) * smoothstep(.28, .74, roll) * exp(-pow(max(dir.z / dir.y, 0.) / .030, 1.3));
  return mix(light, mix(vec3(.034, .047, .064), vec3(.88, .62, .48), uLight), spray * .34);
}
`;

export const load = loadPlate("black-sand-ice", { shader, drift: [0.09, 0.07, 0.03] });

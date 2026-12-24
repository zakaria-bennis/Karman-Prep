/* What lives round a warm, still water (lily-lake, cypress-swamp, mangrove-creek): leaves in a light breeze, low mist,
 * fireflies, a leaf that falls now and then. Pieces of GLSL for a place's `stir` and `live`; they go after WATER. */

/** `leaves(at, much)`: how far the breeze moves the leaves there; gusts pass through from the left. `moss(at, much)`: the same
 *  for what hangs: slower, and only from side to side. `mist(light, at, dir, far, high, thick, colour)`: thin mist lying on the
 *  water up to about `high` metres, wandering; `thick`: how much of it there is over 100 metres.
 *  `fireflies(light, at)`: a few, low over the banks, each glowing and fading in its own time; for warm nights.
 *  `falling(light, at, colour, floor)`: small leaves on their way down to the water at `floor` (0 top, 1 bottom). */
export const SHORE = /* glsl */ `
float gustAt(vec2 at) {
  return smoothstep(.32, .74, noise(vec2(at.x * .62 - uTime * .021, at.y * .35 + uTime * .006)));
}
vec2 leaves(vec2 at, float much) {
  float gust = gustAt(at);
  vec2 slow = vec2(noise(at * vec2(2.3, 1.7) + vec2(-uTime * .030, uTime * .011)), noise(at * vec2(1.9, 2.6) + vec2(uTime * .017, .4))) - .5;
  vec2 quick = vec2(noise(at * vec2(9., 13.) + vec2(uTime * .13, -uTime * .08)), noise(at * vec2(11., 8.) + vec2(-uTime * .10, uTime * .14) + .5)) - .5;
  return (slow * vec2(1.6, .7) * (.35 + gust) + quick * (.35 + .8 * gust)) * much;
}
vec2 moss(vec2 at, float much) {
  float gust = gustAt(at);
  float swing = sin(uTime * .9 + noise(at * vec2(3.1, .6)) * 14.) + .5 * sin(uTime * 1.43 + noise(at * vec2(5.3, .9) + .3) * 17.);
  return vec2((gust - .35) * .9 + swing * (.25 + .45 * gust), 0.) * much;
}
vec3 mist(vec3 light, vec2 at, vec3 dir, float far, float high, float thick, vec3 colour) {
  far = min(far, 400.);
  // how much of the way to that point lies in the mist, which thins out upward
  float a = uEye, b = max(uEye + dir.z * far, 0.);
  float lies = abs(b - a) < .05 ? exp(-a / high) : high * abs(exp(-min(a, b) / high) - exp(-max(a, b) / high)) / abs(b - a);
  vec2 p = vec2(at.x * .8 - uTime * .0042, log(far + 4.) * .21 + uTime * .0011);
  float drift = noise(p) * .6 + noise(p * vec2(2.7, 2.1) + vec2(-uTime * .0051, uTime * .0016)) * .4;
  float much = 1. - exp(-thick * far / 100. * lies * (.25 + 2.1 * smoothstep(.28, .74, drift)));
  return mix(light, colour, much);
}
vec3 fireflies(vec3 light, vec2 at) {
  float night = 1. - uLight;
  if (night <= 0.) return light;
  float wide = uPlate.x / uPlate.y;
  for (int i = 0; i < 16; i++) {
    float n = float(i);
    vec4 h = fract(sin(vec4(n * 12.99, n * 78.23, n * 37.72, n * 9.15) + 1.7) * 43758.5);
    // they keep to both sides, away from the words
    float side = h.x < .5 ? h.x * .56 : 1. - (1. - h.x) * .56;
    vec2 spot = vec2(side + .016 * sin(uTime * (.09 + .07 * h.z) + n) + .007 * sin(uTime * .31 + n * 2.),
                     .40 + .24 * h.y + .012 * sin(uTime * (.13 + .06 * h.w) + n * 3.));
    float glow = pow(max(sin(uTime * (.42 + .25 * h.w) + h.z * 6.28), 0.), 5.);
    vec2 d = (at - spot) * vec2(wide, 1.);
    float size = .0011 + .0012 * h.y, r2 = dot(d, d) / (size * size);
    light += vec3(.85, .95, .22) * night * glow * (1.1 * exp(-r2) + .055 / (1. + r2 * .06));
  }
  return light;
}
vec3 falling(vec3 light, vec2 at, vec3 colour, float ground) {
  float wide = uPlate.x / uPlate.y;
  for (int i = 0; i < 11; i++) {
    float n = float(i), lasts = 19. + 13. * fract(n * .618);
    float turn = uTime / lasts + fract(n * .377), down = fract(turn), go = floor(turn) + n * 17.;
    vec3 h = fract(sin(vec3(go * 12.99, go * 78.23, go * 37.72)) * 43758.5);
    vec2 spot = vec2(h.x + .020 * sin(uTime * .7 + n * 2.) + .05 * down, mix(-.05, ground + .22 * h.y, down));
    float a = uTime * (.5 + h.z) + n;
    vec2 d = (at - spot) * vec2(wide, 1.);
    d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d / (.0016 + .0032 * h.y * h.y);
    float leaf = smoothstep(1.3, .7, length(d * vec2(.45, 1.6 + sin(uTime * 1.3 + n))));
    light = mix(light, colour * mix(.10, 1., uLight) * (.6 + .5 * h.z), leaf * smoothstep(0., .04, down) * smoothstep(1., .97, down) * .9);
  }
  return light;
}
`;

/* What lives round a warm, still water (lily-lake, cypress-swamp, mangrove-creek): leaves in a light breeze, low mist,
 * fireflies, a leaf that falls now and then. Pieces of GLSL for a place's `stir` and `live`; they go after WATER. */

/** `leaves(at, much)`: how far the breeze moves the leaves there; gusts pass through from the left. `moss(at, much)`: the same
 *  for what hangs: slower, and only from side to side. `mist(light, at, dir, far, high, thick, colour)`: thin mist lying on the
 *  water up to about `high` metres, wandering; `thick`: how much of it there is over 100 metres.
 *  `fireflies(light, at)`: a few, low over the banks, each glowing and fading in its own time; for warm nights.
 *  `falling(light, at, colour)`: small leaves on their way down to the water, and lying on it for a while. */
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
vec3 falling(vec3 light, vec2 at, vec3 colour) {
  if (unbroken.x >= 0.) at = unbroken; // the leaf falls before the water, not in its mirror
  float wide = uPlate.x / uPlate.y, tall = 2. * uHalf / wide, there = soft(at);
  for (int i = 0; i < 9; i++) {
    float n = float(i), every = 27. + 9. * fract(n * .618);
    float turn = uTime / every + fract(n * .377), go = floor(turn) + n * 17., since = fract(turn) * every;
    vec3 h = fract(sin(vec3(go * 12.99, go * 78.23, go * 37.72)) * 43758.5);
    // it hangs somewhere between 5 and 30 metres off and sinks a metre a second: near ones are large and soon down
    float off = 5. * pow(6., h.y), top = uEye + off * (tall * .5 + tan(uPitch)) + .3, down = min(since, top);
    float lies = smoothstep(0., .4, since - top);
    if (there < off) continue;
    // it swings to and fro and goes with the wind; on the water it rides on slowly
    float side = (h.x * 2. - 1.) * uHalf * off + .30 * down + .05 * max(since - top, 0.) + .16 * sin(down * 2.3 + n) * (1. - lies);
    vec3 p = pitched(vec3(side, off, top - down - uEye), -uPitch);
    vec2 spot = vec2(.5 + p.x / p.y / uHalf * .5, .5 - p.z / p.y / tall);
    float a = down * (1.1 + h.z) + n;
    vec2 d = (at - spot) * vec2(wide, 1.);
    d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d / (.020 / off / tall);
    if (lies > 0.) d = mix(d, (at - spot) * vec2(wide, 1. / max(uEye / off, .1)) / (.020 / off / tall), lies);
    float leaf = smoothstep(1.3, .7, length(d * mix(vec2(.45, 1.4 + .8 * sin(down * 3.1 + n)), vec2(.6, .9), lies)));
    light = mix(light, colour * mix(.10, 1., uLight) * (.6 + .5 * h.z), leaf * (1. - smoothstep(6., 9., since - top)) * .9);
  }
  return light;
}
`;

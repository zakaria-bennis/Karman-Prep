/**
 * The one camera all the live places are seen through (plate.ts and clouds/shader.ts put it at the end of their own
 * drawing). Its colour is the founder's choice of 2026-12-24, "a lot more vibrant": the stronger of the two he
 * was shown. Change it only here, then take every place's stills again (scripts/dev/place-stills.mjs).
 */
export const CAMERA_LOOK = /* glsl */ `
vec3 sensor(vec2 at) {
  vec3 q = fract(vec3(floor(at).xyx) * vec3(.1031, .103, .0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
// c: the light that arrives; p: where on the screen, 0 to 1; day: 1 by day, 0 by night
vec3 camera(vec3 c, vec2 p, vec2 size, float day) {
  // a camera's own answer to light: firm darks, a straight middle, lights that roll over and lose their colour
  c *= mix(1., 1.10, day);
  c = .18 * pow(max(c, 0.) / .18, vec3(mix(1.3, 1.32, day)));
  c = pow(clamp(c * (1. + c / 25.) / (1. + .8 * c), 0., 1.), vec3(1. / 2.2));
  float l = dot(c, vec3(.2126, .7152, .0722));
  // full colours: what is pale gains the most, what is strong already is left as it is
  float strong = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
  c = clamp(l + (c - l) * (1. + mix(1.2, 1.6, day) * (1. - smoothstep(.1, .75, strong))), 0., 1.);
  c = l + (c - l) * (1. - .35 * clamp((l - .75) * 4., 0., 1.));
  // the lens gives a little less light toward its corners, and a sensor is never quite even
  vec2 off = (p - .5) * size / max(size.x, size.y);
  c *= 1. - .34 * dot(off, off);
  // its noise: no pattern in it, a little soft, a little of it in colour, and stronger at night
  vec3 noise = (sensor(gl_FragCoord.xy) + sensor(gl_FragCoord.xy + vec2(1., 0.)) + sensor(gl_FragCoord.xy + vec2(0., 1.))
    + sensor(gl_FragCoord.xy + 1.)) / 4. - .5;
  noise = mix(vec3(dot(noise, vec3(1. / 3.))), noise, .35);
  return c + noise * mix(.11, .075, day) * (1. - .6 * l);
}
`;

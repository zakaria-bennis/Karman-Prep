/** The night sky over a state's scene, in the graphics card's own language: two sizes of star and the Milky Way,
 *  looking the way `d`. It needs `hash`, `cloud` and uTime from the scene's own shaders. */
export const STARS = /* glsl */ `
vec3 stars(vec3 d) {
  // turned, so the pole of the grid is out of sight
  vec3 e = normalize(vec3(d.x * .8 + d.y * .6, d.y * .8 - d.x * .6, d.z));
  vec2 g = vec2(atan(e.x, -e.z), asin(e.y));
  vec3 c = vec3(0.);
  float band = exp(-pow((e.y + e.x * .35 - .52) * 3.4, 2.));
  float dust = cloud(g * vec2(3.2, 5.) + 3.);
  c += vec3(.30, .34, .48) * band * (smoothstep(.22, .75, dust) * .52 + .10) * (1. - smoothstep(.42, .66, cloud(g * vec2(5., 9.) + 31.)) * .55);
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? 46. : 105.;
    vec2 cell = floor(g * k), f = fract(g * k) - .5;
    float h = hash(cell + float(i) * 17.);
    vec2 off = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - .5) * .6;
    float size = (i == 0 ? .075 : .10) * (.6 + h);
    float on = step(i == 0 ? .86 : .80 - band * .28, h);
    float wink = .78 + .22 * sin(uTime * (1. + h * 2.) + h * 50.);
    c += mix(vec3(.75, .84, 1.), vec3(1., .92, .80), hash(cell + 1.3)) * on * smoothstep(size, size * .2, length(f - off)) * wink * (i == 0 ? .95 : .55);
  }
  return c;
}
`;

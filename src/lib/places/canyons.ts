/** What the canyon places share in their shaders. `lifted` opens the deep shade by day, so that the glass the
 *  portal's words stand on never goes murky (measured by scripts/dev/place-stills.mjs); bright rock keeps its
 *  contrast, and evenings stay as dark as they are. */
export const SHADE = /* glsl */ `
vec3 lifted(vec3 light, float much) {
  return light * (1. + uLight * much * exp(-dot(light, vec3(.3, .55, .15)) / .07));
}
// for shade so deep that nothing is left in it to brighten: a little of the sky's light, as leaves let through
vec3 dappled(vec3 light, float much) {
  return light + uLight * much * vec3(.0185, .0200, .0165) * exp(-dot(light, vec3(.3, .55, .15)) / .05);
}
`;

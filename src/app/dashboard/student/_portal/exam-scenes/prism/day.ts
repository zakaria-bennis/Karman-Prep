// The same glass on a pale oak table in a bright room: the sun's line is thin and white, and the colors lie on the wood
// like water.
import { glass } from "./glass";

export const open = glass({
  table: "day",
  dust: 0.25,
  shine: 0.3,
  hush: 1,
  code: `
// in a bright room a color does not add much light: it takes the place of the white that was there
vec3 fall(vec3 room, vec3 light, float relief){
  float top = max(light.r, max(light.g, light.b)), strong = 1.0 - exp(-top * 2.4);
  vec3 hue = mix(vec3(1.0), light / (top + 1e-4), 0.66 * strong);
  vec3 white = vec3(min(light.r, min(light.g, light.b)));
  return room * vec3(1.22, 1.26, 1.30) * hue * (1.0 + (0.40 * strong + 0.30 * top) * max(relief, 0.0)) + white * 0.7;
}
vec3 finish(vec3 c){
  c *= 1.9; float top = max(c.r, max(c.g, c.b)) + 1e-4; c *= (1.0 - exp(-top)) / top;
  return pow(c, vec3(1.0 / 2.1));
}`,
});

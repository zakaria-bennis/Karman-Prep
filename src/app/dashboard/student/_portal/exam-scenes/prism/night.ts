// A dark room, one thin line of light on a linen cloth, and a prism in its way.
import { glass } from "./glass";

export const open = glass({
  table: "night",
  dust: 0.9,
  shine: 0.55,
  hush: 0.5,
  code: `
vec3 fall(vec3 room, vec3 light, float relief){
  return room * (vec3(0.030, 0.045, 0.085) + light * max(relief, 0.0) * 0.95);
}
// bright light keeps its color: it is the whole that turns down, not red, green and blue each by itself
vec3 finish(vec3 c){
  c *= 1.35; float top = max(c.r, max(c.g, c.b)) + 1e-4; c *= (1.0 - exp(-top)) / top;
  c = mix(c, vec3(max(c.r, max(c.g, c.b))), 0.16 * smoothstep(0.6, 3.0, top));
  return pow(c, vec3(1.0 / 2.0));
}`,
});

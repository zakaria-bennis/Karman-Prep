// By night the moon stands behind it: silver hairs on deep blue, with the last warm lights far off in the grass.
import { openMeadow } from "./meadow";

export const open = openMeadow({
  light: "night",
  seeds: { beam: [0.62, 0.78, 1.05], sky: [0.03, 0.05, 0.1], husk: [0.3, 0.22, 0.16] },
  sun: { wide: [5.2, 0.95], narrow: [2.0, 1.0] },
  paint: `
vec3 field(vec2 q){
  vec3 c = bokeh(q); float g = dot(c, vec3(0.3, 0.6, 0.1)); vec3 warm = max(c - 0.22, 0.0) * vec3(0.55, 0.30, 0.12);
  c = mix(vec3(g), c, 0.3) * vec3(0.012, 0.034, 0.072) + warm * 0.42 + vec3(0.003, 0.009, 0.026);
  vec2 d = q * vec2(shape, 1.0) - sun; float r = dot(d, d);
  return c + vec3(0.07, 0.16, 0.31) * (0.26 * exp(-r * 0.8) + 0.10 * exp(-r * 0.10));
}
vec3 film(vec2 at, vec3 c){ c *= 1.15; return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2)); }`,
});

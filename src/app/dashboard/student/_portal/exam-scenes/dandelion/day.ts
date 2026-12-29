// By day a low sun stands behind the clock, over a meadow of pale green and gold, and every hair catches it.
import { openMeadow } from "./meadow";

export const open = openMeadow({
  light: "day",
  seeds: { beam: [2.1, 1.62, 0.9], sky: [0.34, 0.38, 0.34], husk: [0.13, 0.08, 0.045] },
  sun: { wide: [5.3, 1.05], narrow: [2.05, 1.05] },
  paint: `
vec3 field(vec2 q){
  // deep sunlit green, so every hair stands out on it; only behind the words is it pale
  vec3 c = bokeh(q); float g = dot(c, vec3(0.3, 0.6, 0.1)); c = max(mix(vec3(g), c, 1.25), 0.0) * vec3(0.62, 0.92, 0.42);
  c = c * 0.62 + vec3(0.022, 0.088, 0.016);
  vec2 d = q * vec2(shape, 1.0) - sun; float r = dot(d, d);
  c += vec3(1.0, 0.72, 0.22) * (0.20 * exp(-r * 1.3) + 0.045 * exp(-r * 0.12));
  return mix(c, vec3(0.50, 0.68, 0.40), 0.75 * smoothstep(0.40, 0.14, q.x));
}
vec3 film(vec2 at, vec3 c){
  vec2 d = at - sun; c += vec3(1.0, 0.86, 0.56) * 0.06 * exp(-dot(d, d) * 0.6);
  return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));
}`,
});

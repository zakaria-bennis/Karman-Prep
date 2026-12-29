// By day a monarch: the sun stands behind the wood, shines through the leaves, the thin skin and at last the wings.
import { openTwig } from "./twig";

export const open = openTwig({
  light: "day",
  wings: {
    sun: [0.45, 0.7, -0.45],
    beam: [1.9, 1.7, 1.35],
    sky: [0.62, 0.68, 0.7],
    through: 1.15,
    blue: 0,
    fur: [0.03, 0.024, 0.02],
  },
  pollen: [0.5, 0.48, 0.38],
  coins: [0.2, 0.2, 0.13],
  shade: 0.42,
  husk: 1.15,
  veil: 0.34,
  paint: `
vec3 wood(vec2 q){
  // a garden in the sun, deep green behind the wings; only behind the words is it pale
  vec3 c = bokeh(q); float g = dot(c, vec3(0.3, 0.6, 0.1)); c = max(mix(vec3(g), c, 1.35), 0.0) * vec3(1.05, 1.15, 0.85);
  c = c * 1.7 + vec3(0.030, 0.085, 0.020);
  c = mix(c, vec3(0.62, 0.78, 0.55), (shape < 5.0 ? 0.6 : 0.7) * smoothstep(0.40, 0.16, q.x));
  vec2 d = (q - vec2(0.76, 1.25)) * vec2(shape, 1.0); return c + vec3(1.0, 0.84, 0.46) * 0.15 * exp(-dot(d, d) * 0.55);
}
vec3 lit(vec3 c){ return c * vec3(1.15, 1.10, 0.95); }
vec3 film(vec2 q, vec3 c){
  vec2 d = (q - vec2(0.72, 1.3)) * vec2(shape, 1.0); c += vec3(1.0, 0.88, 0.62) * 0.035 * exp(-dot(d, d) * 0.4);
  return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));
}`,
});

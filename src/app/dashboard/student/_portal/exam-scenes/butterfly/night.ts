// By night a blue morpho under the moon: its wings are a mirror of blue that wakes as it opens them.
import { openTwig } from "./twig";

export const open = openTwig({
  light: "night",
  wings: {
    sun: [-0.35, 0.6, 0.72],
    beam: [0.42, 0.55, 0.8],
    sky: [0.12, 0.17, 0.28],
    through: 0.5,
    blue: 0.85,
    fur: [0.05, 0.045, 0.05],
  },
  pollen: [0.16, 0.3, 0.5],
  coins: [0.03, 0.055, 0.09],
  shade: 0,
  husk: 3.4,
  veil: 0.3,
  paint: `
// the moon stands behind the leaves, far out of focus
vec3 moon(vec2 q){
  // no lens draws it with an edge: it is a broad soft light, a little uneven where twigs we cannot see cross it
  vec2 d = (q - vec2(0.735, 0.60)) * vec2(shape, 1.0); float r = length(d);
  float veil = 0.72 + 0.28 * smoothstep(0.2, 0.75, noise(d * 3.6 + vec2(0.02 * t, 4.0)) * 0.6 + noise(d * 7.5 - 0.015 * t) * 0.4);
  float disc = smoothstep(0.47, 0.10, r); return mix(vec3(0.30, 0.44, 0.74), vec3(0.60, 0.66, 0.74), disc) * (0.36 * disc * veil + 0.11 * exp(-r * 1.5));
}
vec3 wood(vec2 q){
  vec3 c = bokeh(q); float g = dot(c, vec3(0.3, 0.6, 0.1));
  return mix(vec3(g), c, 0.35) * vec3(0.16, 0.34, 0.62) * 0.55 / (1.0 + 1.5 * g) + vec3(0.003, 0.008, 0.020) + moon(q);
}
vec3 lit(vec3 c){ float g = dot(c, vec3(0.35, 0.55, 0.1)); return mix(vec3(g), c, 0.42) * vec3(0.62, 1.0, 1.45); }
vec3 film(vec2 q, vec3 c){ c *= 1.25; return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2)); }`,
});

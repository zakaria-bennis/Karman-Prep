// By night the moon rims the lotus from behind, and a warm light wakes in its heart as it opens.
import { openPond } from "./pond";

export const open = openPond({
  light: "night",
  flower: {
    power: 1.6,
    bud: 3.4,
    beam: [-0.5, 0.7, 0.3],
    shine: [0.3, 0.38, 0.55],
    veined: [0.35, 0.8, 0.35, 0.22],
  },
  pollen: [0.5, 0.36, 0.2],
  coins: [0.03, 0.05, 0.085],
  paint: `
vec3 behind(vec2 q){
  vec3 c = pond(q); float g = dot(c, vec3(0.3, 0.6, 0.1));
  c = mix(vec3(g), c, 0.4) * vec3(0.30, 0.50, 0.85) * 0.34 / (1.0 + 2.2 * g) * smoothstep(1.25, 0.55, q.x + 0.1) + vec3(0.004, 0.009, 0.022);
  vec2 d = (q - heart) * vec2(shape, 1.0);
  return c + vec3(1.0, 0.50, 0.24) * 0.09 * near * near * exp(-dot(d, d) * 0.55);
}
vec3 air(vec2 q, vec3 c){
  vec2 d = (q - heart) * vec2(shape, 1.0);
  return c + vec3(1.0, 0.55, 0.28) * 0.10 * near * near * exp(-dot(d, d) * 2.2);
}
vec3 film(vec3 c){ return curve(c * 1.3); }`,
});

// By day the lotus stands in low morning sun that comes from behind it, through every petal; the pond is pale and far.
import { openPond } from "./pond";

export const open = openPond({
  light: "day",
  flower: {
    power: 2.4,
    bud: 1.15,
    beam: [0.5, 0.6, 0.35],
    shine: [1.0, 0.97, 0.9],
    veined: [0.3, 0.75, 0.3, 0.22],
  },
  pollen: [0.55, 0.52, 0.43],
  coins: [0.24, 0.23, 0.17],
  paint: `
vec3 behind(vec2 q){
  vec3 c = pond(q); float g = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(g), c, 0.8) * vec3(0.92, 1.12, 0.96);
  c = mix(c * vec3(1.9, 2.2, 1.7), vec3(0.80, 0.95, 0.82), 0.24);
  return c + vec3(1.0, 0.88, 0.62) * 0.55 * exp(-dot((q - vec2(0.80, 1.15)) * vec2(2.4, 1.0), (q - vec2(0.80, 1.15)) * vec2(2.4, 1.0)) * 1.6);
}
vec3 air(vec2 q, vec3 c){
  // the sun stands outside the card, up on the right, and its light lies over everything
  vec2 d = (q - vec2(0.74, 1.35)) * vec2(shape, 1.0); c += vec3(1.0, 0.86, 0.62) * 0.09 * (0.6 + 0.4 * near) * exp(-dot(d, d) * 0.35);
  return c;
}
vec3 film(vec3 c){ float g = dot(c, vec3(0.3, 0.6, 0.1)); return curve(max(mix(vec3(g), c, 1.26), 0.0) * vec3(0.95, 0.93, 0.87)); }`,
});

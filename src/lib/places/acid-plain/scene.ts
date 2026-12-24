/* Wind: a breath, 1.5 m/s, to where the clouds go. Pools of green and yellow brine between salt chimneys that still steam, Dallol (scripts/dev/acid-plain-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// still, coloured, shining: brine, and not the crust round it. In the plate only brine is this even
float brine(vec2 at) {
  vec2 e = 3. / uPlate;
  vec3 a = textureLod(uDay, at, 0.).rgb, d = vec3(0.);
  for (int i = 0; i < 4; i++) {
    float t = float(i) * 1.5708;
    d = max(d, abs(textureLod(uDay, at + vec2(cos(t), sin(t)) * e, 0.).rgb - a));
  }
  return 1. - smoothstep(.02, .06, max(d.r, max(d.g, d.b)));
}
vec2 stir(vec2 at, float far) {
  vec3 dir = normalize(look(at));
  if (dir.z > -.012 || far > 160.) return at;
  vec2 p = dir.xy * far;
  float w = windward();
  float a = noise(vec2(p.x - w * uTime * .30, p.y * .7) * .16) - .5, b = noise(vec2(p.x - w * uTime * .42, p.y) * .47 + .3) - .5;
  vec2 to = at + vec2((b) * .0012, (a * .6 + b * .5) * .009) * smoothstep(160., 20., far);
  return mix(at, to, brine(at) * brine(to));
}
// a chimney's steam: a thread at its mouth, that widens, leans with the air and is gone a few metres up
float vent(vec3 dir, vec3 top, float strong, float k) {
  float far = length(top.xy);
  vec3 at = dir * (far / length(dir.xy)) - top; // where the look passes over it
  float side = dot(at.xy, vec2(top.y, -top.x) / far), up = at.z / strong;
  if (up < -.05 || up > 5.) return 0.;
  side = side / strong - windward() * up * up * .16 - (noise(vec2(up * .06 - uTime * .035, k * .37)) - .5) * up * .9;
  float wide = .10 + up * .24;
  float puff = noise(vec2(side * .10 + k, up * .09 - uTime * .055)) * .6 + noise(vec2(side * .25, up * .21 - uTime * .10 + k)) * .4;
  return exp(-side * side / (wide * wide)) * smoothstep(-.05, .12, up) * exp(-up * .75) * smoothstep(.34, .66, puff) * .62;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = desertAir(light, at, dir, 45000.);
  float clear = 1.;
  vec3 vents[8] = vec3[8](vec3(-4.4, 13.4, -1.82), vec3(3.7, 17.8, -1.53), vec3(-9.5, 24.4, -.79), vec3(9., 29.9, -1.13),
                          vec3(-3.3, 38.9, -.84), vec3(-20.4, 46.2, .28), vec3(21.1, 51., .01), vec3(5., 69.9, -.10));
  for (int i = 0; i < 8; i++) {
    if (far > length(vents[i].xy) - 1.5) clear *= 1. - vent(dir, vents[i], .5 + .22 * float(i % 4) + .06 * float(i), float(i));
  }
  return mix(mix(vec3(.085, .100, .088), vec3(.95, .96, .97), uLight), light, clear);
}
`;

export const load = loadPlate("acid-plain", { shader, drift: [0.1, 0.08, 0.03] });

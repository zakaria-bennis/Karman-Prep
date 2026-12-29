// The moon over a calm sea. A thin sickle hangs in the last light a week before the exam, with the rest of it faint in
// the light of the earth; it is rounder every evening, and on exam day it is full, and the sea is silver under it.
import type { OpenScene } from "../stage";
import { loadSea, SEA, seen, sightOf } from "./sea";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
${SEA}
const vec3 SILVER = vec3(1.0, 0.945, 0.84);
float stars(vec2 q){
  vec2 p = vec2(q.x * shape, q.y) * 15.0, i = floor(p); float r = hash(i + 5.0); if (r < 0.70) return 0.0;
  float d = length(p - i - 0.2 - 0.6 * vec2(hash(i + 3.1), hash(i + 7.7))) / (15.0 * dot1);
  return (pow((r - 0.70) / 0.30, 7.0) + 0.06) * exp(-d * d * 1.1) * (0.75 + 0.25 * sin(t * (1.5 + 3.0 * r) + r * 80.0));
}
vec3 sky(vec2 q, float sharp){
  float h = clamp((q.y - level()) / (1.0 - level()), 0.0, 1.0);
  vec3 c = mix(vec3(0.050, 0.092, 0.150), vec3(0.012, 0.028, 0.075), smoothstep(0.0, 0.85, h));
  // early in the week the sickle still hangs in the evening's glow
  float dusk = 1.0 - smoothstep(0.10, 0.85, near);
  c += dusk * (vec3(0.30, 0.135, 0.070) * exp(-h * 4.6) + vec3(0.030, 0.050, 0.060) * exp(-h * 1.6)) * exp(-pow((q.x - moon.x - 0.03) / 0.34, 2.0));
  float d = length(offMoon(q));
  // the shine round it comes from its lit part, and lies before the dark part too
  float e = max(length(offMoon(q) - from.xy * 0.62 * (1.0 - full)) - mix(0.45, 1.0, full), 0.0);
  float glow = full * (0.30 * exp(-e * 1.05) + 0.105 * exp(-e * 0.27)) * mix(1.0, 0.45, full * smoothstep(1.0, 0.94, d));
  float thick = veil(q);
  if (sharp > 0.5) c += stars(q) * (1.0 - thick) * (1.0 - 0.75 * full * exp(-d * 0.20)) * smoothstep(1.05, 1.25, d) * vec3(0.85, 0.92, 1.0) * smoothstep(0.05, 0.4, h);
  c += SILVER * vec3(0.72, 0.84, 1.0) * glow;
  if (d < 1.06 && sharp > 0.5) {
    vec3 m = moonAt(q, 1.25);
    // the earth shines on what the sun does not reach
    c += (SILVER * m.r * 1.12 + vec3(0.030, 0.042, 0.062) * m.b * (1.0 - 0.9 * full)) * m.g;
  }
  // cloud hides a little and shines a lot, most of all close to the moon, with a breath of color at its edge
  vec3 ring = mix(vec3(1.0, 0.93, 0.80), vec3(0.62, 0.72, 0.98), smoothstep(1.0, 3.0, d)) + vec3(0.16, 0.02, -0.06) * exp(-pow((d - 1.75) / 0.30, 2.0));
  vec3 shine = ring * full * (0.85 * exp(-d * 0.55) + 0.095 * exp(-d * 0.10)) + vec3(0.016, 0.022, 0.036) + dusk * vec3(0.110, 0.052, 0.038) * exp(-h * 1.8);
  return c * (1.0 - thick * 0.52) + shine * thick * mix(1.0, 0.45, smoothstep(1.02, 0.95, d) * full);
}
vec3 stone(vec4 plate, vec2 q){
  // red is the stone under the open night sky, green what the moon does on it: more every evening
  float side = exp(-pow((q.x - moon.x) * shape / 2.4, 2.0));
  vec3 c = plate.r * plate.r * vec3(0.36, 0.52, 0.80) * (0.42 + 0.30 * full);
  c += plate.g * vec3(0.70, 0.82, 1.0) * full * (0.14 + 0.90 * side);
  // sea mist before the rocks holds some of the light, most at the foot
  float dusk = 1.0 - smoothstep(0.10, 0.85, near);
  c += plate.g * dusk * vec3(0.16, 0.085, 0.065) * side;
  float h = max(q.y - level(), 0.0), low = exp(-h / 0.13);
  float mist = 0.08 + 0.82 * low * (0.25 + 1.05 * fbm(vec2(q.x * shape * 1.1 - t * 0.020, h * 9.0 + t * 0.006)));
  return mix(c, vec3(0.044, 0.074, 0.120) + SILVER * vec3(0.74, 0.88, 1.0) * full * (0.045 + 0.17 * side) + dusk * vec3(0.095, 0.048, 0.034) * side, mist);
}
void main(){
  vec4 plate = rock(uv); vec3 c;
  if (uv.y > level() || plate.a > 0.996) {
    c = plate.a < 0.996 ? sky(uv, 1.0) : vec3(0.0);
  } else {
    float down = level() - uv.y, wave = swell(uv); c = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      float s = 1.0 + (float(k) - 1.5) * 0.35;
      vec2 up = vec2(uv.x + wave * 0.010 / shape * s, level() + max(down * 1.7 * s + wave * 0.07 * s * smoothstep(0.0, 0.06, down), 0.002));
      vec4 r = rock(up);
      c += mix(sky(up, 0.0), stone(r, up), r.a);
    }
    c *= 0.25 * mix(0.80, 0.52, down / level());
    // the moon itself comes back as a way of light, not as a disc
    c += SILVER * path(uv, wave) * (0.05 + 0.95 * full) * (1.0 - 0.45 * veil(vec2(moon.x, moon.y))) * 0.62;
  }
  c = mix(c, stone(plate, uv), plate.a);
  float top = max(c.r, max(c.g, c.b)); c = mix(c, vec3(top) * SILVER, 0.25 * smoothstep(0.7, 2.0, top));
  c = 1.0 - exp(-c * 1.95);
  c = pow(c, vec3(0.82));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 130.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const sea = await loadSea(stage, "night");
  const { shape } = stage;
  const sight = sightOf(shape);
  const picture = stage.program(PICTURE);
  return {
    paint({ t, near }) {
      picture.use({ ...sea, ...seen(sight, shape, near, t, 1 / stage.canvas.height) });
      stage.fill(null);
    },
  };
};

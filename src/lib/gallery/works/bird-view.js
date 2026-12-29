/* What lies behind the nest: a wide valley, a lake at the bottom of it, blue mountains, and a great deal of sky to fly in. */
import { HEAD } from "./soft";
import { RIDGES } from "./dragon-paint";

export const VALLEY = /* glsl */ `${HEAD}
uniform vec3 uOrb;
${RIDGES}
const float SHORE = 1.535; /* where the lake ends */
float heap(vec2 p, float t) { float s_ = 0.0, a = 0.54; for (int k = 0; k < 5; k++) { s_ += a * rough3(vec3(p, t + float(k) * 3.1)); p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.03 + 1.7; a *= 0.50; } return s_; }
vec3 over(vec2 q, float full) {
  float high = clamp((q.y - 1.60) / 1.35, 0.0, 1.0), d = length((q - uOrb.xy) * vec2(1.0, 1.08));
  vec3 day_ = mix(vec3(0.74, 0.82, 0.88), vec3(0.085, 0.270, 0.600), smoothstep(0.0, 1.0, high));
  day_ = mix(day_, vec3(1.12, 0.92, 0.68), exp(-high * 4.6) * (0.22 + 0.50 * exp(-abs(q.x - uOrb.x) * 1.1)));
  day_ += vec3(1.0, 0.84, 0.58) * (exp(-d * 2.8) * 0.50 + exp(-d * d * 95.0) * 3.0);
  vec3 dark_ = mix(vec3(0.060, 0.090, 0.165), vec3(0.007, 0.014, 0.046), smoothstep(0.0, 0.85, high));
  dark_ += vec3(0.30, 0.42, 0.62) * exp(-d * 2.1) * 0.46;
  if (full > 0.5) {
    float stars = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 g = q * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
      float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0)); vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
      stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22);
    }
    dark_ += vec3(0.80, 0.88, 1.0) * stars * smoothstep(0.1, 0.4, high);
  }
  vec2 m = (q - uOrb.xy) / 0.118; float seas = rough3(vec3(m * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(m * 4.5, 6.0)) * 0.4;
  dark_ = mix(dark_, vec3(1.0, 0.95, 0.85) * (0.60 + 0.8 * smoothstep(0.32, 0.62, seas)) * 1.25, smoothstep(1.0, 0.93, dot(m, m)));
  vec3 c = mix(dark_, day_, uDay);
  /* great white clouds, lit from the side the sun is on */
  vec2 h_ = vec2(q.x * 1.05 + uTime * 0.010 + 0.55, (q.y - 2.0) * 2.0), to = normalize(uOrb.xy - q + 1e-4); float t_ = uTime * 0.008 + 9.0, a0 = heap(h_, t_), a1 = heap(h_ + vec2(to.x * 0.12, 0.15 + to.y * 0.11), t_);
  float body_ = smoothstep(0.505, 0.625, a0 + 0.045 * smoothstep(0.75, 0.15, high)) * smoothstep(0.02, 0.20, high) * smoothstep(0.10, 0.30, d), top_ = clamp(0.5 + (a0 - a1) * 4.0, 0.0, 1.0);
  vec3 lit_ = mix(mix(vec3(0.024, 0.036, 0.072), vec3(0.150, 0.195, 0.300), top_), mix(vec3(0.58, 0.66, 0.78), vec3(1.30, 1.22, 1.10), top_), uDay);
  return mix(c, lit_, body_ * 0.92);
}
/* the mountains and the woods, from the farthest to the nearest */
vec3 land(vec2 q, vec3 c, float still_) {
  vec3 haze = mix(vec3(0.052, 0.082, 0.150), vec3(0.72, 0.80, 0.87), uDay);
  for (int k = 0; k < 5; k++) {
    float f = float(k), wood = step(2.5, f), foot = 1.700 - 0.044 * f, tall = k < 3 ? 0.62 - 0.17 * f : 0.17 - 0.030 * (f - 3.0), x = q.x * (0.80 + 0.13 * f) + f * 2.7 + 6.1;
    float slope = k == 3 ? 0.10 * q.x : k == 4 ? -0.17 * q.x * step(q.x, 0.0) + 0.02 : 0.0, h = foot + slope + tall * (ridge(x, f + 5.0) - 0.40);
    /* tree tops stand up along the near ones */
    if (k > 2) { float s_ = k == 3 ? 78.0 : 44.0, i = floor(q.x * s_), a = hash(vec3(i, f, 4.0)), u = abs(fract(q.x * s_) - 0.5) * 2.0; h += (k == 3 ? 0.014 : 0.030) * (0.35 + a) * (1.0 - u) * (0.8 + 0.4 * rough3(vec3(q * 160.0, f))); }
    float on_ = smoothstep(-0.0025, 0.0025, h - q.y); if (on_ <= 0.0) continue;
    vec2 g = vec2(x * 2.2 + 0.8 * q.y, q.y * 3.2 - 0.4 * x) * (1.2 + 0.4 * f), t2 = normalize(uOrb.xy - q + 1e-4) * vec2(0.060, 0.045);
    float e0 = relief(g), e1 = relief(g + t2), sun_ = clamp(0.5 + (e0 - e1) * 3.8, 0.0, 1.0), snow = (1.0 - wood) * smoothstep(0.17, 0.05, h - q.y + 0.10 * (e0 - 0.5) + 0.03 * f) * step(f, 1.5);
    vec3 rock_ = mix(mix(vec3(0.010, 0.017, 0.032), vec3(0.070, 0.105, 0.165), sun_), mix(vec3(0.085, 0.135, 0.205), vec3(0.42, 0.43, 0.40), sun_) * (0.75 + 0.5 * e0), uDay);
    rock_ = mix(rock_, mix(mix(vec3(0.050, 0.075, 0.130), vec3(0.240, 0.320, 0.470), sun_), mix(vec3(0.40, 0.52, 0.70), vec3(1.10, 1.06, 0.98), sun_), uDay), snow * 0.9);
    float leaf_ = rough3(vec3(q * vec2(95.0, 60.0), 2.0 + f)) * 0.6 + rough3(vec3(q * vec2(230.0, 130.0), 5.0 + f)) * 0.4, glade = smoothstep(0.52, 0.68, rough3(vec3(x * 2.0, q.y * 7.0, 3.0 + f)));
    vec3 wood_ = mix(vec3(0.0035, 0.0080, 0.0100) * (0.5 + 1.4 * leaf_) * (0.7 + 0.8 * sun_), mix(mix(vec3(0.018, 0.058, 0.030), vec3(0.130, 0.220, 0.060), sun_ * (0.35 + 0.9 * leaf_)), vec3(0.30, 0.40, 0.11) * (0.6 + 0.6 * sun_), glade * 0.75), uDay);
    vec3 own = mix(rock_, wood_, wood);
    c = mix(c, mix(own, haze, (k < 3 ? 0.66 - 0.17 * f : 0.22 - 0.12 * (f - 3.0)) + 0.18 * smoothstep(0.10, 0.0, q.y - SHORE) * (1.0 - 0.6 * wood)), on_);
  }
  return c;
}
void main() {
  vec2 q = vBay.xy;
  vec3 c;
  if (q.y > SHORE) c = land(q, over(q, 1.0), 0.0);
  else {
    /* the lake: the land and the sky once more, drawn out by small waves */
    float d = SHORE - q.y, t = uTime * 0.35, w = (lump(vec3(q.x * 22.0, d * 190.0 / (0.35 + d * 2.0) + t, t)) - 0.5) + 0.5 * (lump(vec3(q.x * 55.0, d * 420.0 / (0.35 + d * 2.0) - t, t * 1.4)) - 0.5);
    vec2 up_ = vec2(q.x + 0.05 * w * d, SHORE + d * 1.5 + 0.10 * w * (0.10 + d));
    c = land(up_, over(up_, 0.0), 1.0) * mix(0.72, 0.80, uDay);
    c = mix(c, mix(vec3(0.010, 0.020, 0.036), vec3(0.055, 0.170, 0.190), uDay), 0.18 + 0.35 * smoothstep(0.0, 0.4, d));
    float path = exp(-pow((q.x - uOrb.x) / (0.06 + 0.30 * d), 2.0)), glint = smoothstep(0.16, 0.44, w + 0.22 * path);
    c += mix(vec3(0.62, 0.74, 0.95) * 0.75, vec3(1.0, 0.92, 0.74) * 0.9, uDay) * path * (0.05 + 0.9 * glint) * exp(-d * 1.6);
    c += mix(vec3(0.03, 0.045, 0.07), vec3(0.30, 0.33, 0.33), uDay) * exp(-d * 90.0);
  }
  vec2 in2 = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in2.x, in2.y)));
  give(c, 1.0);
}`;

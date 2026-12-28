/* What the frame opens on: an old stadium cut into the hills, its stone seats, the mountains, a great sky. Clouds close over it when the hands go; it
   opens again on the lift. At night fires are lit all round the seats. */
import { HEAD } from "./soft";
import { RIDGES } from "./dragon-paint";

export const STADIUM = /* glsl */ `${HEAD}
uniform vec3 uOrb;
uniform float uGloom, uGlory, uFires;
${RIDGES}
float rim(float x) { return 1.705 + 0.215 * x * x + 0.010 * sin(x * 9.0); }
float sand(float x) { return 1.440 + 0.060 * x * x; }
float tree(vec2 q, float s, float seed) {
  /* cypresses: tall flames of dark green */
  float i = floor(q.x * s), a = hash(vec3(i, seed, 4.0)), b = hash(vec3(i, seed, 9.0)), f = (fract(q.x * s) - 0.5 - 0.3 * (b - 0.5)) / (0.17 + 0.10 * b), h = 0.10 + 0.13 * a, y = q.y / h;
  if (a < 0.42 || y > 1.0 || y < -0.3) return 0.0;
  float w = pow(max(0.0, 1.0 - y), 0.55) * (0.72 + 0.28 * smoothstep(-0.05, 0.25, y)) * (0.86 + 0.3 * rough3(vec3(q * vec2(90.0, 60.0), seed)));
  return smoothstep(0.08, -0.08, abs(f) - w);
}
/* heaps of cloud, soft at their edges; rock, folded and sharp */
float heap(vec2 p, float t) { float s_ = 0.0, a = 0.54; for (int k = 0; k < 5; k++) { s_ += a * rough3(vec3(p, t + float(k) * 3.1)); p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.03 + 1.7; a *= 0.50; } return s_; }
float crag(vec2 p) { float s_ = 0.0, a = 0.52; for (int k = 0; k < 5; k++) { float n = 1.0 - abs(2.0 * rough3(vec3(p, float(k) * 2.3)) - 1.0); s_ += a * n * n; p = mat2(0.86, 0.51, -0.51, 0.86) * p * 2.07 + 3.1; a *= 0.48; } return s_; }
void main() {
  vec2 q = vBay.xy;
  float high = clamp((q.y - 1.6) / 1.40, 0.0, 1.0), d = length((q - uOrb.xy) * vec2(1.0, 1.08)), open_ = 1.0 - uGloom;
  vec3 day_ = mix(vec3(0.62, 0.74, 0.86), vec3(0.085, 0.265, 0.62), smoothstep(0.0, 0.85, high));
  day_ = mix(day_, vec3(1.18, 0.80, 0.46), exp(-high * 5.5) * (0.35 + 0.65 * exp(-abs(q.x - uOrb.x) * 1.1)));
  day_ += vec3(1.0, 0.72, 0.38) * (exp(-d * 2.8) * (0.55 + 0.75 * uGlory) + exp(-d * d * 85.0) * 3.2);
  vec3 dark_ = mix(vec3(0.040, 0.068, 0.135), vec3(0.006, 0.012, 0.042), smoothstep(0.0, 0.8, high));
  dark_ += vec3(0.28, 0.40, 0.62) * exp(-d * 2.3) * 0.40;
  float stars = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 g = q * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
    float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0)); vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
    stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22);
  }
  vec2 m = (q - uOrb.xy) / 0.088; float r2 = dot(m, m), seas = rough3(vec3(m * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(m * 4.5, 6.0)) * 0.4;
  dark_ += vec3(0.80, 0.88, 1.0) * stars * (1.0 - exp(-d * 2.4) * 0.9);
  dark_ = mix(dark_, vec3(1.0, 0.94, 0.82) * (0.55 + 0.8 * smoothstep(0.32, 0.62, seas)) * 1.35, smoothstep(1.0, 0.90, r2));
  /* the first light, low behind the seats, when he has it over his head */
  dark_ += uGlory * (vec3(1.0, 0.40, 0.075) * exp(-high * 5.0) * (0.22 + 0.78 * exp(-pow((q.x - 0.50) / 0.55, 2.0))) * 3.4 + vec3(0.42, 0.090, 0.030) * exp(-high * 2.4) * 0.6);
  vec3 c = mix(dark_, day_, uDay);
  /* clouds: loose ones, and then a lid of them, which tears open round the light */
  vec3 w = vec3(q.x * 0.95 + uTime * 0.020, q.y * 2.5, uTime * 0.018 + uGloom * 0.5);
  w.xy += 0.32 * (vec2(rough3(w * 1.3), rough3(w * 1.3 + 9.0)) - 0.5);
  float puff = rough3(w * 1.5) * 0.60 + rough3(w * 4.0 + 3.0) * 0.27 + rough3(w * 10.5) * 0.13, tear = uGlory * 0.55 * exp(-d * d * 3.5);
  float cloud = smoothstep(0.58 - 0.42 * uGloom + tear, 0.80 - 0.34 * uGloom + tear, puff) * smoothstep(0.0, 0.22, high + 0.25 * uGloom);
  vec3 w2 = w + vec3(normalize(uOrb.xy - q + 1e-4) * 0.10, 0.0);
  float side = clamp((puff - (rough3(w2 * 1.5) * 0.60 + rough3(w2 * 4.0 + 3.0) * 0.27 + rough3(w2 * 10.5) * 0.13)) * 8.0 + 0.5, 0.0, 1.0);
  vec3 bright = mix(mix(vec3(0.024, 0.036, 0.070), vec3(0.14, 0.19, 0.30), side), mix(vec3(0.55, 0.56, 0.62), vec3(1.18, 1.02, 0.84), side), uDay);
  bright = mix(bright, mix(vec3(0.0080, 0.0110, 0.0200) + vec3(0.050, 0.065, 0.095) * exp(-d * 2.6), vec3(0.115, 0.125, 0.150), uDay) * (0.45 + 1.1 * side), uGloom);
  bright += uGlory * mix(vec3(0.95, 0.27, 0.045), vec3(0.75, 0.42, 0.14), uDay) * (side * 0.9 + 0.12) * (exp(-d * 1.5) * uDay + (1.0 - uDay) * exp(-high * 2.6));
  if (uDay > 0.01) {
    vec2 h_ = vec2(q.x * 1.25 + uTime * 0.016, (q.y - 2.0) * 2.7), to = normalize(uOrb.xy - q + 1e-4);
    float t_ = uTime * 0.012, a0 = heap(h_, t_), a1 = heap(h_ + vec2(to.x * 0.13, 0.17 + to.y * 0.12), t_), open2 = uGlory * 0.30 * exp(-d * d * 2.2);
    float edge = mix(0.535, 0.300, uGloom) + open2, body_ = smoothstep(edge, edge + mix(0.13, 0.22, uGloom), a0) * smoothstep(-0.02, 0.16, high + 0.3 * uGloom), top_ = clamp(0.5 + (a0 - a1) * 4.2, 0.0, 1.0), thick = smoothstep(edge, edge + 0.32, a0);
    vec3 lit2 = mix(vec3(0.50, 0.55, 0.68), vec3(1.30, 1.14, 0.94), top_) * (1.0 - 0.22 * thick) + vec3(1.0, 0.62, 0.28) * exp(-d * 3.2) * (1.0 - thick) * 0.9;
    /* before the storm: slate above, a band of far light under it */
    vec3 storm = mix(vec3(0.100, 0.118, 0.165), vec3(0.300, 0.325, 0.390), top_) * (0.85 + 0.3 * high);
    storm = mix(storm, vec3(0.62, 0.47, 0.33), exp(-high * 7.0) * 0.75);
    lit2 = mix(lit2, storm, uGloom) + uGlory * vec3(0.80, 0.42, 0.13) * exp(-d * 1.9) * top_ * 0.8;
    c = mix(c, mix(c, lit2, body_ * mix(0.94, 0.97, uGloom)), uDay);
  }
  c = mix(c, bright, cloud * (0.85 + 0.12 * uGloom) * (1.0 - uDay));
  c *= mix(1.0, mix(0.18, 0.80, uDay), uGloom * (1.0 - cloud));
  /* great soft beams, from the sun through the tear */
  { vec2 b_ = q - uOrb.xy; float a_ = atan(b_.x, -b_.y), ray = smoothstep(0.38, 0.80, rough3(vec3(cos(a_) * 3.6, sin(a_) * 3.6, uTime * 0.06))) * exp(-length(b_) * 1.4) * smoothstep(0.05, 0.25, length(b_));
    c += ray * vec3(1.0, 0.72, 0.38) * uGlory * uDay * 0.55; }
  float dim_ = mix(1.0, mix(0.26, 0.40, uDay), uGloom);
  vec3 haze = mix(vec3(0.045, 0.072, 0.130), mix(vec3(0.70, 0.74, 0.82), vec3(1.05, 0.78, 0.52), 0.65 * exp(-d * 1.2)), uDay) * dim_ + uGlory * mix(vec3(0.20, 0.060, 0.012), vec3(0.16, 0.09, 0.03), uDay);
  /* the mountains */
  for (int k = 0; k < 3; k++) {
    float f = float(k), foot = 1.99 - 0.095 * f, tall = 0.80 - 0.22 * f, x = q.x * (1.0 + 0.15 * f) + f * 2.7 + 9.3, h = foot + tall * (ridge(x, f + 1.0) - 0.42), on_ = smoothstep(-0.003, 0.003, h - q.y);
    if (on_ <= 0.0) continue;
    float below = h - q.y, big = 3.4 + f;
    vec2 l_ = normalize(uOrb.xy - q + 1e-4) * vec2(0.020, 0.012), g = vec2(x + 0.30 * q.y, q.y * 1.55 - 0.25 * x);
    float e0 = relief(g * big + f * 7.0), e1 = relief((g + l_) * big + f * 7.0), face_ = clamp(0.48 + (e0 - e1) * 4.6, 0.0, 1.0), lit_ = face_ * mix(0.62, 1.0, smoothstep(0.30, 0.75, e0));
    vec3 own = mix(mix(vec3(0.007, 0.011, 0.022), vec3(0.085, 0.120, 0.185), lit_ * lit_), mix(vec3(0.060, 0.090, 0.145), vec3(0.80, 0.60, 0.38), lit_), uDay);
    own += uGlory * (1.0 - uDay) * vec3(1.0, 0.36, 0.07) * smoothstep(0.022, 0.0, below) * 0.55 * exp(-pow((q.x - 0.50) / 0.6, 2.0));
    if (uDay > 0.01) {
      vec2 g2 = vec2(x * 2.6 + 0.9 * (q.y - foot), (q.y - foot) * 1.9 - 0.5 * x) * (1.0 + 0.35 * f), t2 = normalize(uOrb.xy - q + 1e-4) * vec2(0.050, 0.034);
      float r0 = crag(g2), r1 = crag(g2 + t2), sunny2 = smoothstep(0.36, 0.64, 0.5 + (r0 - r1) * 3.4), tall_ = (q.y - foot) / tall;
      float snow = smoothstep(-0.02, 0.05, tall_ - 0.17 - 0.14 * f - 0.55 * (0.55 - r0) + 0.05 * sunny2);
      vec3 rock_ = mix(vec3(0.085, 0.110, 0.185), vec3(0.62, 0.44, 0.29), sunny2) * (0.70 + 0.55 * r0), ice = mix(vec3(0.30, 0.41, 0.66), vec3(1.28, 1.10, 0.90), sunny2);
      vec3 wood = mix(vec3(0.030, 0.062, 0.050), vec3(0.200, 0.250, 0.085), sunny2) * (0.65 + 0.7 * r0);
      vec3 day2 = mix(mix(rock_, wood, smoothstep(0.02, 0.10, 0.10 * f + 0.02 - tall_ + 0.25 * (r0 - 0.4))), ice, snow);
      day2 = mix(day2, day2 * vec3(0.36, 0.42, 0.54), uGloom);
      own = mix(own, day2, uDay);
    }
    if (uDay < 0.99) own = mix(own, own * mix(vec3(0.8), vec3(0.42, 0.72, 0.26), uDay), smoothstep(0.06, 0.30, below) * smoothstep(-0.5, 1.5, f) * 0.85 * (1.0 - uDay)) * mix(dim_, 1.0, uDay);
    c = mix(c, mix(own, haze, mix(exp(-(f + 0.75) * 0.95) + smoothstep(0.05, 0.42, below) * 0.22, 0.30 * exp(-f * 0.9) + smoothstep(0.02, 0.40, below) * (0.55 - 0.13 * f), uDay)), on_);
  }
  /* trees behind the seats */
  float top = rim(q.x), low = sand(q.x), t_ = max(tree(vec2(q.x + 3.0, q.y - top), 7.0, 2.0), tree(vec2(q.x + 8.0, q.y - top), 11.0, 5.0));
  vec3 leaf = mix(vec3(0.0030, 0.0055, 0.0070), vec3(0.030, 0.058, 0.026), uDay) * (0.5 + 1.1 * rough3(vec3(q * 70.0, 2.0))) * mix(1.0, 0.45, uGloom);
  leaf += uFires * vec3(0.10, 0.030, 0.005) * smoothstep(0.12, 0.0, q.y - top) * (1.0 - uDay);
  c = mix(c, leaf, t_);
  /* the seats: rows of worn stone, stairs between them, and the light along their edges */
  float in_ = smoothstep(-0.0025, 0.0025, top - q.y);
  if (in_ > 0.0) {
    float v = (q.y - low) / (top - low), rows = 8.0, y = pow(max(v, 0.0), 0.86) * rows, i = floor(y), f = fract(y), wob = rough3(vec3(q.x * 13.0, i, 3.0));
    float tread = smoothstep(0.50, 0.60, f + 0.16 * (wob - 0.5)), a = q.x / (0.55 + 0.45 * v) + 0.04 * sin(i), st = abs(fract(a * 3.3 + 0.5) - 0.5), stair = smoothstep(0.042, 0.030, st);
    float block = smoothstep(0.05, 0.01, abs(fract(q.x * (11.0 - 0.5 * i) + hash(vec3(i, 1.0, 1.0))) - 0.5));
    float grit = rough3(vec3(q * vec2(60.0, 90.0), 1.0)), moss = smoothstep(0.55, 0.75, rough3(vec3(q * vec2(9.0, 16.0), 5.0)));
    float sunny = 0.55 + 0.45 * clamp((uOrb.x - q.x) * sign(-q.x) * 1.4 + 0.5, 0.0, 1.0);
    float aa = clamp(fwidth(y) * 1.2, 0.015, 0.4), clean = smoothstep(0.46 - aa, 0.46 + aa, f) * smoothstep(1.0, 1.0 - 2.0 * aa, f), under_ = smoothstep(0.16 + aa, 0.0, f);
    tread = mix(tread, clean, uDay);
    vec3 s_ = mix(vec3(0.030, 0.040, 0.062) * mix(0.36, 1.0, tread) * (0.55 + 0.75 * grit), mix(vec3(0.345, 0.270, 0.215), vec3(0.88, 0.665, 0.420), tread) * (1.0 - 0.45 * under_) * (0.62 + 0.38 * sunny) * (0.86 + 0.28 * grit), uDay) * (0.84 + 0.32 * rough3(vec3(q * 5.0, 8.0)));
    s_ *= 1.0 - 0.28 * block; s_ = mix(s_, s_ * vec3(0.55, 0.66, 0.34), moss * mix(0.6, 0.35, uDay));
    s_ = mix(s_, s_ * (0.66 + 0.44 * step(0.5, fract(y * 2.0))), stair);
    s_ *= dim_ * (1.0 + 0.25 * uGlory * uDay);
    s_ = mix(s_, haze, 0.10 * (1.0 - abs(q.x)));
    /* the ground in the middle: raked sand, with the old running lines */
    float g_ = smoothstep(0.0025, -0.0025, q.y - low), z = 1.0 / (low + 0.10 - q.y);
    float rake = rough3(vec3(q.x * z * 2.0, z * 9.0, 2.0)), lane = smoothstep(0.030, 0.012, abs(fract(q.x * z * 0.34 + 0.5) - 0.5));
    vec3 sand_ = mix(vec3(0.026, 0.032, 0.046), vec3(0.72, 0.50, 0.29), uDay) * (0.55 + 0.7 * rake) * dim_;
    { /* raked in rings about the place where one lifts */
      float ring = length(vec2(q.x - 0.10, (low + 0.30 - q.y) * 2.6)) * 17.0, fine_ = clamp(fwidth(ring) * 1.4, 0.0, 1.0), tooth = abs(fract(ring + 0.25 * (rough3(vec3(q * 9.0, 4.0)) - 0.5)) * 2.0 - 1.0);
      vec3 raked = mix(vec3(0.60, 0.415, 0.240), vec3(0.98, 0.735, 0.455), mix(tooth, 0.5, max(fine_, 0.62))) * (0.90 + 0.20 * grit) * (0.92 + 0.16 * rough3(vec3(q * 3.0, 6.0)));
      raked += vec3(0.30, 0.19, 0.08) * exp(-abs(q.x - uOrb.x) * 1.8) * (1.0 - 0.8 * uGloom);
      sand_ = mix(sand_, raked * dim_, uDay); } sand_ += lane * 0.09 * mix(vec3(0.05), vec3(0.9, 0.85, 0.75), uDay) * dim_;
    sand_ *= mix(0.55, 1.0, smoothstep(0.0, 0.05, low - q.y));
    s_ = mix(s_, sand_, g_);
    s_ += uGlory * (1.0 - uDay) * vec3(0.115, 0.036, 0.008) * (0.25 + 0.75 * tread) * (1.0 - 0.6 * g_);
    c = mix(c, s_, in_);
  }
  /* by day: banners let down over the seats, row after row, away from him */
  if (uFires > 0.001 && uDay > 0.01) for (int k = 0; k < 2; k++) {
    float f = float(k), s = 3.1 + 0.9 * f, i = floor(q.x * s + 0.5 * f), x = (i + 0.5 - 0.5 * f) / s, y0 = mix(rim(x) + 0.020, mix(sand(x), rim(x), 0.50), f), long_ = mix(0.215, 0.135, f), wide = mix(0.047, 0.036, f);
    float open3 = smoothstep(0.0, 0.42, uFires * 2.6 - abs(x - 0.44) - 0.35 * f - 0.12 * hash(vec3(i, f, 6.0))), fell = long_ * open3 * (1.0 + 0.06 * sin(open3 * 9.0) * (1.0 - open3));
    float v = (y0 - q.y) / long_, sway = 0.0045 * v * sin(uTime * 1.7 + i * 2.1 + v * 2.2), u_ = (q.x - x - sway) / wide, end3 = fell - 0.018 * (1.0 - abs(u_)) * open3;
    float on3 = smoothstep(1.0, 0.93, abs(u_)) * smoothstep(-0.001, 0.002, y0 - q.y) * smoothstep(0.0015, -0.0015, (y0 - q.y) - end3) * step(0.01, open3), fold = 0.80 + 0.30 * sin(u_ * 4.2 + uTime * 1.3 + i + v * 2.0);
    vec3 cloth = mod(i + f, 2.0) < 0.5 ? vec3(0.400, 0.030, 0.028) : vec3(0.070, 0.105, 0.300);
    vec3 trim = mod(i + f, 2.0) < 0.5 ? vec3(0.80, 0.50, 0.14) : vec3(0.80, 0.50, 0.14);
    float ring3 = length(vec2(u_, (v - 0.42) * long_ / wide)), sign3 = smoothstep(0.08, 0.02, abs(ring3 - 0.46)) + smoothstep(0.20, 0.14, ring3);
    cloth = mix(cloth, trim, max(smoothstep(0.80, 0.86, abs(u_)), clamp(sign3, 0.0, 1.0)));
    cloth *= fold * (1.0 - 0.45 * smoothstep(0.014, 0.0, end3 - (y0 - q.y)) * (1.0 - open3));
    c = mix(c, c * 0.62, smoothstep(1.35, 0.95, abs((q.x - x - 0.010) / wide)) * smoothstep(0.0, 0.004, y0 - q.y) * smoothstep(0.006, -0.004, (y0 - q.y) - end3 - 0.006) * uDay * 0.7);
    c = mix(c, cloth * (0.92 + 0.35 * uGlory), on3 * uDay);
  }
  /* the fires round it: lit one after the other, away from him */
  if (uFires > 0.001 && uDay < 0.99) for (int k = 0; k < 2; k++) for (int j = -1; j <= 1; j++) {
    float f = float(k), s = 4.6 + 2.2 * f, i = floor(q.x * s) + float(j), x = (i + 0.5 + 0.22 * (hash(vec3(i, f, 2.0)) - 0.5)) / s, y = mix(rim(x) + 0.004, mix(sand(x), rim(x), 0.46), f);
    float on_ = smoothstep(0.0, 0.10, uFires * 1.9 - abs(x - 0.5) - 0.25 * hash(vec3(i, f, 6.0))), fl = 0.75 + 0.25 * sin(uTime * (9.0 + 4.0 * hash(vec3(i, f, 1.0))) + i * 7.0);
    vec2 o = (q - vec2(x + 0.0025 * sin(uTime * 11.0 + i), y + 0.012)) * vec2(1.0, 0.62); float e = length(o);
    c += on_ * fl * (1.0 - uDay) * (vec3(1.0, 0.62, 0.24) * 3.4 * exp(-e * e / 0.00010) + vec3(1.0, 0.36, 0.07) * (0.50 * exp(-e * 34.0) + 0.13 * exp(-e * 10.0)));
  }
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30, seam_ = front - up_;
  vec2 in2 = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in2.x, in2.y)));
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(seam_, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  give(c, smoothstep(front + 0.03, front - 0.03, up_));
}`;

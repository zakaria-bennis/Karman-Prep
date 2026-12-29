/* What the batter looks out on: a ball field with trees behind its fence. On game day the stands rise round it, full to the last seat. */
import { HEAD } from "./soft";
import { RIDGES } from "./dragon-paint";

export const PARK = /* glsl */ `${HEAD}
uniform vec3 uOrb;
uniform float uFull, uCheer, uGroan; /* how far the stands have risen; how the crowd takes it, well or badly */
${RIDGES}
const float FAR = 1.503; /* where the grass ends, at the fence */
const vec2 FROM = vec2(0.40, 1.55); /* the point all lines run to: plate.py, EYE */
float brow(float x) { return 2.330 + 0.105 * x * x; }
float heap(vec2 p, float t) { float s_ = 0.0, a = 0.54; for (int k = 0; k < 5; k++) { s_ += a * rough3(vec3(p, t + float(k) * 3.1)); p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.03 + 1.7; a *= 0.50; } return s_; }
/* tall poplars along the far side, a crooked row of them */
float poplar(vec2 q, float s, float seed, out float side) {
  float i = floor(q.x * s), a = hash(vec3(i, seed, 4.0)), b = hash(vec3(i, seed, 9.0)), h = 0.15 + 0.17 * a, y = q.y / h, sway = 0.10 * y * y * sin(uTime * 0.9 + i * 1.7);
  side = (fract(q.x * s) - 0.5 - 0.3 * (b - 0.5) - sway * 0.3) / (0.21 + 0.12 * b);
  if (a < 0.30 || y > 1.0 || y < -0.2) return 0.0;
  float w = pow(max(0.0, 1.0 - y), 0.42) * smoothstep(-0.12, 0.30, y + 0.12) * (0.80 + 0.45 * rough3(vec3(q * vec2(95.0, 60.0), seed)));
  return smoothstep(0.10, -0.10, abs(side) - w);
}
vec3 wool(float h) { /* what they wear */
  vec3 a = mix(vec3(0.52, 0.16, 0.08), vec3(0.09, 0.15, 0.34), step(0.45, h)), b = mix(vec3(0.66, 0.61, 0.53), vec3(0.15, 0.15, 0.17), step(0.5, fract(h * 7.0))), d = mix(vec3(0.36, 0.40, 0.44), vec3(0.44, 0.30, 0.17), step(0.5, fract(h * 11.0)));
  return mix(mix(a, b, step(0.38, fract(h * 13.0))), d, step(0.72, fract(h * 13.0)));
}
void main() {
  vec2 q = vBay.xy;
  float high = clamp((q.y - FAR) / 1.40, 0.0, 1.0), d = length((q - uOrb.xy) * vec2(1.0, 1.1)), full = uFull;
  vec3 day_ = mix(vec3(0.70, 0.80, 0.88), vec3(0.115, 0.315, 0.66), smoothstep(0.0, 0.95, high));
  day_ = mix(day_, vec3(1.16, 0.88, 0.60), exp(-high * 5.0) * (0.25 + 0.60 * exp(-abs(q.x - uOrb.x) * 1.2)));
  day_ += vec3(1.0, 0.80, 0.50) * (exp(-d * 3.0) * 0.55 + exp(-d * d * 95.0) * 3.0);
  vec3 dark_ = mix(vec3(0.045, 0.078, 0.150), vec3(0.007, 0.014, 0.046), smoothstep(0.0, 0.85, high));
  dark_ += vec3(0.28, 0.40, 0.62) * exp(-d * 2.3) * 0.40;
  float stars = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 g = q * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
    float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0)); vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
    stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22);
  }
  dark_ += vec3(0.80, 0.88, 1.0) * stars * (1.0 - 0.75 * full);
  vec2 m = (q - uOrb.xy) / 0.080; float seas = rough3(vec3(m * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(m * 4.5, 6.0)) * 0.4;
  dark_ = mix(dark_, vec3(1.0, 0.95, 0.85) * (0.60 + 0.8 * smoothstep(0.32, 0.62, seas)) * 1.25, smoothstep(1.0, 0.90, dot(m, m)));
  vec3 c = mix(dark_, day_, uDay);
  /* fair weather clouds */
  { vec2 h_ = vec2(q.x * 1.35 + uTime * 0.012, (q.y - 2.0) * 3.0), to = normalize(uOrb.xy - q + 1e-4); float t_ = uTime * 0.010 + 4.0, a0 = heap(h_, t_), a1 = heap(h_ + vec2(to.x * 0.13, 0.17 + to.y * 0.12), t_);
    float body_ = smoothstep(0.525, 0.665, a0) * smoothstep(0.04, 0.26, high) * (1.0 - full * smoothstep(0.75, 0.30, length((q - vec2(0.34, 2.66)) * vec2(1.0, 1.4)))) /* where the last ball flies, the sky is clear */, top_ = clamp(0.5 + (a0 - a1) * 4.2, 0.0, 1.0);
    vec3 lit_ = mix(mix(vec3(0.020, 0.032, 0.066), vec3(0.120, 0.165, 0.270), top_), mix(vec3(0.62, 0.68, 0.80), vec3(1.32, 1.20, 1.04), top_), uDay);
    c = mix(c, lit_, body_ * 0.93); }
  vec3 haze = mix(vec3(0.045, 0.072, 0.130), vec3(0.86, 0.84, 0.80), uDay);
  /* hills, blue behind blue */
  for (int k = 0; k < 3; k++) {
    float f = float(k), foot = 1.71 - 0.060 * f, tall = 0.46 - 0.13 * f, x = q.x * (0.85 + 0.15 * f) + f * 3.1 + 2.3, h = foot + tall * (ridge(x, f + 1.0) - 0.40), on_ = smoothstep(-0.003, 0.003, h - q.y);
    if (on_ <= 0.0) continue;
    vec2 g = vec2(x * 2.2 + 0.8 * q.y, q.y * 3.2 - 0.4 * x) * (1.2 + 0.5 * f), t2 = normalize(uOrb.xy - q + 1e-4) * vec2(0.060, 0.045);
    float e0 = relief(g), e1 = relief(g + t2), sun_ = clamp(0.5 + (e0 - e1) * 3.8, 0.0, 1.0);
    vec3 own = mix(mix(vec3(0.007, 0.012, 0.022), vec3(0.060, 0.092, 0.140), sun_ * sun_), mix(vec3(0.070, 0.130, 0.120), vec3(0.42, 0.46, 0.20), sun_) * (0.75 + 0.5 * e0), uDay);
    c = mix(c, mix(own, haze, 0.62 * exp(-f * 0.75) + 0.10), on_);
  }
  /* the poplars, and a hedge under them */
  for (int k = 0; k < 2; k++) {
    float f = float(k), side, t_ = poplar(vec2(q.x + 3.0 + 1.7 * f, q.y - FAR + 0.01), 7.5 - 2.4 * f, 2.0 + 3.0 * f, side) * (k == 0 ? 0.95 : 1.0);
    float lit_ = clamp(0.5 + 0.5 * side * sign(uOrb.x - q.x), 0.0, 1.0), leaf_ = rough3(vec3(q * vec2(120.0, 90.0), 2.0 + f));
    vec3 own = mix(vec3(0.0035, 0.0070, 0.0085) * (0.6 + 1.2 * leaf_), mix(vec3(0.040, 0.085, 0.040), vec3(0.260, 0.330, 0.085), lit_ * (0.45 + 0.8 * leaf_)), uDay);
    c = mix(c, mix(own, haze, 0.26 - 0.18 * f), t_);
  }
  /* the fence: green boards, a pale rail along the top */
  float rail = FAR + mix(0.062, 0.118, full);
  { float in_ = smoothstep(0.0015, -0.0015, q.y - rail) * step(FAR - 0.01, q.y), post_ = smoothstep(0.06, 0.02, abs(fract(q.x * 6.5) - 0.5));
    vec3 own = mix(vec3(0.0060, 0.0150, 0.0130), vec3(0.030, 0.090, 0.058), uDay) * (0.75 + 0.35 * rough3(vec3(q * 60.0, 3.0))) * (1.0 - 0.35 * post_) * mix(0.55, 1.0, smoothstep(FAR, FAR + 0.02, q.y));
    own = mix(own, mix(vec3(0.16, 0.14, 0.07), vec3(0.78, 0.60, 0.16), uDay), smoothstep(0.0065, 0.0050, rail - q.y));
    c = mix(c, own * (1.0 + 0.9 * full * (1.0 - uDay)), in_); }
  /* the stands: they come up out of the ground behind the pitch, tier on tier, a face on every seat */
  if (full > 0.001) {
    float up_ = 1.0 - full, drop_ = up_ * up_ * 0.92, y = q.y + drop_, top = brow(q.x), low = FAR + 0.120 + 0.018 * q.x * q.x, in_ = smoothstep(-0.002, 0.002, top - y) * step(rail, q.y);
    float v = clamp((y - low) / (top - low), 0.0, 1.0);
    if (in_ > 0.0) {
      float gap = smoothstep(0.018, 0.012, abs(v - 0.46)), rows = 21.0, r_ = pow(v, 0.88) * rows, i = floor(r_), tall = 1.0 / rows, near = 1.0 - 0.42 * v;
      vec3 s_ = mix(vec3(0.012, 0.015, 0.024), vec3(0.120, 0.118, 0.130), uDay) * (0.7 + 0.5 * v);
      /* two rows can overlap: the one in front hides the one behind */
      for (int k = 1; k >= 0; k--) {
        float row_ = i - float(k), px = q.x / (0.62 + 0.38 * v) * 27.0 / near + 0.5 * mod(row_, 2.0) + 3.7 * hash(vec3(row_, 2.0, 2.0)), j = floor(px), h1 = hash(vec3(j, row_, 1.0)), h2 = hash(vec3(j, row_, 5.0));
        float jump = uCheer * 0.55 * abs(sin(uTime * (5.0 + 2.5 * h1) + 6.3 * h2)) * step(0.18, h2), yy = r_ - row_ - 0.10 - jump - 0.04 * sin(uTime * 1.3 + 9.0 * h1) * (1.0 - uGroan) + uGroan * (0.10 + 0.16 * h2);
        float xx = (fract(px) - 0.5 - 0.16 * (h2 - 0.5)) * 1.05, head_ = length(vec2(xx * 1.05, yy - 0.90)), sits = step(0.05, h1);
        float body_ = smoothstep(0.40, 0.34, abs(xx) + 0.30 * max(0.0, yy - 0.45)) * smoothstep(0.80, 0.66, yy) * step(-0.6, yy);
        /* arms go up */
        float arm_ = uCheer * step(0.45, h1) * smoothstep(0.07, 0.03, abs(abs(xx) - 0.36 - 0.05 * sin(uTime * 7.0 + 9.0 * h2))) * step(0.5, yy) * step(yy, 1.42);
        /* or hands to their heads */
        arm_ = max(arm_, uGroan * step(0.40, h1) * smoothstep(0.085, 0.045, abs(abs(xx) - 0.36 + 0.55 * abs(yy - 0.88))) * step(0.55, yy) * step(yy, 1.10));
        vec3 skin_ = mix(vec3(0.62, 0.40, 0.27), vec3(0.20, 0.110, 0.070), fract(h1 * 5.0)), cloth_ = wool(h2) * (0.75 + 0.5 * smoothstep(-0.1, 0.8, yy));
        float light_ = mix(0.20, 0.95, uDay) * (0.80 + 0.35 * v) * (1.0 + 0.35 * uCheer - 0.42 * uGroan);
        s_ = mix(s_, cloth_ * light_, body_ * sits); s_ = mix(s_, skin_ * light_ * 1.15, max(smoothstep(0.275, 0.205, head_), arm_) * sits);
        s_ = mix(s_, mix(vec3(0.10, 0.06, 0.035), vec3(0.030, 0.022, 0.018), step(0.4, fract(h2 * 3.0))) * light_, smoothstep(0.275, 0.205, head_) * step(0.98, yy + 0.25 * abs(xx)) * sits);
      }
      float st = abs(fract(q.x / (0.55 + 0.45 * v) * 1.55 + 0.5) - 0.5); /* the ways up between them */
      s_ = mix(s_, mix(vec3(0.030, 0.036, 0.050), vec3(0.42, 0.40, 0.38), uDay) * (0.55 + 0.6 * step(0.5, fract(r_ * 1.5))), smoothstep(0.026, 0.020, st));
      /* the wall between the tiers, with its band of light, and the boards along the grass */
      s_ = mix(s_, mix(vec3(0.050, 0.060, 0.085), vec3(0.55, 0.52, 0.48), uDay) * (0.8 + 0.2 * step(0.5, fract(q.x * 9.0))), gap);
      s_ += vec3(1.0, 0.72, 0.36) * exp(-pow((v - 0.475) / 0.004, 2.0)) * mix(0.9, 0.5, uDay);
      s_ *= 1.0 - 0.55 * smoothstep(0.88, 1.0, v);
      /* small white flashes, more of them when it matters */
      { vec2 g = vec2(q.x, y) * 26.0, c_ = floor(g); float when = floor(uTime * 7.0 + 40.0 * hash(vec3(c_, 3.0))), h = hash(vec3(c_, mod(when, 97.0))); vec2 o = fract(g) - 0.5;
        s_ += vec3(1.0, 0.98, 0.94) * step(0.988 - 0.045 * uCheer + 0.02 * uGroan, h) * (exp(-dot(o, o) * 60.0) * 3.2 + exp(-dot(o, o) * 9.0) * 0.4) * mix(1.0, 0.85, uDay) * smoothstep(0.75, 1.0, full); }
      c = mix(c, s_, in_);
    }
    /* the roof: a thin dark edge, the lamps hung under it */
    { float e = y - top, roof = smoothstep(-0.004, 0.0, e) * smoothstep(0.052, 0.048, e) * step(FAR, q.y);
      vec3 r_ = mix(vec3(0.014, 0.018, 0.030), vec3(0.74, 0.70, 0.64), uDay) * (0.55 + 0.6 * smoothstep(0.0, 0.05, e)) * (0.86 + 0.14 * step(0.08, fract(q.x * 7.0)));
      c = mix(c, r_, roof);
      float x_ = (fract(q.x * 7.0) - 0.5) / 7.0; vec2 l_ = vec2(x_, e - 0.004); float on_ = smoothstep(0.72, 0.96, full - 0.10 * hash(vec3(floor(q.x * 7.0), 1.0, 1.0)));
      c += step(FAR, q.y) * on_ * vec3(1.0, 0.94, 0.80) * (exp(-dot(l_ * vec2(1.0, 2.2), l_ * vec2(1.0, 2.2)) / 0.00012) * 2.6 + 0.10 * exp(-length(l_) * 26.0) * mix(1.0, 0.6, uDay)); }
    /* two masts of lights over the roof */
    for (int k = 0; k < 2; k++) {
      float s2 = k == 0 ? -1.0 : 1.0; vec2 o = vec2(q.x - s2 * 0.80, y - 2.80); float on_ = smoothstep(0.80, 1.0, full);
      c = mix(c, mix(vec3(0.012, 0.015, 0.024), vec3(0.30, 0.30, 0.32), uDay), step(abs(o.x), 0.008) * step(o.y, 0.0) * step(brow(q.x), y));
      vec2 b = abs(o) - vec2(0.105, 0.055); float box_ = step(max(b.x, b.y), 0.0);
      c = mix(c, mix(vec3(0.016, 0.020, 0.030), vec3(0.115, 0.120, 0.135), uDay), box_);
      vec2 g = o / vec2(0.042, 0.0367); vec2 f_ = fract(g + 0.5) - 0.5;
      /* the lamps themselves, lit or not: round glass in the dark rack, brighter toward the sky */
      float lamp_ = length(f_ * vec2(1.14, 1.0)), glass_ = box_ * smoothstep(0.44, 0.36, lamp_);
      c = mix(c, mix(vec3(0.075, 0.090, 0.125), vec3(0.62, 0.68, 0.74), uDay) * (0.85 + 0.75 * f_.y + 0.5 * smoothstep(0.16, 0.06, length(f_ - vec2(-0.12, 0.14)))), glass_);
      c += box_ * on_ * vec3(1.0, 0.96, 0.86) * exp(-dot(f_, f_) * 11.0) * 2.6;
      c += on_ * vec3(1.0, 0.93, 0.78) * exp(-length(max(b, 0.0)) * 9.0) * mix(0.34, 0.22, uDay);
    }
  }
  /* the dark board behind the pitcher, so that a white ball can be seen: every ballpark has one */
  { float y = q.y + (1.0 - full) * (1.0 - full) * 0.92; vec2 b_ = abs(vec2(q.x - 0.34, y - 1.755)) - vec2(0.235, 0.150); float in_ = smoothstep(0.002, -0.002, max(b_.x, b_.y)) * step(rail, q.y) * step(0.001, full);
    c = mix(c, mix(vec3(0.0055, 0.0120, 0.0115), vec3(0.022, 0.062, 0.044), uDay) * (0.85 + 0.25 * step(0.06, fract(q.x * 14.0))), in_); }
  /* the field, as far off as a real one: x and z in meters from the plate */
  float g_ = smoothstep(0.0015, -0.0015, q.y - FAR);
  if (g_ > 0.0) {
    float D = 4.557 / max(FROM.y - q.y, 0.02); vec2 f = vec2(FROM.x + (q.x - FROM.x) * D / 4.9 - 0.12, D - 4.20) / 0.78;
    float ax = fwidth(f.x) * 1.2, az = fwidth(f.y) * 1.2, band = smoothstep(0.25 - ax * 0.13, 0.25 + ax * 0.13, abs(fract(f.x * 0.13 + 0.25) - 0.5)), way_ = smoothstep(0.25 - az * 0.05, 0.25 + az * 0.05, abs(fract(f.y * 0.05) - 0.5));
    float blade_ = rough3(vec3(q.x * 210.0, q.y * 520.0, 1.0)), soft_ = rough3(vec3(f * vec2(0.5, 0.16), 4.0)), cut_ = mix(band, 1.0 - band, way_ * 0.6);
    vec3 grass_ = mix(mix(vec3(0.0080, 0.0165, 0.0115), vec3(0.0135, 0.0260, 0.0165), cut_) * (0.6 + 0.9 * blade_) * (1.0 + 4.2 * full), mix(vec3(0.120, 0.235, 0.048), vec3(0.205, 0.330, 0.078), cut_) * (0.72 + 0.32 * soft_ + 0.35 * blade_), uDay);
    vec3 dirt_ = mix(vec3(0.0260, 0.0170, 0.0130) * (1.0 + 4.0 * full), vec3(0.420, 0.195, 0.100), uDay) * (0.74 + 0.30 * soft_ + 0.26 * rough3(vec3(q.x * 90.0, q.y * 380.0, 7.0)));
    /* bare ground between the bases, grass inside it and beyond */
    float in_ = 17.6 - abs(f.x) - abs(f.y - 19.4), out_ = 29.0 - length(f - vec2(0.0, 18.4)), bare_ = smoothstep(-az, az, out_) * smoothstep(az, -az, in_);
    vec3 own = mix(grass_, dirt_, bare_);
    /* the track along the fence */
    own = mix(own, dirt_, smoothstep(94.0, 97.0, f.y));
    /* the mound: a low round hill */
    { vec2 m_ = vec2((q.x - 0.327) / 0.52, q.y - 1.300); float w2 = 1.0 - m_.x * m_.x, up_ = 0.060 * exp(-m_.x * m_.x * 4.5) * smoothstep(0.0, 0.25, w2), rag_ = 0.004 * (rough3(vec3(q.x * 40.0, 2.0, 2.0)) - 0.5);
      if (w2 > 0.0) { float top_ = 0.026 * sqrt(w2) + up_ + rag_, foot_ = -0.036 * sqrt(w2) + rag_, on_ = smoothstep(-0.0015, 0.0015, top_ - m_.y) * smoothstep(-0.0015, 0.0015, m_.y - foot_);
        own = mix(own, dirt_ * mix(0.80, 1.18, smoothstep(foot_, top_, m_.y)) * (1.0 - 0.16 * m_.x * sign(uOrb.x - 0.33) * -1.0), on_); } }
    own += vec3(0.05, 0.035, 0.008) * uDay * exp(-abs(q.x - uOrb.x) * 1.5) * (1.0 - 0.7 * full);
    c = mix(c, mix(own, haze, 0.24 * smoothstep(40.0, 110.0, f.y) * (1.0 - 0.6 * full)), g_);
  }
  vec2 in2 = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in2.x, in2.y)));
  give(c, 1.0);
}`;

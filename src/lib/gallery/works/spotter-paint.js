/* What the spotter's rock and computer need in the shared surface shader: cracks that run through stone, enamel and steel, and a screen. */
export const CRACKS = /* glsl */ `
#ifdef CRACKED
uniform vec4 uSplit; /* where it was struck, how far the cracks have run, how they glow */
vec2 splits(vec3 p) {
  vec2 d = p.xz - uSplit.xy;
  float r = length(d) + max(0.0, 0.612 - p.y) * 0.85, w = atan(d.x, d.y), best = 9.0, wide = 0.0;
  w += 0.34 * (rough3(vec3(p.x * 9.0, p.y * 5.0, p.z * 9.0)) - 0.5) + 0.10 * (rough3(p * 34.0) - 0.5);
  for (int i = 0; i < 11; i++) {
    float f = float(i), h = hash(vec3(f, 3.0, 7.0)), a = f * 0.5712 + 0.42 * h, off = mod(w - a + 3.14159, 6.28318) - 3.14159, long_ = uSplit.z * (0.50 + 0.75 * hash(vec3(f, 9.0, 1.0)));
    if (abs(off) > 1.2) continue;
    float e = abs(off) * r, k = 0.0105 * (0.5 + 0.9 * h) * clamp((long_ - r) / (0.45 * long_ + 0.001), 0.0, 1.0);
    if (e - k < best - wide) { best = e; wide = k; }
  }
  /* and rings, broken off, between them */
  for (int i = 0; i < 2; i++) {
    float f = float(i), at_ = 0.115 + 0.150 * f + 0.075 * (rough3(vec3(p.xz * 7.0, f + 3.0)) - 0.5) * 2.0, e = abs(r - at_), k = 0.0058 * step(at_, uSplit.z * 0.75) * smoothstep(0.42, 0.55, rough3(vec3(cos(w) * 1.7, sin(w) * 1.7, f * 5.0)));
    if (e - k < best - wide) { best = e; wide = k; }
  }
  return vec2(best, wide);
}
#endif`;
export const GLOWING = /* glsl */ `
#ifdef CRACKED
  c += uSplit.w * vec3(1.0, 0.43, 0.085) * (in_ * (1.1 + 1.3 * rough3(vec3(vRest.xz * 30.0, uTime * 0.6))) + 0.22 * exp(-cut_.x * 34.0) * step(0.0002, cut_.y)) * mix(1.0, 0.07, uDay);
#endif
#ifdef ROBOT
  c += vTone.w * uOn * mix(vec3(0.62, 1.25, 1.75), vec3(0.50, 0.95, 1.30), uDay); /* its rings of light */
#endif
#ifdef SCREEN
  { /* it writes, line after line, as a computer does; switched off, the picture falls to a line, then to a dot */
    vec2 q = vTone.zw * 2.0 - 1.0;
    float open_ = smoothstep(0.35, 1.0, uOn), thin_ = smoothstep(0.0, 0.35, uOn), t_ = uTime * 0.55, page_ = floor(t_ / 7.0), at_ = mod(t_, 7.0);
    vec2 z_ = vec2(q.x / mix(0.02, 1.0, thin_), q.y / mix(0.012, 1.0, open_));
    float lit_ = step(abs(z_.x), 0.97) * step(abs(z_.y), 0.97) * step(0.002, uOn);
    vec3 glow_ = mix(vec3(0.020, 0.075, 0.130), vec3(0.045, 0.150, 0.230), 0.5 + 0.5 * z_.y);
    float ink_ = 0.0;
    for (int i = 0; i < 5; i++) {
      float f_ = float(i), long_ = 0.55 + 0.85 * hash(vec3(f_, page_, 4.0)), y_ = 0.60 - 0.29 * f_, run_ = clamp(at_ - f_ * 1.15, 0.0, 1.0) * long_;
      float in_line = step(abs(z_.y - y_), 0.058), x_ = z_.x + 0.72;
      ink_ = max(ink_, in_line * step(0.0, x_) * step(x_, run_) * step(0.16, fract(x_ * 3.1 + hash(vec3(f_, page_, 9.0)))));
      if (at_ > f_ * 1.15 && (at_ < (f_ + 1.0) * 1.15 || i == 4)) glow_ += vec3(0.85, 1.05, 1.15) * step(abs(z_.y - y_), 0.085) * step(abs(x_ - run_ - 0.075), 0.040) * (0.55 + 0.45 * step(0.5, fract(uTime * 1.6)));
    }
    glow_ += ink_ * vec3(0.50, 0.95, 1.15) * 0.8;
    glow_ = mix(vec3(0.75, 1.05, 1.25) * 1.5, glow_, open_);
    c += glow_ * lit_ * mix(1.0, 1.5, uDay); }
#endif`;

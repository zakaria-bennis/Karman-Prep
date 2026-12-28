/* What the spotter's rock and golden hands need in the shared surface shader: cracks that run through stone, and gold that ends in light. */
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
#ifdef GHOST
  { /* it is gold as far as the wrist, and light from there on */
    c *= mix(vec3(1.0), vec3(1.0, 0.80, 0.50), uDay);
    float arm_ = smoothstep(-0.150, -0.020, vRest.y), there_ = uGhost.x * smoothstep(-0.138, -0.045, vRest.y), rim_ = pow(1.0 - nv, 2.0);
    c += uGhost.y * vec3(1.0, 0.56, 0.17) * (0.13 + 0.50 * rim_ * ao);
    c = mix(c, vec3(1.0, 0.72, 0.33) * mix(1.25, 1.9, uDay), (1.0 - arm_) * 0.92);
    gl_FragColor = uRaw > 0.5 ? vec4(c * there_, there_) : vec4(clamp(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0) * there_, there_);
    return; }
#endif`;

/* The valley in the painting behind the knights. */
import { HEAD } from "./soft";

/* What the frame opens on: ridge behind ridge, mist lying between them. When the great one turns, the weather comes with it. */
export const VALE = /* glsl */ `${HEAD}
uniform float uStorm, uBurn;
uniform vec3 uOrb;
float ridge(float x, float k) {
  float s = 1.7 + k * 0.30, a = rough3(vec3(x * s + k * 17.0, k * 5.0, 1.0)), b = rough3(vec3(x * s * 4.3 + k * 9.0, k * 3.0, 4.0)), c = rough3(vec3(x * s * 15.0, k, 8.0));
  float h = (1.0 - abs(a * 2.0 - 1.0)) * 0.66 + b * 0.24;
  return log(exp(h * 17.0) + exp(0.34 * 17.0)) / 17.0 + c * 0.05; /* the valleys lie round, not cut */
}
float relief(vec2 q) {
  q += 0.55 * (vec2(rough3(vec3(q * 0.9, 1.0)), rough3(vec3(q * 0.9, 6.0))) - 0.5);
  float a = 1.0 - abs(lump(vec3(q, 2.0)) * 2.0 - 1.0), b = 1.0 - abs(lump(vec3(q * 2.3 + 4.0, 5.0)) * 2.0 - 1.0), c = lump(vec3(q * 5.6, 9.0)), d = lump(vec3(q * 12.0, 3.0));
  return a * 0.50 + b * a * 0.28 + c * 0.15 + d * 0.07;
}
void main() {
  vec2 p = vBay.xy;
  float high = clamp((p.y - 1.12) / 1.87, 0.0, 1.0), d = length((p - uOrb.xy) * vec2(1.0, 1.15));
  /* the air: a clear gold morning, or a cold deep night */
  vec3 day_ = mix(vec3(1.05, 0.74, 0.42), vec3(0.26, 0.44, 0.66), smoothstep(0.15, 0.95, high + 0.18 * smoothstep(0.2, 1.6, d)));
  day_ += vec3(1.0, 0.72, 0.36) * (exp(-d * 2.4) * 0.75 + exp(-d * d * 34.0) * 2.6);
  vec3 dark_ = mix(vec3(0.050, 0.082, 0.150), vec3(0.008, 0.015, 0.045), smoothstep(0.1, 0.9, high));
  dark_ += vec3(0.28, 0.40, 0.62) * exp(-d * 2.1) * 0.45;
  float stars = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 g = p * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
    float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0)); vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
    stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22);
  }
  vec2 q = (p - uOrb.xy) / 0.115; float r2 = dot(q, q);
  float seas = rough3(vec3(q * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(q * 4.5, 6.0)) * 0.4;
  dark_ += vec3(0.80, 0.88, 1.0) * stars * (1.0 - exp(-d * 2.4) * 0.9);
  dark_ = mix(dark_, vec3(1.0, 0.94, 0.82) * (0.55 + 0.8 * smoothstep(0.32, 0.62, seas)) * 1.35, smoothstep(1.0, 0.90, r2));
  /* clouds: a few long ones at rest; with the storm they roll up over everything, turning */
  vec3 w = vec3(p.x * 0.85 + uTime * 0.022, p.y * 2.0 - uTime * 0.006, uTime * 0.020 + uStorm * 0.9);
  w.xy += (0.7 - 0.38 * uStorm) * (vec2(rough3(w * 1.3), rough3(w * 1.3 + 9.0)) - 0.5);
  float puff = rough3(w * 1.5) * 0.60 + rough3(w * 4.0 + 3.0) * 0.27 + rough3(w * 10.5) * 0.13;
  float cloud = smoothstep(0.62 - 0.26 * uStorm, 0.80 - 0.22 * uStorm, puff + 0.10 * uStorm * high);
  vec3 w2 = w + vec3(normalize(uOrb.xy - p + 1e-4) * 0.10, 0.0);
  float side = clamp((puff - (rough3(w2 * 1.5) * 0.60 + rough3(w2 * 4.0 + 3.0) * 0.27 + rough3(w2 * 10.5) * 0.13)) * 8.0 + 0.5, 0.0, 1.0);
  vec3 bright = mix(mix(vec3(0.030, 0.042, 0.075), vec3(0.16, 0.21, 0.31), side), mix(vec3(0.60, 0.50, 0.47), vec3(1.25, 1.02, 0.74), side), uDay);
  vec3 heavy = mix(mix(vec3(0.010, 0.013, 0.024), vec3(0.075, 0.090, 0.130), side * side), mix(vec3(0.130, 0.125, 0.140), vec3(0.62, 0.52, 0.44), side * side), uDay);
  vec3 c = mix(mix(dark_, day_, uDay) * mix(1.0, 0.45, uStorm), mix(bright, heavy, uStorm), cloud * mix(0.75, 0.96, uStorm));
  c += uBurn * vec3(1.0, 0.36, 0.08) * (0.10 + 0.5 * cloud * (1.0 - side)) * exp(-length(p - vec2(-0.45, 1.25)) * 1.5);
  /* the land */
  vec3 haze = mix(mix(vec3(0.050, 0.078, 0.135), vec3(0.98, 0.74, 0.48), uDay), mix(vec3(0.020, 0.026, 0.044), vec3(0.34, 0.31, 0.31), uDay), uStorm);
  for (int k = 0; k < 5; k++) {
    float f = float(k), foot = 1.98 - 0.225 * f - 0.008 * f * f, tall = 0.80 - 0.050 * f, x = p.x + f * 2.3, h = foot + tall * (ridge(x, f) - 0.34);
    float on_ = smoothstep(-0.003, 0.003, h - p.y);
    if (on_ <= 0.0) continue;
    float below = h - p.y, big = 3.2 + f * 0.9;
    /* rock, folded and broken: the same relief looked at from two places a little apart, toward the light */
    vec2 l_ = normalize(uOrb.xy - p + 1e-4) * vec2(0.020, 0.012), g = vec2(x + 0.30 * p.y, p.y * 1.55 - 0.25 * x);
    float e0 = relief(g * big + f * 7.0), e1 = relief((g + l_) * big + f * 7.0);
    float face_ = clamp(0.46 + (e0 - e1) * 4.4, 0.0, 1.0), crease = smoothstep(0.30, 0.75, e0);
    float s0 = ridge(x + 0.05, f), s1 = ridge(x - 0.05, f), broad = clamp(0.5 + (s0 - s1) * 3.2 * clamp((uOrb.x - p.x) * 3.0, -1.0, 1.0), 0.0, 1.0);
    broad = mix(broad, 0.5, smoothstep(0.10, 0.42, below));
    face_ = clamp(mix(face_, 0.5, 0.35) + (broad - 0.5) * 0.75, 0.0, 1.0);
    float lit_ = face_ * mix(0.65, 1.0, crease);
    vec3 own = mix(mix(vec3(0.008, 0.012, 0.022), vec3(0.105, 0.145, 0.220), lit_ * lit_), mix(vec3(0.085, 0.090, 0.115), vec3(0.74, 0.53, 0.34), lit_), uDay);
    /* snow lies on what faces up, high on the far ones */
    float snow = smoothstep(0.52, 0.72, face_ + 0.25 * (rough3(vec3(g * 9.0, f)) - 0.5)) * smoothstep(0.30, 0.02, below) * smoothstep(3.2, 0.6, f);
    own = mix(own, mix(vec3(0.17, 0.23, 0.35), vec3(1.05, 0.88, 0.70), uDay), snow * 0.8) * mix(1.0, 0.42, uStorm);
    vec3 land = mix(own, haze, exp(-(f + 0.45) * 0.60));
    float fog = below + 0.10 * (rough3(vec3(p.x * 2.1 + uTime * 0.015 + f, p.y * 5.0, f * 3.0)) - 0.5);
    land = mix(land, haze, smoothstep(0.06, 0.40, fog) * mix(0.95, 0.72, f / 4.0));
    c = mix(c, land, on_);
  }
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30, under = front - up_;
  vec2 in_ = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in_.x, in_.y)));
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(under, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  give(c, smoothstep(front + 0.03, front - 0.03, up_));
}`;

/** Its far mountains, for other pictures. */
export const RIDGES = VALE.slice(VALE.indexOf("float ridge("), VALE.indexOf("void main()"));

/* The stairway's moon, clouds and sky. */
import { HEAD } from "./soft";

/* Lit as the real one is: dust that throws light straight back, so it stays bright to its very edge, and falls off only at the line of dawn. */
export const MOON = /* glsl */ `${HEAD}
uniform sampler2D uGround, uFacing;
uniform float uFlare;
void main() {
  vec3 d = normalize(vRest), v = normalize(uEyeAt - vAt);
  vec2 at = d.xy / max(length(d.xy), 1e-5) * sqrt((1.0 - d.z) * 0.5) * 0.5 + 0.5;
  float ground = texture2D(uGround, at).r;
  vec3 m = normalize(texture2D(uFacing, at).rgb * 2.0 - 1.0);
  float m0 = max(dot(m, uSun), 0.0), day_ = smoothstep(-0.05, 0.09, dot(d, uSun)), mu = max(dot(d, v), 0.05);
  float sun = ground * day_ * (0.90 * m0 / (m0 + mu) + 0.52 * m0) * 1.25;
  vec3 tint = mix(vec3(1.0, 0.965, 0.90), vec3(0.90, 0.95, 1.0), smoothstep(0.25, 0.7, ground));
  /* night: it burns brighter as they come near; its dark side holds a breath of light from the earth */
  vec3 night = tint * (sun * mix(1.0, 1.65, uNear) * (1.0 + 0.55 * uFlare) + ground * vec3(0.012, 0.017, 0.028) * (1.0 + mu));
  /* day: pale, the blue of the air lying over it; the dark side is only air */
  vec3 noon = mix(vec3(0.42, 0.56, 0.74), vec3(1.0, 0.985, 0.95) * 1.28, pow(clamp(sun * mix(0.80, 0.98, uNear), 0.0, 1.0), 0.85));
  float solid = mix(1.0, smoothstep(0.0, 0.42, sun) * 0.86 + 0.10, uDay);
  vec3 c = mix(night, noon, uDay);
  /* asleep: a ball of cold stone under the hall's lamp */
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.12, uWake), up_ = vBay.y + (rough3(vBay * 8.0) - 0.5) * 0.20;
  float asleep = smoothstep(front - 0.05, front + 0.05, up_), under = front - up_;
  vec3 l = normalize(uLamp - vBay);
  float key = max(dot(m, l), 0.0), fill = 0.5 + 0.5 * m.y;
  vec3 dull = vec3(0.43, 0.405, 0.37) * (0.55 + 0.75 * ground) * (mix(vec3(1.0, 0.76, 0.5) * 0.50, vec3(1.0, 0.92, 0.8) * 0.95, uDay) * key
    + mix(vec3(0.10, 0.13, 0.20), vec3(0.62, 0.64, 0.66), uDay) * (0.35 + 0.5 * fill) + mix(vec3(0.12, 0.17, 0.27), vec3(0.25), uDay) * max(0.0, dot(m, normalize(vec3(-0.8, 0.45, 0.35)))));
  c = mix(c, dull, asleep);
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-under * under / 0.0009) * vec3(1.0, 0.62, 0.24) * 1.1;
  give(c, mix(solid, 1.0, asleep));
}`;

/* Heaped clouds, grown puff upon puff and lit through their depth: the picture keeps apart the light of the sun, of the sky, and from behind.
   They live: their edges curl over slowly, and they part when the climber gets there. */
export const CLOUD = /* glsl */ `${HEAD}
uniform sampler2D uPuff;
uniform vec3 uMoonAt;
uniform vec4 uFit;
uniform vec4 uHow; /* how solid, how far off, how much it curls, how bright */
uniform vec4 uFrame;
void main() {
  vec2 q = vTone.xy, a = vRest.xy;
  float t = uTime * 0.05;
  vec2 curl_ = vec2(rough3(vec3(a * 5.0, t)), rough3(vec3(a * 5.0 + 31.0, t + 4.0))) - 0.5;
  curl_ += 0.45 * (vec2(rough3(vec3(a * 13.0, t * 2.2)), rough3(vec3(a * 13.0 + 11.0, t * 2.2 + 7.0))) - 0.5);
  vec4 p = texture2D(uPuff, q + curl_ * uHow.z);
  /* the thin edge comes and goes */
  float thin = rough3(vec3(a * 16.0, t * 3.0));
  p.a *= smoothstep(0.0, 0.45, p.a + (thin - 0.35) * 0.5);
  float d = length(vAt.xy - uMoonAt.xy), near_ = exp(-max(0.0, d - 0.34) * 1.9), up_ = clamp((vAt.y - uMoonAt.y) / max(d, 0.1), -1.0, 1.0);
  float air = uHow.y;
  vec3 noon = vec3(1.0, 0.945, 0.86) * pow(p.r, 1.25) * 2.5 + vec3(0.40, 0.55, 0.80) * p.g * 0.62;
  noon = mix(noon, vec3(0.42, 0.62, 0.84), air * 0.55);
  /* the moon stands above and behind them: their tops and edges catch it, their depths stay blue */
  float rim = pow(1.0 - p.a, 1.2) * p.a * 2.4, moonlit = pow(p.r, 2.1) * 1.75 + pow(p.g, 2.6) * 0.35;
  vec3 night = vec3(0.62, 0.76, 1.0) * mix(0.16, 0.92, near_) * mix(0.42, 0.95, uNear) * (moonlit * 0.62 + rim * 0.12 * near_) + vec3(0.010, 0.017, 0.042) * (0.3 + p.g);
  night = mix(night, vec3(0.020, 0.036, 0.085), air * 0.45);
  float wake = smoothstep(0.45, 1.0, uWake);
  /* it stays inside the picture, under the frame's shade */
  vec3 eye_ = uEyeAt * uFit.w + uFit.xyz;
  vec2 wall_ = eye_.xy + (vBay.xy - eye_.xy) * (eye_.z - 0.038) / (eye_.z - vBay.z);
  vec2 in_ = min(wall_ - uFrame.xy, uFrame.zw - wall_);
  float edge = smoothstep(0.0, 0.012, min(in_.x, in_.y)), shade = mix(0.55, 1.0, smoothstep(0.0, 0.09, min(in_.x, in_.y)));
  give(mix(night, noon, uDay) * uHow.w * shade, p.a * uHow.x * wake * edge);
}`;

/* The frame behind it opens on the real sky. */
export const SKY = /* glsl */ `${HEAD}
uniform vec3 uMoonAt;
uniform float uSince;
float falling(vec2 p, float t, vec2 from, vec2 way) {
  if (t < 0.0 || t > 1.5) return 0.0;
  vec2 q = p - from - way * t * 1.35;
  float along_ = dot(q, -normalize(way)), off = length(q + normalize(way) * along_), tail_ = 0.42 * smoothstep(0.0, 0.3, t);
  return step(0.0, along_) * (1.0 - smoothstep(0.0, max(tail_, 0.001), along_)) * exp(-off * off / (0.0000035 + 0.00002 * max(0.0, 1.0 - along_ / 0.5))) * (1.0 - smoothstep(0.7, 1.5, t));
}
void main() {
  float d = length(vAt.xy - uMoonAt.xy), low = smoothstep(3.0, 1.2, vBay.y);
  /* high thin cloud, drawn out by the wind */
  vec2 h_ = vBay.xy - vec2(0.0, 2.0);
  h_ = vec2(h_.x * 0.93 + h_.y * 0.37, h_.y * 0.93 - h_.x * 0.37);
  vec3 w = vec3(h_.x * 0.9 - uTime * 0.010, h_.y * 2.0, uTime * 0.006);
  w.xy += 1.1 * (vec2(rough3(w * 1.2), rough3(w * 1.2 + 9.0)) - 0.5);
  float hairs = rough3(vec3(w.x * 2.2, w.y * 9.0, w.z)) * 0.5 + rough3(vec3(w.x * 5.0 + 3.0, w.y * 23.0, w.z)) * 0.3 + rough3(vec3(w.x * 9.0, w.y * 52.0, w.z)) * 0.2;
  float veil = smoothstep(0.46, 0.80, rough3(w * 1.05 + 5.0)) * (0.25 + 1.1 * hairs * hairs);
  vec3 noon = mix(vec3(0.115, 0.285, 0.590), vec3(0.42, 0.62, 0.82), low * low) + vec3(0.30, 0.28, 0.24) * veil * 0.8;
  float shine = exp(-max(0.0, d - 0.42) * 4.2) * mix(0.30, 1.0, uNear);
  vec3 night = mix(vec3(0.0045, 0.0085, 0.026), vec3(0.022, 0.038, 0.086), low) + vec3(0.085, 0.125, 0.21) * shine + vec3(0.05, 0.065, 0.10) * veil * (0.25 + 1.4 * shine);
  /* small round stars, few bright, many faint */
  float stars = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 g = vBay.xy * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
    float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0));
    vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
    stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22) * (0.8 + 0.2 * sin(uTime * (0.8 + h2 * 1.6) + h * 90.0));
  }
  night += vec3(0.85, 0.91, 1.0) * stars * (1.0 - 0.8 * shine) * (1.0 - 0.8 * veil);
  float s_ = falling(vBay.xy, uSince - 0.5, vec2(0.95, 2.98), vec2(-0.80, -0.42)) + falling(vBay.xy, uSince - 1.3, vec2(0.30, 3.02), vec2(-0.75, -0.40)) * 0.8 + falling(vBay.xy, uSince - 1.8, vec2(1.05, 2.60), vec2(-0.70, -0.36)) + falling(vBay.xy, uSince - 3.4, vec2(0.70, 3.0), vec2(-0.78, -0.43)) * 0.7;
  night += vec3(1.0, 0.95, 0.85) * s_ * 1.6;
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30;
  /* the moulding throws a little shade on it, so it lies inside the frame */
  vec2 in_ = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  float shade = mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in_.x, in_.y)));
  vec3 c = mix(night, noon, uDay) * shade;
  float under = front - up_;
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(under, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  give(c, smoothstep(front + 0.03, front - 0.03, up_));
}`;

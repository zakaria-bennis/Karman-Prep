/* The wizards' lake and sky, their ice, flames and water. */
import { PRE } from "./paint";
import { FILM, HEAD, LUMP } from "./soft";
import { DOZE, WATERY } from "./can-paint";
import { RIDGES } from "./dragon-paint";

/* What the frame opens on: a lake in the mountains, with a wood on its shore. It freezes, it burns, it fills with fog, and its sun goes out. */
export const LAKE = /* glsl */ `${HEAD}
uniform float uIceIn, uBlazeIn, uFogIn, uNightIn, uWonder;
uniform vec3 uOrb, uShade;
uniform float uDip;
${RIDGES}
float wood(float x) {
  float h = 0.0;
  for (int k = 0; k < 3; k++) {
    float s = 15.0 + 7.0 * float(k), i = floor(x * s + float(k) * 3.7), f = fract(x * s + float(k) * 3.7) - 0.5, a = hash(vec3(i, 2.0 + float(k), 5.0));
    h = max(h, (0.075 + 0.150 * a) * (0.62 + 0.55 * rough3(vec3(x * 1.7, 3.0, 1.0))) * (1.0 - abs(f) * 2.0 / (0.55 + 0.4 * a)));
  }
  return max(h, 0.050 + 0.02 * rough3(vec3(x * 30.0, 1.0, 1.0)));
}
void main() {
  vec2 p = vBay.xy, q = p;
  float line = 1.600, under_ = line - p.y, lake = step(0.0, under_), far_ = clamp(under_ / 0.45, 0.0, 1.0);
  if (lake > 0.5) { /* the lake shows it all again, upside down, drawn out by small waves */
    q.y = 2.0 * line - p.y;
    float calm_ = mix(1.0, 0.12, uIceIn), z = 1.0 / (under_ + 0.05);
    float w0 = rough3(vec3(p.x * 5.0 * z * 0.35, z * 9.0 + uTime * 0.5, uTime * 0.25)) - 0.5, w1 = rough3(vec3(p.x * 14.0 * z * 0.35, z * 26.0 - uTime * 0.7, uTime * 0.4)) - 0.5;
    q += calm_ * vec2(w0 * 0.030 + w1 * 0.014, w0 * 0.16 + w1 * 0.07) * (0.25 + 1.5 * far_);
    q.y = max(q.y, line);
  }
  float high = clamp((q.y - 1.6) / 1.40, 0.0, 1.0), d = length((q - uOrb.xy) * vec2(1.0, 1.1)), wild = max(max(uIceIn, uBlazeIn), uFogIn);
  float out_ = uNightIn;
  vec3 day_ = mix(vec3(0.95, 0.76, 0.56), vec3(0.16, 0.36, 0.66), smoothstep(0.02, 0.85, high + 0.15 * smoothstep(0.2, 1.4, d)));
  day_ += vec3(1.0, 0.80, 0.50) * (exp(-d * 2.6) * 0.65 + exp(-d * d * 60.0) * 3.0);
  vec3 dark_ = mix(vec3(0.045, 0.080, 0.150), vec3(0.007, 0.014, 0.045), smoothstep(0.0, 0.8, high));
  dark_ += vec3(0.28, 0.40, 0.62) * exp(-d * 2.3) * 0.42;
  float stars = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 g = q * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
    float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0)); vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
    stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22);
  }
  vec2 m = (q - uOrb.xy) / 0.100; float r2 = dot(m, m), seas = rough3(vec3(m * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(m * 4.5, 6.0)) * 0.4;
  dark_ += vec3(0.80, 0.88, 1.0) * stars * (1.0 - exp(-d * 2.4) * 0.9);
  dark_ = mix(dark_, vec3(1.0, 0.94, 0.82) * (0.55 + 0.8 * smoothstep(0.32, 0.62, seas)) * 1.35, smoothstep(1.0, 0.90, r2));
  vec3 c = mix(dark_, day_, uDay);
  /* something round and black goes over the light. What is left is a thin burning ring */
  float ds = length(q - uShade.xy), ring_ = exp(-max(0.0, ds - 0.104) * 26.0) + 0.35 * exp(-max(0.0, ds - 0.104) * 6.0) * (0.6 + 0.8 * rough3(vec3(normalize(q - uShade.xy + 1e-5) * 3.0, 2.0)));
  c = mix(c, vec3(0.0050, 0.0065, 0.0135) + vec3(0.7, 0.82, 1.0) * stars * 0.7, out_ * 0.985);
  c += out_ * out_ * ring_ * vec3(1.0, 0.86, 0.66) * mix(0.75, 1.2, uDay) * step(0.0, ds);
  c = mix(c, vec3(0.0030, 0.0036, 0.0070) * (1.0 + 3.0 * uDay * (1.0 - out_)), smoothstep(0.106, 0.101, ds) * max(smoothstep(0.55, 1.0, out_), mix(smoothstep(1.0, 0.90, r2), smoothstep(0.17, 0.07, d), uDay)));
  /* clouds; with the wildness they roll up over everything */
  vec3 w = vec3(q.x * 0.85 + uTime * 0.018, q.y * 2.0, uTime * 0.020 + wild * 0.7);
  w.xy += 0.6 * (vec2(rough3(w * 1.3), rough3(w * 1.3 + 9.0)) - 0.5);
  float puff = rough3(w * 1.5) * 0.60 + rough3(w * 4.0 + 3.0) * 0.27 + rough3(w * 10.5) * 0.13, cloud = smoothstep(0.60 - 0.22 * wild, 0.80 - 0.20 * wild, puff) * smoothstep(0.0, 0.25, high);
  vec3 w2 = w + vec3(normalize(uOrb.xy - q + 1e-4) * 0.10, 0.0);
  float side = clamp((puff - (rough3(w2 * 1.5) * 0.60 + rough3(w2 * 4.0 + 3.0) * 0.27 + rough3(w2 * 10.5) * 0.13)) * 8.0 + 0.5, 0.0, 1.0);
  vec3 bright = mix(mix(vec3(0.028, 0.042, 0.078), vec3(0.15, 0.20, 0.31), side), mix(vec3(0.55, 0.56, 0.62), vec3(1.15, 1.02, 0.86), side), uDay);
  bright = mix(bright, mix(vec3(0.10, 0.14, 0.20), vec3(0.78, 0.86, 0.94), uDay) * (0.5 + 0.7 * side), uIceIn * 0.8);
  bright = mix(bright, vec3(0.62, 0.17, 0.045) * (0.25 + 1.3 * (1.0 - high)) * (0.4 + 0.9 * (1.0 - side)), uBlazeIn * 0.85);
  c = mix(c, bright * mix(1.0, 0.05, out_), cloud * 0.85);
  c += uBlazeIn * vec3(1.0, 0.33, 0.06) * exp(-high * 3.4) * mix(0.65, 0.55, uDay);
  vec3 haze = mix(vec3(0.050, 0.080, 0.140), vec3(0.88, 0.76, 0.64), uDay);
  haze = mix(haze, mix(vec3(0.15, 0.20, 0.29), vec3(0.88, 0.93, 0.98), uDay), uIceIn * 0.8);
  haze = mix(haze, vec3(0.62, 0.20, 0.055), uBlazeIn * 0.75) * mix(1.0, 0.035, out_);
  /* the mountains */
  for (int k = 0; k < 3; k++) {
    float f = float(k), foot = 1.93 - 0.120 * f, tall = 0.86 - 0.22 * f, x = q.x * (1.0 + 0.15 * f) + f * 3.1 + 4.4, h = foot + tall * (ridge(x, f + 1.0) - 0.40), on_ = smoothstep(-0.003, 0.003, h - q.y);
    if (on_ <= 0.0) continue;
    float below = h - q.y, big = 3.4 + f;
    vec2 l_ = normalize(uOrb.xy - q + 1e-4) * vec2(0.020, 0.012), g = vec2(x + 0.30 * q.y, q.y * 1.55 - 0.25 * x);
    float e0 = relief(g * big + f * 7.0), e1 = relief((g + l_) * big + f * 7.0), face_ = clamp(0.48 + (e0 - e1) * 4.6, 0.0, 1.0), lit_ = face_ * mix(0.62, 1.0, smoothstep(0.30, 0.75, e0));
    vec3 own = mix(mix(vec3(0.008, 0.013, 0.024), vec3(0.095, 0.135, 0.205), lit_ * lit_), mix(vec3(0.070, 0.095, 0.120), vec3(0.56, 0.50, 0.40), lit_), uDay);
    float line_ = mix(0.17 - 0.05 * f, 1.4, uIceIn), snow = smoothstep(0.42, 0.62, face_ + 0.3 * (rough3(vec3(g * 9.0, f)) - 0.5) + 0.35 * uIceIn) * smoothstep(line_, line_ * 0.4, below + 0.06 * (rough3(vec3(g * 5.0, 3.0)) - 0.5));
    own = mix(own, mix(vec3(0.17, 0.23, 0.35), vec3(1.0, 0.95, 0.90), uDay) * mix(0.55, 1.05, lit_), snow * 0.9);
    own = mix(own, own * vec3(1.5, 0.55, 0.30), uBlazeIn * 0.8) * mix(1.0, 0.04, out_);
    c = mix(c, mix(own, haze, exp(-(f + 0.55) * 0.75) + smoothstep(0.05, 0.42, below) * 0.42), on_);
  }
  /* the wood along the water */
  float t0 = line + wood(q.x + 7.0), on_ = smoothstep(-0.004, 0.004, t0 - q.y), rag = rough3(vec3(q.x * 60.0, q.y * 90.0, 2.0));
  vec3 tree_ = mix(vec3(0.004, 0.007, 0.010), vec3(0.030, 0.052, 0.038), uDay) * (0.5 + rag);
  tree_ = mix(tree_, mix(vec3(0.12, 0.16, 0.23), vec3(0.82, 0.88, 0.94), uDay), uIceIn * smoothstep(0.40, 0.66, rag + 0.25 * smoothstep(0.08, 0.0, t0 - q.y)));
  /* and it burns: tongues of it, going up */
  vec3 fq = vec3(q.x * 7.0, q.y * 4.2 - uTime * 1.5, uTime * 0.35); fq.x += 0.9 * (rough3(vec3(q.x * 5.0, q.y * 7.0 - uTime * 1.9, 4.0)) - 0.5);
  float tongue = rough3(fq) * 0.68 + rough3(fq * vec3(2.4, 1.8, 1.0) + 5.0) * 0.32, over_ = max(0.0, q.y - line - 0.03), heat = clamp((tongue - 0.30 - over_ * 1.25) * 2.9, 0.0, 1.0) * uBlazeIn;
  c = mix(c, tree_ * mix(1.0, 0.05, out_) + uBlazeIn * vec3(1.0, 0.25, 0.03) * smoothstep(0.42, 0.75, rag) * 0.5, on_);
  c += (vec3(1.0, 0.20, 0.018) * heat + vec3(0.80, 0.30, 0.035) * smoothstep(0.45, 1.0, heat) * 0.9) * mix(0.72, 0.80, uDay) * (0.45 + 0.75 * smoothstep(0.30, 0.62, rough3(fq * vec3(3.4, 2.2, 1.0) + 11.0)));
  if (lake > 0.5) {
    c *= mix(vec3(0.50, 0.62, 0.66), vec3(0.80, 0.90, 0.94), 1.0 - far_) * 0.92;
    c += mix(vec3(0.001, 0.003, 0.005), vec3(0.012, 0.035, 0.040), uDay) * mix(1.0, 0.1, out_);
    /* the ice closes over it from its shores */
    float z = 1.0 / (under_ + 0.10), n_ = rough3(vec3(p.x * z * 2.0, z * 4.0, 1.0)), shut = smoothstep(0.0, 0.10, uIceIn * 1.25 - 0.55 * n_ - 0.25 * far_);
    float crack = pow(1.0 - abs(rough3(vec3(p.x * z * 1.8, z * 3.2, 7.0)) * 2.0 - 1.0), 26.0);
    vec3 floe = mix(vec3(0.085, 0.125, 0.185), vec3(0.66, 0.78, 0.86), uDay) * (0.75 + 0.5 * rough3(vec3(p.x * z * 6.0, z * 14.0, 3.0))) + crack * mix(vec3(0.10, 0.15, 0.20), vec3(0.4), uDay);
    c = mix(c, floe * mix(1.0, 0.05, out_), shut * 0.80);
    c = mix(c, haze, exp(-under_ * 60.0) * 0.55);
    vec2 e_ = (p - vec2(0.12, 1.345)) * vec2(1.0, 3.0); float r_ = length(e_) + 0.035 * (rough3(vec3(p * 26.0, uTime * 2.2)) - 0.5), foam = smoothstep(0.115, 0.03, r_) * (0.45 + 0.9 * rough3(vec3(p * vec2(60.0, 90.0), uTime * 3.0))) + 0.38 * exp(-r_ * 7.0) * smoothstep(0.35, 1.0, sin(r_ * 92.0 - uTime * 11.0));
    c = mix(c, mix(vec3(0.30, 0.38, 0.46), vec3(0.95, 0.98, 1.0), uDay), clamp(foam * uDip, 0.0, 0.92));
  }
  /* fog comes over the water and swallows it */
  vec3 fw = vec3(p.x * 1.3 - uTime * 0.10, p.y * 2.4 - uTime * 0.03, uTime * 0.09);
  float bank = rough3(fw * 1.6) * 0.6 + rough3(fw * 4.2 + 3.0) * 0.28 + rough3(fw * 11.0) * 0.12, fog_ = smoothstep(0.0, 0.40, uFogIn * 1.55 - (p.y - 1.1) * 0.40 - 0.50 * (1.0 - bank));
  c = mix(c, mix(vec3(0.085, 0.110, 0.155), vec3(0.74, 0.77, 0.80), uDay) * (0.62 + 0.75 * bank) * mix(1.0, 0.045, out_), fog_ * 0.94);
  /* in the end it is the clearest it has ever been */
  c *= 1.0 + 0.14 * uWonder;
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30, seam_ = front - up_;
  vec2 in_ = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in_.x, in_.y)));
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(seam_, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  give(c, smoothstep(front + 0.03, front - 0.03, up_));
}`;

/* Ice that grows out of the rock, one blade after the other, and goes back to water: thinner, rounder, lower. */
export const ICE_VERT = /* glsl */ `
attribute vec4 heart, axis, ring; /* where it stands, and how late; which way and how long, chance; how far out, how far along */
attribute vec3 flat_;
uniform vec2 uIce; /* how far grown, how far gone */
uniform vec4 uFit;
varying vec3 vAt, vRest, vN, vWorld, vBay;
varying vec4 vTone;
void main() {
  float g = clamp((uIce.x - heart.w) / 0.42, 0.0, 1.0), k = 1.0 - pow(1.0 - g, 3.0), m = clamp(uIce.y * 1.35 - 0.35 * axis.w, 0.0, 1.0), s = ring.w;
  vec3 y_ = normalize(axis.xyz);
  float long_ = k * (1.0 - m * m * (1.0 - 0.10 * s));
  vec3 off = ring.xyz * sqrt(k) * mix(1.0, 0.30 + 0.55 * sqrt(max(0.0, 1.0 - s * s)), m) * (1.0 - 0.62 * m * s);
  float drip = 0.10 * m * sin(axis.w * 40.0 + s * 17.0 + atan(ring.z, ring.x) * 3.0);
  vec3 p = heart.xyz + axis.xyz * s * long_ + off * (1.0 + drip);
  if (k < 0.002 || m > 0.995) p = vec3(9.0);
  vAt = p; vRest = heart.xyz * 3.0 + axis.xyz * s + ring.xyz;
  vN = normalize(mix(flat_, normalize(ring.xyz + 1e-5) + y_ * s * 0.8, 0.12 + 0.75 * m));
  vBay = p * uFit.w + uFit.xyz;
  vec4 w = modelMatrix * vec4(vBay, 1.0); vWorld = w.xyz;
  vTone = vec4(s, m, axis.w, k);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const ICE_FRAG = /* glsl */ `${PRE}
${DOZE}
${WATERY}
uniform float uBack;
void main() {
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  float s = vTone.x, melt = vTone.y, wet_ = smoothstep(0.02, 0.25, melt);
  vec3 q = vRest * 17.0; float e = 0.22;
  vec3 dents = vec3(rough3(q), rough3(q + 9.0), rough3(q + 17.0)) - 0.5;
  n = normalize(n + dents * mix(0.34, 0.55, wet_));
  float nv = max(dot(n, v), 0.0), f = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
  /* clear, and blue where it is deep */
  vec3 in_ = refract(-v, n, 0.76), back_ = see(in_, 0.16) * vec3(0.62, 0.86, 0.96) * mix(0.70, 0.62, uDay);
  back_ += mix(vec3(0.010, 0.034, 0.062), vec3(0.060, 0.185, 0.260), uDay) * (0.6 + 0.8 * (1.0 - nv));
  /* white cracks and clouds, at three depths inside it */
  float inner = 0.0;
  for (int i = 0; i < 3; i++) {
    vec3 d_ = vRest + in_ * (0.012 + 0.030 * float(i));
    inner += (pow(1.0 - abs(rough3(d_ * (9.0 + 4.0 * float(i)) + 3.0) * 2.0 - 1.0), 17.0) * 0.9 + 0.30 * smoothstep(0.54, 0.80, rough3(d_ * 13.0 + 20.0))) * (1.0 - 0.25 * float(i));
  }
  /* rime on its edges and its foot */
  float rime = smoothstep(0.44, 0.72, rough3(vRest * 21.0) + 0.30 * smoothstep(0.30, 0.0, s) + 0.10 * smoothstep(0.75, 1.0, s)) * (1.0 - wet_) * 0.75;
  vec3 l = uLamp - vBay; float d2 = dot(l, l); l = normalize(l);
  vec3 key = mix(vec3(46.0, 34.0, 21.0) * uKey, vec3(38.0, 34.0, 28.0), uDay) / d2 * mix(0.45, 1.0, unshaded(vBay, n));
  vec3 lit_ = key / 3.1416 * (0.30 + 0.70 * max(dot(n, l), 0.0)) + see(n, 0.9) * 0.8;
  vec3 c = back_ + (inner * 0.36 + rime * 0.55) * lit_ * vec3(0.82, 0.92, 1.0);
  c = mix(c, see(reflect(-v, n), 0.06), f * 0.9);
  c += key * pow(max(dot(reflect(-v, n), l), 0.0), 190.0) * 11.0;
  c *= uDim;
  /* the painting's light, and the fire's, run right through it */
  if (uPaneSky.z > 0.0) { vec3 t_ = uPaneAt - vBay; float d_ = dot(t_, t_) + 0.25; t_ /= sqrt(d_);
    c += uPaneSun / d_ * (0.10 + 0.9 * pow(max(dot(in_, t_), 0.0), 3.0) + 0.45 * inner) * vec3(0.72, 0.90, 1.0) * 0.34 + uPaneSky * vec3(0.55, 0.80, 0.95) * 0.07; }
  c += (glowOn(vAt, n) + glowOn2(vAt, n)) * (0.10 + 0.22 * inner + 0.20 * rime) + (glowOn(vAt, -n) + glowOn2(vAt, -n)) * (0.11 + 0.25 * inner);
  float seam_, doze = dozing(seam_);
  c = mix(c, stone_(n, v), doze) + seam_ * vec3(1.0, 0.55, 0.16) * 1.4;
  show(c, mix(mix(0.72 + 0.28 * f, 0.58, melt * 0.6) * smoothstep(0.0, 0.05, 1.0 - melt), 1.0, doze));
}`;

/* Fire that stands on the ground: tongues that split, lean and tear off at the top. Each one is a card that faces us. */
export const FLAME_VERT = /* glsl */ `
attribute vec4 spot, how; /* where, how wide; chance, how tall, whose, along */
attribute vec2 corner;
uniform vec4 uFit, uBurn; /* how high now: the first, the second, the small one; and which way round the water has got */
varying vec4 vIs;
varying vec2 vUv;
void main() {
  float h = how.z < 0.5 ? uBurn.x : how.z < 1.5 ? uBurn.y * smoothstep(0.0, 0.12, uBurn.w - how.w) : uBurn.z;
  vec4 c = viewMatrix * modelMatrix * vec4(spot.xyz * uFit.w + uFit.xyz, 1.0);
  vec4 t = viewMatrix * vec4(0.0, 1.0, 0.0, 0.0);
  float tall = how.y * h;
  c.xyz += vec3(corner.x * spot.w * (0.55 + 0.45 * min(1.0, h)), 0.0, 0.0) * uFit.w + t.xyz * (corner.y * tall - 0.02) * uFit.w;
  vUv = corner; vIs = vec4(how.x, h > 0.02 ? tall : 0.0, spot.w, min(1.0, h * 2.5));
  gl_Position = h > 0.02 ? projectionMatrix * c : vec4(9.0, 9.0, 9.0, 1.0);
}`;
export const FLAME_FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uRaw, uLive, uClock;
varying vec4 vIs;
varying vec2 vUv;
${FILM}
${LUMP}
void main() {
  float y = vUv.y, x = vUv.x * vIs.z, h = y * vIs.y, t = uClock * (1.0 + 0.25 * vIs.x), c_ = vIs.x * 50.0;
  /* the hot air pulls it up and sideways, more the higher it is */
  x += (rough3(vec3(x * 5.0 + c_, h * 4.6 - t * 1.5, t * 0.5)) - 0.5) * 0.34 * smoothstep(0.0, 0.5, y) * vIs.z * 4.0 * 0.6;
  x += (rough3(vec3(x * 14.0 + c_, h * 12.0 - t * 2.9, t * 0.9)) - 0.5) * 0.10 * smoothstep(0.0, 0.3, y);
  float wide = vIs.z * (0.20 + 0.72 * pow(1.0 - y, 0.85)) * smoothstep(-0.12, 0.16, y), in_ = 1.0 - abs(x) / wide;
  float a = rough3(vec3(x * 9.0 + c_, h * 5.5 - t * 2.1, t * 0.6 + c_)), b = rough3(vec3(x * 22.0 - c_, h * 12.0 - t * 3.6, t * 1.1));
  float n = a * 0.66 + b * 0.34, heat = clamp(in_ * 1.15 + (n - 0.52) * (1.5 + 2.2 * y) - 0.72 * y * y, 0.0, 1.0);
  heat *= smoothstep(1.0, 0.86, abs(vUv.x)) * smoothstep(1.0, 0.90, y) * vIs.w;
  float flame = smoothstep(0.05, 0.34, heat), core = smoothstep(0.45, 1.0, heat) * (1.0 - 0.75 * y);
  vec3 c = mix(vec3(0.62, 0.060, 0.004), vec3(1.0, 0.24, 0.018), smoothstep(0.10, 0.50, heat));
  c = mix(c, vec3(1.0, 0.56, 0.10), core) * (0.30 + 0.85 * heat + 0.55 * core);
  c *= flame * 0.44; 
  float solid = flame * mix(0.34, 0.50, uDay);
  c *= uLive; solid *= uLive;
  gl_FragColor = uRaw > 0.5 ? vec4(c, solid) : vec4(clamp(film(c), 0.0, 1.0), solid);
}`;

/* Water on the move: clear in the middle, bright along its edges, drawn out in threads the way it runs, and white where it tears. */
export const STREAM = /* glsl */ `${PRE}
${DOZE}
${WATERY}
uniform vec4 uFit;
uniform float uFoot;
vec3 spark(vec3 r, vec3 to, vec3 is, float tight) { vec3 d = to - vAt; float l = dot(d, d); return is / (l + 0.10) * pow(max(dot(r, d / sqrt(l)), 0.0), tight); }
void main() {
  float age = vTone.x, a_ = vRest.x * 6.2832, y = vRest.y; vec2 ring = vec2(cos(a_), sin(a_));
  float threads = rough3(vec3(ring * 5.0, y * 2.6)) * 0.55 + rough3(vec3(ring * 13.0 + 4.0, y * 4.6)) * 0.45, tear = rough3(vec3(ring * 2.6 + 9.0, y * 6.5));
  if (vTone.w < 0.5 || tear < (age - 0.10) * 0.95) discard;
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  vec3 q = vec3(ring * 4.4, y * 3.4), w = vec3(ring * 11.0, y * 7.0);
  n = normalize(n + 1.35 * (vec3(rough3(q), rough3(q + 9.0), rough3(q + 17.0)) - 0.5) + 1.05 * (vec3(rough3(w), rough3(w + 5.0), rough3(w + 11.0)) - 0.5));
  float f, nv = max(dot(n, v), 0.0);
  vec3 r = reflect(-v, n), c = water_(n, v, 0.5, f) * mix(0.62, 0.42, uDay);
  c += mix(vec3(0.004, 0.022, 0.040), vec3(0.020, 0.150, 0.215), uDay) * (0.35 + 1.3 * pow(1.0 - nv, 1.4));
  c += spark(r, (uLamp - uFit.xyz) / uFit.w, mix(vec3(9.0, 7.0, 5.0), vec3(26.0), uDay), 160.0) + spark(r, vec3(uSunAt.xy, 0.0), mix(vec3(1.6, 2.2, 3.0), vec3(7.0, 6.4, 5.2), uDay), 36.0);
  c += spark(r, uGlowAt, uGlowIs * 1.5, 26.0) + spark(r, uGlowAt2, uGlowIs2 * 1.5, 26.0) + (glowOn(vAt, n) + glowOn2(vAt, n)) * 0.05;
  float white = smoothstep(0.56, 0.76, threads + 0.34 * age) * (0.30 + 0.70 * smoothstep(0.05, 0.60, age));
  c = mix(c, mix(vec3(0.24, 0.34, 0.45), vec3(0.95, 0.98, 1.0), uDay) * (0.7 + 0.6 * threads), white * 0.8);
  c *= mix(0.6, 1.0, uDim);
  float up_ = smoothstep(0.0, 0.10, vAt.y - uFoot - 0.09 * (threads - 0.35)) + smoothstep(0.10, 0.30, vAt.z);
  show(c, min(1.0, up_) * clamp(mix(0.30, 0.46, uDay) + 0.60 * f + 0.45 * pow(1.0 - nv, 2.0) + 0.60 * white, 0.0, 0.97));
}`;

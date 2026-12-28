/* The sea the two ships sail on: one stretch of water, from far inside the painting out over the ledge and down its edge. Its waves are the same
   numbers for the ships that ride on them. The fog, the light and the beam that fall on the water fall on everything that stands in it. */
import { THREE } from "./kit";
import { PRE } from "./paint";
import { DOZE } from "./can-paint";

export const SEA = 1.145;
/* which way each wave runs, how long it is, how high, how fast */
const WAVES = [
  [0.3, 0.95, 2.3, 0.019, 1.05],
  [-0.62, 0.78, 1.25, 0.0125, 1.0],
  [0.85, 0.52, 0.83, 0.0085, 1.0],
  [-0.2, 0.98, 0.52, 0.0052, 1.1],
  [0.97, -0.25, 0.37, 0.0032, 1.0],
].map(([x, z, long, high, quick]) => {
  const k = (Math.PI * 2) / long,
    l = Math.hypot(x, z);
  return [(x / l) * k, (z / l) * k, Math.sqrt(1.15 * k) * quick, high];
});
/** How high the water stands at a place. */
export const swell = (x, z, t, rough) => {
  let h = 0;
  for (const [a, b, w, high] of WAVES) h += high * (Math.exp(Math.sin(a * x + b * z - w * t) - 1) * 1.6 - 0.74);
  return h * rough;
};
const f = (x) => x.toFixed(5);

/* the weather, for every shader here */
export const AIR = /* glsl */ `
uniform float uClock, uHeave, uThick, uFlat, uStorm;
uniform vec4 uRing; /* one wave, running out from the rock she struck: from where, how far by now, how high */
uniform vec3 uOrb, uSunIs, uBeamAt, uBeamTo, uBeamIs;
uniform vec4 uReef[3];
float swell(vec2 p) {
  float h = 0.0;
${WAVES.map(([a, b, w, h]) => `  h += ${f(h)} * (exp(sin(${f(a)} * p.x + ${f(b)} * p.y - ${f(w)} * uClock) - 1.0) * 1.6 - 0.74);`).join("\n")}
  h *= uHeave; if (uRing.w > 0.0002) { float d = length(p - uRing.xy) - uRing.z; h += uRing.w * exp(-d * d * 130.0) - uRing.w * 0.5 * exp(-(d + 0.11) * (d + 0.11) * 160.0); }
  return h;
}`;
export const LOOKS = /* glsl */ `
/* fog, seen from inside: which way one looks decides how bright it is */
vec3 air(vec3 d) {
  vec3 s = normalize(uOrb - uEyeAt); float to_ = max(dot(d, s), 0.0), high = clamp(d.y * 3.2, 0.0, 1.0);
  vec3 q = vec3(atan(d.x, -d.z) * 3.4 - uClock * 0.020, d.y * 9.0, uClock * 0.022);
  q.xy += 0.7 * (vec2(rough3(q * 1.2), rough3(q * 1.2 + 9.0)) - 0.5);
  float bank = rough3(q * 1.3) * 0.62 + rough3(q * 3.3 + 3.0) * 0.26 + rough3(q * 8.0 + 5.0) * 0.12;
  vec3 day = mix(vec3(0.40, 0.44, 0.465), vec3(0.150, 0.205, 0.260), high) * (0.45 + 1.05 * bank) + vec3(1.0, 0.84, 0.60) * (pow(to_, 15.0) * 0.34 + pow(to_, 420.0) * 1.5) * (0.55 + 0.8 * bank);
  /* a storm stands over the first ship; behind the second the sun breaks through */
  vec3 storm = mix(vec3(0.150, 0.190, 0.228), vec3(0.022, 0.040, 0.068), high) * (0.16 + 1.55 * smoothstep(0.18, 0.80, bank)) + vec3(0.62, 0.72, 0.80) * (pow(to_, 12.0) * 0.13 + pow(to_, 300.0) * 0.50) * (0.2 + 1.2 * bank);
  day = mix(vec3(0.300, 0.315, 0.320), vec3(0.075, 0.135, 0.215), high) * (0.30 + 1.25 * smoothstep(0.15, 0.80, bank)) + vec3(0.50, 0.265, 0.085) * exp(-abs(d.y) * 6.0) * (0.12 + 0.88 * pow(to_, 5.0)) * (0.35 + 0.9 * bank)
    + vec3(1.0, 0.62, 0.27) * (pow(to_, 14.0) * 0.30 + pow(to_, 90.0) * 0.45 + pow(to_, 900.0) * 1.6) * (0.35 + 1.1 * bank);
  day = mix(mix(storm * 1.5, day, smoothstep(0.925, 0.990, to_)), storm, uStorm); /* it draws off to the left */
  vec3 dark = mix(vec3(0.040, 0.060, 0.086), vec3(0.010, 0.018, 0.036), high) * (0.55 + 0.9 * bank) + vec3(0.30, 0.38, 0.50) * (pow(to_, 22.0) * 0.26 + pow(to_, 260.0) * 0.55 + pow(to_, 3600.0) * 1.1) * (0.30 + 1.25 * bank);
  return mix(dark, day, uDay);
}
/* what the lighthouse throws on a place */
vec3 beamOn(vec3 p) {
  vec3 d = p - uBeamAt; float l = length(d.xz), a = dot(d.xz, uBeamTo.xz) / max(l, 1e-3), off = 1.0 - a;
  return uBeamIs * exp(-off * 95.0) * (0.35 + 0.65 * smoothstep(0.0, 0.35, l)) / (0.55 + 0.16 * l * l);
}
vec3 fogged(vec3 c, vec3 d, float far_, vec3 p) {
  float k = 1.0 - exp(-max(far_, 0.0) * uThick);
  return mix(c, air(normalize(vec3(d.x, max(d.y, 0.0) * 0.5 + 0.02, d.z))) + beamOn(p) * 0.10, k);
}`;
const SURFACE = /* glsl */ `
uniform vec4 uHull[2], uWay[2], uTrail_[26];
uniform vec4 uBoil; /* where she goes down: how far round, how strong */
uniform vec2 uLee; /* how calm it lies in the harbor, how strong the wake */
uniform sampler2D uShore;
float strands(vec2 p, float t) { /* foam: threads and cells that are drawn along */
  p += 0.055 * (vec2(rough3(vec3(p * 9.0, t * 0.5)), rough3(vec3(p * 9.0 + 7.0, t * 0.5))) - 0.5);
  float a = 1.0 - abs(rough3(vec3(p * 17.0, t * 0.35)) * 2.0 - 1.0), b = 1.0 - abs(rough3(vec3(p * 41.0 + 3.0, t * 0.6)) * 2.0 - 1.0);
  return a * a * 0.62 + b * b * 0.38;
}
/* how far a place is from a ship's side at the water: under nought it is inside her */
float beside(vec2 p, vec4 h, vec4 w, out vec2 q) {
  p -= h.xy; q = vec2(dot(p, h.zw), dot(p, vec2(-h.w, h.z))) / w.x;
  float s = clamp(q.x / 0.64, -1.0, 1.0), half_ = 0.165 * (s > 0.0 ? sqrt(max(0.0, 1.0 - s * s * s)) : 1.0 - 0.45 * s * s);
  return max(abs(q.y) - half_, abs(q.x) - 0.62) * w.x;
}
vec4 water(vec3 P, float far_) {
  vec3 V = uEyeAt - P; float D = length(V); V /= D;
  vec2 p = P.xz; float t = uClock, e = 0.012 + 0.006 * far_;
  float grain_ = D * 0.0011 / max(V.y, 0.03), foam = 0.0, wash = 0.0;
  /* the rocks break it */
  for (int i = 0; i < 3; i++) {
    float d = length((p - uReef[i].xy) * vec2(1.0, 1.08)) - uReef[i].z; if (d > 1.1) continue; float n = rough3(vec3(p * 8.0, t * 0.35)) - 0.5, pulse_ = 0.5 + 0.5 * sin(t * 1.5 + float(i) * 2.0 + n * 3.0);
    foam += uReef[i].w * (exp(-max(d + n * 0.07, 0.0) * mix(11.0, 20.0, pulse_)) * 1.10 + 0.30 * exp(-max(d, 0.0) * 5.5) * smoothstep(0.35, 1.0, sin(d * 34.0 - t * 2.6 + n * 5.0)));
  }
  if (P.z > 0.03) { vec2 u = (p - vec2(-1.60, 0.10)) / vec2(3.08, 1.28); float d = texture2D(uShore, u).r; if (d < 0.30) { float n = rough3(vec3(p * 9.0, t * 0.4)) - 0.5; foam += 0.8 * exp(-max(d + n * 0.05, 0.0) * 24.0) * smoothstep(-0.02, 0.02, P.z); } }
  /* the ships: a white lip along the side, and what they leave behind */
  for (int i = 0; i < 2; i++) if (uWay[i].w > 0.0) {
    vec2 q; float d = beside(p, uHull[i], uWay[i], q); if (d > 1.2) continue; float go = uWay[i].y, n = rough3(vec3(q * 11.0 + vec2(t * 2.2 * go, 0.0), t * 0.7)) - 0.5;
    float bow = smoothstep(-0.10, 0.62, q.x), side = exp(-max(d + n * 0.035, 0.0) * mix(44.0, 20.0, bow * go));
    foam += uWay[i].w * (side * (0.38 + 0.75 * go * bow + 0.3 * go) + 0.75 * go * exp(-pow((abs(q.y) - 0.10 - 0.34 * (0.60 - q.x)) / (0.026 + 0.05 * (0.6 - q.x)), 2.0)) * smoothstep(0.66, 0.50, q.x) * smoothstep(-0.65, 0.40, q.x));
    wash += uWay[i].w * exp(-max(d, 0.0) * 9.0);
  }
  if (uRing.w > 0.0002) { float d = length(p - uRing.xy) - uRing.z; foam += uRing.w * 26.0 * exp(-d * d * 260.0) * (0.45 + 0.8 * rough3(vec3(p * 10.0, t * 0.5))); }
  if (uBoil.w > 0.0) { vec2 o_ = p - uBoil.xy; float d = length(o_ * vec2(0.75, 1.15)), a = atan(o_.y, o_.x), n = rough3(vec3(p * 7.0 - normalize(o_ + 1e-4) * t * 0.35, t * 0.8)) - 0.5;
    foam += uBoil.w * (1.05 * smoothstep(uBoil.z, uBoil.z * 0.35, d + n * 0.22) + 0.55 * exp(-pow((d - uBoil.z * 1.25 + n * 0.10) / 0.05, 2.0)) * (0.5 + 0.5 * sin(a * 7.0 + t))); }
  if (uTrail_[0].w + uTrail_[12].w + uTrail_[24].w > 0.0) for (int i = 0; i < 25; i++) {
    vec4 a = uTrail_[i], b = uTrail_[i + 1]; if (a.w * b.w <= 0.0) continue;
    vec2 ab = b.xy - a.xy; float k = clamp(dot(p - a.xy, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0), d = length(p - a.xy - ab * k), w = mix(a.z, b.z, k), s = mix(a.w, b.w, k);
    foam = max(foam, s * uLee.y * (0.85 * exp(-d * d / (w * w * 0.30)) + 0.50 * exp(-pow((d - w * 1.25) / (w * 0.30 + 0.012), 2.0))));
  }
  float h0 = swell(p); vec2 g = vec2(swell(p + vec2(e, 0.0)) - h0, swell(p + vec2(0.0, e)) - h0) / e;
  /* the small waves on the large, as long as one can make them out */
  for (int i = 0; i < 3; i++) {
    float k = i == 0 ? 6.5 : i == 1 ? 15.0 : 37.0, keep = 1.0 / (1.0 + pow(grain_ * k * 0.9, 2.0)), am = (i == 0 ? 0.0105 : i == 1 ? 0.0056 : 0.0024) * mix(0.35, 1.0, min(uHeave, 1.0)), s_ = 0.10 / k * 2.0;
    vec3 q = vec3(p * vec2(k, k * 1.25) + vec2(0.35, -0.75) * t * (1.1 + 0.25 * float(i)), t * (0.35 + 0.25 * float(i)));
    float a = rough3(q); g += keep * am * vec2(rough3(q + vec3(s_ * k, 0.0, 0.0)) - a, rough3(q + vec3(0.0, s_ * k * 1.25, 0.0)) - a) / s_ * 2.0;
  }
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y)); float nv = max(dot(N, V), 0.0);
  float F = 0.03 + 0.80 * pow(1.0 - nv, 4.5);
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02; R = normalize(R);
  /* gray-green, and clearer where a crest is thin enough for the light */
  float crest = clamp(h0 / max(0.03 * uHeave, 1e-3) * 0.5 + 0.35, 0.0, 1.0);
  vec3 body_ = mix(vec3(0.0035, 0.0090, 0.0140), mix(vec3(0.050, 0.088, 0.092), vec3(0.020, 0.044, 0.056), uStorm), uDay) * (0.75 + 0.5 * crest) + mix(vec3(0.004, 0.012, 0.015), vec3(0.030, 0.085, 0.078), uDay) * crest * crest;
  vec3 c = mix(body_, air(R) * mix(0.95, 0.86, uDay), F);
  for (int i = 0; i < 2; i++) if (uWay[i].w > 0.0) { vec2 q; vec2 r_ = normalize(R.xz + 1e-4); float d = min(beside(p + r_ * 0.10, uHull[i], uWay[i], q), beside(p + r_ * 0.28, uHull[i], uWay[i], q) + 0.03);
    c = mix(c, c * 0.30 + mix(vec3(0.004, 0.003, 0.002), vec3(0.055, 0.032, 0.018), uDay), smoothstep(0.05, -0.05, d + 0.05 * (N.x + N.z)) * 0.72 * uWay[i].w * F * 1.6); }
  vec3 S = normalize(uOrb - uEyeAt); c += uSunIs * (pow(max(dot(R, S), 0.0), 220.0) * 2.6 + pow(max(dot(R, S), 0.0), 24.0) * 0.10);
  vec3 b_ = beamOn(P), bl = normalize(uBeamAt - P);
  c += b_ * (0.035 + 1.6 * pow(max(dot(R, bl), 0.0), 18.0));
  c += (glowOn(P, N) + glowOn2(P, N)) * 0.03;
  /* foam lies on it, and crests that tip over make their own */
  foam += 0.40 * smoothstep(0.60, 1.0, crest) * smoothstep(0.55, 1.0, uHeave) * smoothstep(0.45, 0.70, rough3(vec3(p * vec2(1.6, 2.4), t * 0.12)));
  float web = 0.5; if (foam > 0.03) web = strands(p, t); web = mix(web, 0.60, clamp(grain_ * 16.0, 0.0, 0.85));
  float white = smoothstep(1.02 - foam, 1.30 - foam * 0.75, web + 0.18) * clamp(foam * 1.6, 0.0, 1.0);
  vec3 l = uLamp - P; vec3 lit_ = mix(vec3(0.060, 0.082, 0.112), mix(vec3(0.80, 0.77, 0.70), vec3(0.47, 0.53, 0.58), uStorm), uDay) + uSunIs * 0.10 + b_ * 0.55 + (glowOn(P, N) + glowOn2(P, N)) * 0.30 + mix(vec3(0.9, 0.66, 0.4) * uKey, vec3(1.5, 1.4, 1.2), uDay) / dot(l, l) * smoothstep(0.0, 0.5, P.z);
  c = mix(c, lit_ * (0.80 + 0.35 * web), white * 0.92);
  return vec4(c, white);
}`;

/* the water that lies in the hall */
export const SEA_VERT = /* glsl */ `
varying vec3 vAt, vRest, vN, vWorld, vBay;
varying vec4 vTone;
${AIR}
void main() {
  vec3 p = position; float in_ = normal.x; /* it calms down where it goes over the edge */
  p.y += swell(p.xz) * smoothstep(0.0, 0.13, in_);
  vAt = vRest = vBay = p; vN = vec3(0.0, 1.0, 0.0); vTone = vec4(1.0, 1.0, in_, 0.0);
  vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const SEA_FRAG = /* glsl */ `${PRE}
${DOZE}
${AIR}
${LOOKS}
${SURFACE}
void main() {
  vec3 v = normalize(uEyeAt - vAt);
  vec3 c = water(vAt, 0.0).rgb;
  float seam_, doze = dozing(seam_), e = 0.02;
  vec2 g = vec2(swell(vAt.xz + vec2(e, 0.0)) - swell(vAt.xz), swell(vAt.xz + vec2(0.0, e)) - swell(vAt.xz)) / e;
  c = mix(c, stone_(normalize(vec3(-g.x * 2.0, 1.0, -g.y * 2.0)), v), doze) + seam_ * vec3(1.0, 0.55, 0.16) * mix(1.7, 1.25, uDay);
  show(c, 1.0);
}`;

/* the painting: the same water, going on into the fog */
export const DEEP = /* glsl */ `${PRE}
${AIR}
${LOOKS}
${SURFACE}
uniform float uShafts;
void main() {
  vec3 d = normalize(vAt - uEyeAt), c = air(d);
  /* a coast, two headlands, hardly there */
  for (int k = 0; k < 2; k++) {
    float a = d.x / -d.z, s = k == 0 ? 1.0 : -1.0, x = a * s + (k == 0 ? 0.02 : 0.06), h = (0.045 + 0.050 * rough3(vec3(a * 7.0, float(k) * 5.0, 1.0)) + 0.012 * rough3(vec3(a * 40.0, 2.0, 1.0))) * smoothstep(0.02, 0.16, -x) - 0.006;
    float y = d.y / -d.z, on_ = smoothstep(0.004, -0.004, y - h) * step(0.0, y);
    c = mix(c, c * mix(vec3(0.55, 0.62, 0.72), vec3(0.74, 0.80, 0.86), uDay), on_ * (k == 0 ? 0.55 : 0.38) * smoothstep(-0.02, 0.06, y + 0.02));
  }
  float down = (uEyeAt.y - ${SEA.toFixed(3)}) / max(-d.y, 1e-4), far_ = -(uEyeAt.z + d.z * down);
  if (d.y < -0.0035 && far_ < 60.0) {
    vec3 P = uEyeAt + d * down;
    c = mix(c, fogged(water(P, max(far_, 0.0)).rgb, d, far_, P), smoothstep(0.0035, 0.012, -d.y));
  }
  /* the beam goes through the fog, and by day the sun does */
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30, seam_ = front - up_;
  vec2 in_ = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.60, 1.0, smoothstep(0.0, 0.05, min(in_.x, max(in_.y, step(vTone.y, 0.5)))));
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(seam_, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  float a = smoothstep(front + 0.03, front - 0.03, up_);
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0) * a, a);
}`;

/* what falls over the edge: threads that part, turn white and run on down the rock */
export const SPILL_VERT = /* glsl */ `
attribute vec4 tone; attribute vec3 carry;
varying vec3 vAt, vRest, vN, vWorld, vBay;
varying vec4 vTone;
void main() {
  vAt = vBay = position; vRest = carry; vN = normal; vTone = tone / 255.0;
  vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const SPILL_FRAG = /* glsl */ `${PRE}
${DOZE}
${AIR}
${LOOKS}
void main() {
  float x = vRest.x, age = vRest.y, flow = vTone.x, t = uClock * 0.55;
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN); if (dot(n, v) < 0.0) n = -n;
  /* drawn out the way it falls: the pattern runs with the water */
  float s = age - t, wob = 0.03 * (rough3(vec3(x * 9.0, s * 2.0, 3.0)) - 0.5);
  float broad = rough3(vec3((x + wob) * 13.0, s * 1.8, uClock * 0.05)), fine = rough3(vec3((x + wob) * 60.0, s * 3.4, 4.0)), hair = rough3(vec3(x * 150.0, s * 5.0, 9.0));
  float surge = 0.80 + 0.30 * rough3(vec3(x * 2.4, t * 1.2, 7.0)), sheet = broad * 0.55 + fine * 0.30 + hair * 0.15;
  float a = flow * surge * smoothstep(0.02, 0.10, age), hold = smoothstep(0.62 - 0.55 * a + 0.16 * smoothstep(0.15, 0.7, age), 0.80 - 0.42 * a + 0.16 * smoothstep(0.15, 0.7, age), sheet + 0.22);
  float ends = smoothstep(1.72, 1.10, age);
  n = normalize(n + 0.75 * vec3(broad - 0.5, 0.0, 0.0) + 0.65 * vec3(fine - 0.5, 0.3 * (hair - 0.5), 0.0));
  float nv = max(dot(n, v), 0.0), f_ = 0.03 + 0.97 * pow(1.0 - nv, 4.0), white = clamp(smoothstep(0.34, 0.66, sheet + 0.26 * smoothstep(0.10, 0.5, age) - 0.06), 0.0, 1.0);
  vec3 l = uLamp - vBay; float d2 = dot(l, l); l = normalize(l); float open_ = unshaded(vBay, n);
  vec3 key = mix(vec3(46.0, 34.0, 21.0) * uKey, vec3(38.0, 34.0, 28.0), uDay) / d2 * mix(0.45, 1.0, open_);
  vec3 clear_ = see(reflect(-v, n), 0.12) * f_ * 1.2 + mix(vec3(0.004, 0.012, 0.018), vec3(0.055, 0.105, 0.108), uDay);
  vec3 milk = (key / 3.1416 * (0.35 + 0.65 * max(dot(n, l), 0.0)) + see(n, 0.9) * 0.7) * vec3(0.80, 0.88, 0.92) * mix(vec3(0.34, 0.47, 0.66), vec3(0.86), uDay) + (glowOn(vAt, n) + glowOn2(vAt, n)) * 0.16 + beamOn(vAt) * 0.10;
  vec3 c = mix(clear_, milk, 0.16 + 0.84 * white); c *= uDim; c += key * pow(max(dot(reflect(-v, n), l), 0.0), 120.0) * 1.5;
  float seam_, doze = dozing(seam_);
  if (doze > 0.99 && uWake < 0.5) discard;
  show(c + seam_ * vec3(1.0, 0.55, 0.16), a * hold * ends * mix(0.52, 0.94, white) * (1.0 - doze));
}`;

/* everything that is built: hulls, spars, the tower. One paint for all of it; the fourth tone says what a thing is made of */
export const THING_VERT = /* glsl */ `
attribute vec4 tone;
varying vec3 vAt, vRest, vN, vWorld, vBay, vTrue;
varying vec4 vTone;
varying float vDeep;
uniform mat4 uMove;
uniform mat3 uBreak; /* the foremast, once it is broken */
uniform float uSwing; uniform vec3 uFlap; /* a gull's shoulder, wrist, and how far its wings are folded */
uniform vec4 uBend; /* how far the masts lean ahead and aside, from which height on */
#ifdef SKIN
attribute vec4 bones, weights;
uniform vec4 uBones[BONES];
#endif
#ifdef PLANKS
uniform mat4 uEach[6];
#endif
uniform vec3 uEyeAt;
void main() {
  vec3 p = position, n = normal; vRest = position; vTone = tone / 255.0;
#ifdef SKIN
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0);
  for (int i = 0; i < 4; i++) { int k = int(bones[i] + 0.5) * 3; float w = weights[i] / 255.0; a += uBones[k] * w; b += uBones[k + 1] * w; c += uBones[k + 2] * w; }
  float all_ = dot(weights, vec4(1.0)) / 255.0; a /= all_; b /= all_; c /= all_;
  p = vec3(dot(a, vec4(p, 1.0)), dot(b, vec4(p, 1.0)), dot(c, vec4(p, 1.0))); n = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
#endif
#ifdef BENDS
  float up_ = max(0.0, p.y - uBend.z); p.xz += uBend.xy * up_ * up_; p.y -= 0.5 * dot(uBend.xy, uBend.xy) * up_ * up_ * up_;
#endif
#ifdef BENDS
  if (p.y > 0.24 && p.x < 0.62 && (position.y < 0.53 ? position.x > 0.10 : position.x * 0.766 + position.z * 0.643 > 0.12) && uBreak[1][1] < 0.9999) { /* mast, yards and sails go; a shroud keeps its foot */
    vec3 o_ = vec3(0.324, 0.24, 0.0), T_ = vec3(0.315, 0.594, 0.0); bool rope_ = position.y < 0.53 && length(position.xz - vec2(0.320, 0.0)) > 0.030;
    if (rope_) p += (uBreak * (T_ - o_) + o_ - T_) * clamp((position.y - 0.10) / 0.494, 0.0, 1.0); else { p = uBreak * (p - o_) + o_; n = uBreak * n; }
  }
#endif
#ifdef HOLE
  if (p.x < -0.665 && p.y > 0.300) { float c_ = cos(uSwing), s_ = sin(uSwing); vec2 q_ = p.xy - vec2(-0.690, 0.303); p.xy = vec2(-0.690, 0.303) + vec2(c_ * q_.x + s_ * q_.y, c_ * q_.y - s_ * q_.x); }
#endif
#ifdef WINGS
  { float a_ = abs(p.x), s_ = sign(p.x), k_ = mix(1.0, 0.24, uFlap.z), in_ = max(0.0, min(a_, 0.34) - 0.05), out_ = max(0.0, a_ - 0.34); float A = uFlap.x, B = uFlap.x + uFlap.y;
    vec2 at_ = vec2(min(a_, 0.05), 0.0) + k_ * (in_ * vec2(cos(A), sin(A)) + out_ * vec2(cos(B), sin(B))); p.z -= uFlap.z * 0.30 * a_; if (a_ > 0.05) { p.x = s_ * at_.x; p.y += at_.y; float r_ = a_ > 0.34 ? B : A; n = vec3(n.x * cos(r_) - s_ * n.y * sin(r_), n.y * cos(r_) + s_ * n.x * sin(r_), n.z); } }
#endif
#ifdef PLANKS
  int i_ = int(floor(p.x + 0.5)); p.x -= float(i_); mat4 m_ = uEach[i_]; vec4 at = m_ * vec4(p, 1.0); vN = mat3(m_) * n;
#else
  vec4 at = uMove * vec4(p, 1.0); vN = mat3(uMove) * n;
#endif
  vTrue = at.xyz; vDeep = -at.z;
  /* behind the wall it is in the painting: seen through the frame, from where one stands */
  if (at.z < 0.0) at.xy = uEyeAt.xy + (at.xy - uEyeAt.xy) * uEyeAt.z / (uEyeAt.z - at.z);
  if (at.z < 0.15) at.z = 0.03 + 0.12 / (1.0 + (0.15 - at.z) / 0.12);
  vAt = vDeep > 0.0 ? at.xyz : vTrue; vBay = at.xyz;
  vec4 w_ = modelMatrix * vec4(at.xyz, 1.0); vWorld = w_.xyz;
  gl_Position = projectionMatrix * viewMatrix * w_;
}`;
const THINGS = /* glsl */ `
varying vec3 vTrue; varying float vDeep;
uniform vec3 uTint, uTint2; uniform float uPanes, uSoaked, uHole;
void clipped() {
  if (vDeep > 0.0 && (abs(vBay.x + 0.006) > 1.035 || abs(vBay.y - 2.057) > 0.9375 || vBay.y > mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake))) discard;
}
vec3 stuff(int k, float shade, float ao, float dent, inout float r, inout float metal, inout float own) {
  vec3 q = vRest; float g = rough3(q * vec3(16.0, 230.0, 230.0)), b = rough3(q * 21.0), worn = 0.80 + 0.40 * shade; r = 0.66;
  vec3 c = vec3(0.30, 0.165, 0.075) * worn * (0.68 + 0.62 * g);
  if (k == 1) c = vec3(0.075, 0.050, 0.036) * worn * (0.65 + 0.7 * g);
  else if (k == 2) c = uTint2 * (0.80 + 0.35 * g);
  else if (k == 3) { c = vec3(0.86, 0.54, 0.17) * mix(0.55, 1.0, dent); metal = 0.92; r = 0.36; }
  else if (k == 4) c = vec3(0.43, 0.315, 0.195) * (0.70 + 0.55 * g);
  else if (k == 5) c = vec3(0.020, 0.018, 0.017);
  else if (k == 6) { c = vec3(0.10, 0.075, 0.045); r = 0.16; own = uPanes; }
  else if (k == 7) { c = vec3(0.21, 0.150, 0.088); r = 0.85; }
  else if (k == 8) c = vec3(0.42, 0.255, 0.125) * worn * (0.75 + 0.45 * rough3(q * vec3(190.0, 16.0, 190.0)));
  else if (k == 9) { c = vec3(0.050, 0.047, 0.045); metal = 0.7; r = 0.48; }
  else if (k == 10) { c = vec3(0.56, 0.335, 0.215); r = 0.55; }
  else if (k == 11) { c = uTint * (0.85 + 0.3 * b); r = 0.88; }
  else if (k == 12) { c = vec3(0.70, 0.655, 0.57) * worn * (0.72 + 0.5 * b); r = 0.88; }
  else if (k == 13) { c = vec3(0.105, 0.080, 0.062); r = 0.85; }
  else if (k == 14) { c = vec3(0.050, 0.030, 0.020); r = 0.5; }
  else if (k == 15) { c = vec3(0.095, 0.030, 0.026) * (0.8 + 0.4 * b); r = 0.6; }
  return c * mix(0.32, 1.0, smoothstep(0.10, 0.90, dent * 0.6 + ao * 0.5));
}
/* how the fog, the sun, the beam and the hall's lamp fall on it */
vec3 shone(vec3 c0, vec3 m, vec3 n, vec3 v, float r, float metal, float ao, float thin) {
  vec3 plain_ = c0 * (1.0 - metal), f0 = mix(vec3(0.045), c0, metal), l = uLamp - vBay; float d2 = dot(l, l); l = normalize(l);
  float shut = vDeep > 0.0 ? 1.0 : unshaded(vBay, n), in_ = smoothstep(0.0, 1.2, vDeep);
  vec3 c = lit(m, v, l, mix(vec3(46.0, 34.0, 21.0) * uKey, vec3(38.0, 34.0, 28.0), uDay) / d2 * shut * mix(ao, 1.0, 0.25), plain_, f0, r, 0.05 + 0.3 * thin);
  vec3 e = vec3(-3.2, 3.4, 1.0) - vAt; c += lit(m, v, normalize(e), mix(vec3(5.5, 8.0, 13.0), vec3(12.0, 13.0, 14.5), uDay) / dot(e, e) * 1.25 * ao, plain_, f0, r, thin * 0.4);
  c += plain_ * see(normalize(m + vec3(0.0, 0.25, 0.3)), 0.92) * ao * 0.9 + mix(f0 * see(reflect(-v, m), r) * ao, vec3(0.0), in_);
  c *= uDim;
  /* out there only the fog lights it, brighter toward the sun */
  vec3 s = normalize(uOrb - uEyeAt), up_ = mix(vec3(0.034, 0.050, 0.074), mix(vec3(0.56, 0.52, 0.46), vec3(0.27, 0.32, 0.37), uStorm), uDay) * (0.55 + 0.45 * m.y);
  float back_ = max(0.0, dot(m, normalize(s + vec3(0.0, 0.25, 0.0)))), rim_ = pow(1.0 - max(dot(m, v), 0.0), 3.0);
  c = mix(c, plain_ * up_ * mix(0.4, 1.0, ao), in_) + uSunIs * (plain_ * back_ * 0.36 + rim_ * back_ * 0.13) * mix(0.5, 1.0, ao);
  c += uSunIs * thin * c0 * (max(0.0, -dot(m, s)) * 0.55 + 0.10);
  if (uPaneSky.z > 0.0) c += paneOn(vBay, m, v, plain_, f0, r, ao) * (1.0 - in_);
  vec3 b = beamOn(vTrue), bl = normalize(uBeamAt - vTrue);
  c += b * (c0 / 3.1416 * (max(dot(m, bl), 0.0) * 2.6 + 0.22 + thin * max(0.0, -dot(m, bl)) * 1.6) + 0.10 * pow(max(dot(reflect(-v, m), bl), 0.0), 12.0)) * mix(0.4, 1.0, ao);
  c += (glowOn(vAt, m) + glowOn2(vAt, m)) * (plain_ / 3.1416 + f0 * 0.10) * mix(0.5, 1.0, ao);
  return c;
}
void finish(vec3 c, vec3 m, vec3 v) {
  float seam_, doze = vDeep > 0.0 ? 0.0 : dozing(seam_); if (vDeep > 0.0) seam_ = 0.0;
  c = mix(c, stone_(m, v), doze) + seam_ * vec3(1.0, 0.55, 0.16) * mix(1.7, 1.25, uDay);
  if (vDeep > 0.0) c = fogged(c, normalize(vAt - uEyeAt), vDeep, vTrue);
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
const HEADS = `${PRE}\n${DOZE}\n${AIR}\n${LOOKS}\n${THINGS}`;
export const THING_FRAG = /* glsl */ `${HEADS}
void main() {
  clipped();
  float line_ = ${SEA.toFixed(3)} + swell(vTrue.xz) - vTrue.y;
#ifndef DRY
  if (line_ > 0.004 && uWake > 0.4) discard;
#endif
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN); if (dot(n, v) < -0.1) n = -n;
  float r = 0.6, metal = 0.0, own = 0.0, ao = vTone.x, dent = vTone.y;
  int k = int(vTone.w * 15.0 + 0.5);
#ifdef ROCKS
  vec3 t = paper(vRest, n); float band = rough3(vec3(vRest.x * 4.0, vRest.y * 18.0 + vRest.x * 4.0, vRest.z * 4.0));
  vec3 base = mix(vec3(0.135, 0.130, 0.128), vec3(0.265, 0.245, 0.225), band) * (0.45 + dot(t, vec3(0.5))) * mix(0.36, 1.0, smoothstep(0.1, 0.85, dent * 0.6 + ao * 0.5));
  /* wet as high as the waves reach, with weed on it */
  float wet_ = smoothstep(-0.115, -0.035, line_ - 0.05 * (rough3(vRest * 14.0) - 0.5)) * mix(1.0, 0.45 + 0.55 * smoothstep(0.35, 0.65, rough3(vRest * vec3(7.0, 2.0, 7.0))), smoothstep(0.05, 0.20, line_));
  base = mix(base * mix(1.0, 0.40, wet_), vec3(0.030, 0.042, 0.016), wet_ * smoothstep(0.50, 0.66, rough3(vRest * 23.0)) * 0.7); r = mix(0.86, 0.26, wet_);
#ifdef DRY
  r = max(r, mix(0.30, 0.62, smoothstep(0.02, 0.12, line_)));
#endif
  vec3 m = bumped(n, vRest);
#else
  vec3 base = stuff(k, vTone.z, ao, dent, r, metal, own), m = normalize(n + 0.10 * (vec3(rough3(vRest * vec3(24.0, 170.0, 170.0)), rough3(vRest * vec3(24.0, 170.0, 170.0) + 9.0), rough3(vRest * vec3(24.0, 170.0, 170.0) + 5.0)) - 0.5));
#ifdef HOLE
  /* where the rock went through her */
  { vec3 o_ = (vRest - vec3(0.520, 0.045, 0.110)) / vec3(0.125, 0.060, 0.10); float d_ = length(o_) + 0.42 * (rough3(vRest * vec3(18.0, 90.0, 18.0)) - 0.5);
    float in_ = uHole * smoothstep(1.02, 0.94, d_), rim_ = uHole * smoothstep(1.22, 1.02, d_) * (1.0 - in_); base = mix(mix(base, vec3(0.62, 0.42, 0.24), rim_ * 0.85), vec3(0.006, 0.005, 0.004), in_); }
#endif
#ifdef FLOATS
  float wet_ = smoothstep(-0.050, -0.012, line_ - 0.02 * (rough3(vRest * 18.0) - 0.5)) + uSoaked; wet_ = min(wet_, 1.0);
  base *= mix(1.0, 0.45, wet_ * (1.0 - metal)); r = mix(r, 0.25, wet_);
#endif
#endif
  vec3 c = shone(base, m, n, v, r, metal, ao, 0.0);
  c += own * vec3(1.0, 0.60, 0.20);
#if defined(FLOATS) || defined(ROCKS)
  /* the water's edge is white on it */
#ifdef DRY
  float HALL_ = smoothstep(1.02, 0.94, vTrue.z);
#else
  float HALL_ = 1.0;
#endif
  float lap_ = smoothstep(-0.016 - 0.020 * rough3(vec3(vTrue.xz * 24.0, uClock * 0.9)), 0.0, line_);
  c = mix(c, (mix(vec3(0.060, 0.082, 0.112), vec3(0.74, 0.77, 0.77), uDay) + beamOn(vTrue) * 0.5) * (0.6 + 0.6 * rough3(vec3(vTrue * 60.0))), lap_ * 0.85 * smoothstep(0.045, 0.010, line_) * HALL_);
#endif
  finish(c, n, v);
}`;
export const SAIL_FRAG = /* glsl */ `${HEADS}
uniform vec3 uCanvas;
void main() {
  clipped();
  if (vTrue.y < ${SEA.toFixed(3)} + swell(vTrue.xz) && uWake > 0.4) discard;
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN); if (dot(n, v) < 0.0) n = -n;
  float u = vTone.x, w = vTone.y, wide = fwidth(u * 7.0);
  /* sewn from cloths: seams down it, a hem all round, reef bands across, stains */
  float seams = 1.0 - smoothstep(0.02 + wide, 0.05 + wide * 1.6, abs(fract(u * 7.0) - 0.5) * 2.0 * 0.5), hem = smoothstep(0.030, 0.018, min(min(u, 1.0 - u), min(w, 1.0 - w)));
  float reef = exp(-(w - 0.30) * (w - 0.30) / 0.0001), dirt = rough3(vec3(u * 4.0, w * 3.0, vTone.z * 40.0)), weave = rough3(vec3(u * 210.0, w * 190.0, 1.0));
  vec3 base = uCanvas * (0.74 + 0.36 * dirt) * (0.90 + 0.20 * weave) * (1.0 - 0.26 * seams - 0.20 * hem - 0.22 * reef);
  base *= mix(1.0, 0.45, uSoaked);
  vec3 c = shone(base, n, n, v, 0.85, 0.0, 1.0, 1.0 - 0.45 * max(hem, seams));
  finish(c, n, v);
}`;
const PREMUL = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const paint = (uniforms, vertexShader, fragmentShader, defines = {}, more = {}) =>
  new THREE.ShaderMaterial({ defines, uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
export const clear = (uniforms, vertexShader, fragmentShader, defines = {}) =>
  paint(uniforms, vertexShader, fragmentShader, defines, { ...PREMUL, depthWrite: false });
export const THING_CAST = /* glsl */ `
precision highp float;
uniform vec3 uLamp; varying vec3 vBay, vTrue; varying float vDeep;
void main() { if (vDeep > -0.02 || vTrue.y < ${(SEA - 0.03).toFixed(3)}) discard; gl_FragColor = vec4(length(uLamp - vBay), 0.0, 0.0, 1.0); }`;

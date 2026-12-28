/* The watering can's glass and water, its leaves, and the days that pass over it. */
import { PRE } from "./paint";
import { HEAD } from "./soft";

/* asleep, all of it is one cold stone; the light climbs through it */
export const DOZE = /* glsl */ `
float dozing(out float seam_) {
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.12, uWake), up_ = vBay.y + (rough3(vBay * 8.0) - 0.5) * 0.20, under = front - up_;
  seam_ = step(0.0005, uWake) * step(uWake, 0.9995) * (exp(-under * under / 0.0006) * 1.5 + step(0.0, under) * exp(-under * 7.0) * 0.40);
  return smoothstep(front - 0.012, front + 0.012, up_);
}
vec3 stone_(vec3 n, vec3 v) {
  vec3 l = uLamp - vBay; float d2 = dot(l, l); l = normalize(l);
  vec3 dull = vec3(0.43, 0.405, 0.37) * (0.72 + 0.5 * rough3(vRest * 6.0 + 2.0));
  return lit(n, v, l, mix(vec3(46.0, 34.0, 21.0) * uKey, vec3(38.0, 34.0, 28.0), uDay) / d2 * unshaded(vBay, n), dull, vec3(0.045), 0.93, 0.0) + dull * see(normalize(n + vec3(0.0, 0.25, 0.3)), 0.92) * 0.9;
}
void show(vec3 c, float a) {
  a = clamp(a, 0.0, 1.0);
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0) * a, a);
}`;

/* Leaves: thin enough for the light to come through, and by night they keep some of it. */
export const LEAVES = /* glsl */ `${PRE}
${DOZE}
varying vec4 vLeaf;
uniform vec3 uSunAt, uSunIs, uTint, uTint2;
uniform float uGlow, uFlash, uDry, uPetal;
void main() {
  if (vTone.w < 0.004) discard;
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  float back = step(dot(n, v), 0.0);
  if (back > 0.5) n = -n;
  float u = vLeaf.x, along_ = vLeaf.y, young = vLeaf.z, chance_ = vTone.z;
  float fu = fwidth(u), sv = (along_ - abs(u) * 0.95) * 8.0 + 0.5, fs = fwidth(sv), wide_ = 0.0115 + fu * 0.75, rib = exp(-u * u / (wide_ * wide_)) * mix(1.0, 0.45, clamp(fu * 14.0, 0.0, 1.0)), side_ = abs(fract(sv) - 0.5);
  float veins = max(rib, 0.55 * mix(smoothstep(0.10 + fs, 0.0, side_), 0.25, clamp(fs * 2.2 - 0.3, 0.0, 1.0)) * smoothstep(0.0, 0.05, abs(u)));
  vec3 deep = mix(vec3(0.022, 0.058, 0.015), vec3(0.062, 0.102, 0.020), chance_ * chance_), fresh = vec3(0.125, 0.180, 0.030);
  vec3 base = mix(deep, fresh, young * 0.85 + 0.12 * chance_);
  vec3 sere = mix(vec3(0.38, 0.27, 0.05), vec3(0.17, 0.085, 0.030), smoothstep(0.45, 1.0, uDry + 0.3 * (chance_ - 0.5)));
  base = mix(base, sere, smoothstep(0.05, 0.6, uDry + 0.35 * (rough3(vec3(u * 9.0, along_ * 7.0, chance_ * 30.0)) - 0.5) + 0.25 * abs(u) * uDry));
  base = mix(base, mix(uTint, uTint2, smoothstep(0.0, 0.55, along_)), uPetal);
  base *= mix(1.0, 0.72, veins * (1.0 - uPetal)) * mix(1.0, 1.25, back);
  vec3 thru = mix(base * vec3(1.9, 1.9, 0.6), base * 1.2, max(uPetal, uDry)) * mix(1.0, 0.45, veins);
  float ao = mix(0.16, 1.0, vTone.x), shut = unshaded(vBay, n);
  vec3 l = uLamp - vBay; float d2 = dot(l, l); l = normalize(l);
  vec3 key = mix(vec3(22.0, 17.0, 11.0) * uKey, vec3(38.0, 34.0, 28.0), uDay) / d2 * mix(0.35, 1.0, shut);
  vec3 c = lit(n, v, l, key, base, vec3(0.04), mix(0.42, 0.8, uDry), 0.25);
  c += key * thru / 3.1416 * max(0.0, -dot(n, l)) * 0.8;
  /* the sun, or the moon, stands behind: it shines through them */
  vec3 s = uSunAt - vBay; float far_ = length(s); s /= far_;
  float glare = pow(max(0.0, dot(-v, s)), 5.0);
  c += uSunIs * (thru * max(0.0, -dot(n, s)) * (0.06 + 1.5 * glare * glare) * mix(0.10, 1.0, vTone.x * vTone.x) + base * max(0.0, dot(n, s)) * 0.12 * vTone.x);
  c += (base + 0.35 * thru) * see(normalize(n + vec3(0.0, 0.35, 0.2)), 0.9) * ao * mix(0.55, 0.8, uDay);
  c += 0.04 * see(reflect(-v, n), 0.42) * ao * (1.0 - uDry);
  c += (glowOn(vAt, n) + glowOn2(vAt, n)) * (base + 0.4 * thru) / 3.1416;
  if (uPaneSky.z > 0.0) c += paneOn(vBay, n, v, base + 0.25 * thru, vec3(0.04), 0.6, vTone.x) * 0.7;
  /* night: what it drank by moonlight it gives back, along its veins */
  float pulse_ = 0.75 + 0.25 * sin(uTime * 1.3 + chance_ * 9.0 + vAt.x * 3.0);
  vec3 lamp_ = mix(vec3(0.42, 0.78, 0.16), vec3(1.0, 0.72, 0.20), chance_ * 0.75 + young * 0.25);
  c += (1.0 - uDry) * (1.0 - uPetal) * lamp_ * ((0.015 + 0.95 * veins * veins) * uGlow * pulse_ * (0.12 + 0.88 * vTone.x * vTone.x) + (young * 0.9 + 0.25) * uFlash * (0.35 + veins));
  float seam_, doze = dozing(seam_);
  c = mix(c, stone_(n, v), doze) + seam_ * vec3(1.0, 0.55, 0.16) * mix(1.7, 1.25, uDay);
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

/* Glass, and the water that stands in it, as high as there is water left. */
export const GLASS = /* glsl */ `${PRE}
${DOZE}
void main() {
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  float nv = max(dot(n, v), 0.0), f = 0.04 + 0.96 * pow(1.0 - nv, 4.0);
  vec3 back = reflect(-v, n), l = normalize(uLamp - vBay);
  vec3 c = see(back, 0.05) * f * 1.1;
  float spec = pow(max(dot(back, l), 0.0), 420.0) * 7.0 + pow(max(dot(back, normalize(vec3(-0.6, 0.55, 0.6))), 0.0), 160.0) * 0.8;
  c += spec * mix(vec3(1.0, 0.82, 0.60), vec3(1.0), uDay) * mix(0.8, 1.0, unshaded(vBay, n));
  float a = clamp(f * 0.95 + 0.055 + 0.32 * pow(1.0 - nv, 2.0) + spec, 0.0, 1.0);
  c += mix(vec3(0.02, 0.035, 0.035), vec3(0.20, 0.28, 0.27), uDay) * pow(1.0 - nv, 2.0) * 0.5;
  float seam_, doze = dozing(seam_);
  c = mix(c / max(a, 0.02), stone_(n, v), doze) + seam_ * vec3(1.0, 0.55, 0.16) * 1.5;
  show(c, mix(a, 1.0, doze));
}`;
export const WATERY = /* glsl */ `
uniform vec3 uSunAt, uSunIs;
/* clear water: the hall bent through it, the hall mirrored on it, and light gathered in its edges */
vec3 water_(vec3 n, vec3 v, float deep, out float f) {
  float nv = max(dot(n, v), 0.0);
  f = 0.025 + 0.975 * pow(1.0 - nv, 5.0);
  vec3 in_ = refract(-v, n, 0.75), c = see(in_, 0.12) * mix(vec3(0.72, 0.93, 0.95), vec3(0.80, 0.97, 0.98), uDay) * exp(-deep * vec3(0.95, 0.24, 0.15));
  c = mix(c, see(reflect(-v, n), 0.04), f);
  vec3 l = normalize(uLamp - vBay), s = normalize(uSunAt - vBay);
  c += pow(max(dot(reflect(-v, n), l), 0.0), 240.0) * 9.0 * mix(vec3(1.0, 0.8, 0.55), vec3(1.0), uDay);
  c += uSunIs * 0.10 * pow(max(dot(in_, s), 0.0), 6.0);
  /* by night it carries the moon in it */
  c += (1.0 - uDay) * vec3(0.30, 0.52, 0.80) * (0.16 + 0.75 * pow(1.0 - nv, 2.0));
  return c;
}`;
export const FILL = /* glsl */ `${PRE}
${DOZE}
${WATERY}
uniform float uLevel, uSlop;
void main() {
  float top = uLevel + uSlop * (sin(vAt.x * 60.0 + uTime * 9.0) + sin(vAt.z * 74.0 - uTime * 11.0)) * 0.0016;
  if (vAt.y > top) discard;
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  bool inside = dot(n, v) < 0.0;
  float f;
  vec3 c;
  if (inside) {
    n = normalize(vec3(uSlop * cos(vAt.x * 60.0 + uTime * 9.0) * 0.10, 1.0, uSlop * cos(vAt.z * 74.0) * 0.10));
    if (dot(n, v) < 0.0) n = -n;
    c = water_(n, v, 0.4, f) + mix(0.03, 0.10, uDay);
  } else c = water_(n, v, 0.55, f);
  c += (0.55 * uDay + 0.30) * exp(-pow((top - vAt.y) / 0.0035, 2.0)) * mix(vec3(0.6, 0.85, 1.0), vec3(1.0), uDay) * 0.6;
  float seam_, doze = dozing(seam_);
  c = mix(c, stone_(n, v), doze) + seam_ * vec3(1.0, 0.55, 0.16);
  show(c, mix(0.86, 1.0, doze));
}`;
/* Water let go. Its rim breaks into drops as it falls. */
export const LOOSE = /* glsl */ `${PRE}
${DOZE}
${WATERY}
void main() {
  float age = vTone.x * 0.8, holes = rough3(vec3(vRest.x * 9.0, vRest.y * 5.0, 3.0));
  if (vTone.w < 0.5 || holes < (age - 0.22) * 1.25) discard;
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  vec3 q = vec3(vRest.x * 7.0, vRest.y * 11.0, uTime * 0.8);
  n = normalize(n + 0.75 * (vec3(rough3(q * 2.4), rough3(q * 2.4 + 9.0), rough3(q * 2.4 + 17.0)) - 0.5) + 0.35 * (vec3(rough3(q * 7.0), rough3(q * 7.0 + 5.0), rough3(q * 7.0 + 11.0)) - 0.5));
  float f;
  vec3 c = water_(n, v, 0.14, f);
  float white = smoothstep(0.12, 0.55, age) * smoothstep(0.35, 0.75, rough3(q * 5.0));
  c = mix(c, mix(vec3(0.30, 0.42, 0.55), vec3(0.95, 0.98, 1.0), uDay) * 0.9, white * 0.55);
  show(c, 0.62 + 0.38 * f + 0.25 * white);
}`;
/* What ran down onto the floor, and slowly dries. */
export const POOL = /* glsl */ `${PRE}
${DOZE}
${WATERY}
uniform vec2 uPool; /* how wide, how much is left */
void main() {
  vec2 q = (vAt.xz - vec2(-0.62, 1.33)) / vec2(0.62, 0.30);
  float d = length(q) + 0.55 * (rough3(vec3(vAt.xz * 5.0, 2.0)) - 0.5) + 0.12 * (rough3(vec3(vAt.xz * 21.0, 5.0)) - 0.5), edge = uPool.x - d;
  float a = smoothstep(0.0, 0.035, edge);
  if (a <= 0.0 || uWake < 0.99) discard;
  float rim = smoothstep(0.12, 0.0, edge);
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vec3(rim * q.x * 0.5 + 0.03 * (rough3(vec3(vAt.xz * 30.0, uTime * 0.8)) - 0.5), 1.0, rim * q.y * 0.5 + 0.03 * (rough3(vec3(vAt.zx * 30.0, uTime * 0.8)) - 0.5)));
  float f = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 c = see(reflect(-v, n), 0.05) * f * 1.4 + vec3(0.04, 0.035, 0.03) * uDay;
  show(c / max(f * 0.8 + 0.20, 0.05), a * (f * 0.8 + 0.20));
}`;

/* The frame opens on the open sky, and whole days go by in it: up over the lower edge comes the sun, across, and down under it on the
   other side; dusk, stars, the moon the same way, the first light, and the next sun. */
export const DAYS = /* glsl */ `${HEAD}
uniform float uDays;
uniform vec3 uOrb, uMoon; /* where each stands, and how high above the edge of the world: below nought it has set */
void main() {
  vec2 p = vBay.xy, s = uOrb.xy, m = uMoon.xy;
  float e = uOrb.z, d = length(p - s), dm = length(p - m), low = smoothstep(2.9, 1.1, p.y);
  float light = smoothstep(-0.42, 0.16, e), high = smoothstep(-0.12, 0.62, e), dusk_ = exp(-pow((e - 0.05) / 0.30, 2.0)), up = smoothstep(-0.30, 0.10, e), shines = smoothstep(-0.10, 0.25, uMoon.z);
  /* clouds that run, as they do when hours pass in a breath */
  vec3 w = vec3(p.x * 0.75 - uDays * 1.5 - uTime * 0.01, p.y * 1.7, uDays * 0.85 + uTime * 0.01);
  w.xy += 0.8 * (vec2(rough3(w * 1.4), rough3(w * 1.4 + 9.0)) - 0.5);
  float body_ = rough3(w * 1.5) * 0.62 + rough3(w * 4.1 + 3.0) * 0.26 + rough3(w * 10.5) * 0.12, cloud = smoothstep(0.50, 0.74, body_ + 0.05 * low);
  vec3 w2 = w + vec3(mix(normalize(m - p + 1e-4), normalize(s - p + 1e-4), light) * 0.09, 0.0);
  float side = clamp((body_ - (rough3(w2 * 1.5) * 0.62 + rough3(w2 * 4.1 + 3.0) * 0.26 + rough3(w2 * 10.5) * 0.12)) * 8.0 + 0.5, 0.0, 1.0);
  /* day: blue overhead, and at both ends of it the low warm light lies along the edge and climbs into the clouds */
  vec3 air = mix(mix(vec3(0.030, 0.045, 0.125), vec3(0.120, 0.110, 0.200), low), mix(vec3(0.080, 0.235, 0.560), vec3(0.40, 0.62, 0.84), low * low), high);
  vec3 ember = mix(vec3(0.95, 0.24, 0.07), vec3(1.10, 0.48, 0.11), smoothstep(-0.25, 0.25, e));
  air = mix(air, mix(vec3(0.20, 0.10, 0.20), ember, low * low), dusk_ * (0.30 + 0.62 * exp(-d * 0.95)) * mix(0.45, 1.0, low));
  vec3 sun_ = mix(vec3(1.0, 0.44, 0.11), vec3(1.0, 0.95, 0.84), smoothstep(0.08, 0.78, e));
  vec3 puff = mix(vec3(0.07, 0.07, 0.13), mix(vec3(0.42, 0.50, 0.62), vec3(1.0, 0.98, 0.93), side), high) + dusk_ * mix(vec3(0.80, 0.24, 0.20), vec3(1.0, 0.50, 0.20), low) * (0.12 + side) * (0.35 + 0.75 * exp(-d * 0.8));
  vec3 noon = mix(air, puff, cloud * 0.88);
  noon += sun_ * up * (exp(-d * d * 7.0) * 0.55 + exp(-d * 2.1) * 0.30) + cloud * side * exp(-d * 1.8) * sun_ * up * 0.6;
  noon = mix(noon, sun_ * mix(1.9, 6.0, smoothstep(0.15, 0.80, e)), smoothstep(0.112, 0.100, d) * (1.0 - 0.45 * cloud));
  /* night */
  vec3 dark = mix(vec3(0.0045, 0.0085, 0.026), vec3(0.020, 0.036, 0.080), low);
  float stars = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 g = (p + vec2(-uDays * 0.45, uDays * 0.10)) * (k == 0 ? 17.0 : 34.0) + float(k) * 5.3, i = floor(g);
    float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0));
    vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
    stars += step(k == 0 ? 0.80 : 0.62, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.35 + 1.5 * h2 * h2 * h2 : 0.22);
  }
  vec3 night = dark + vec3(0.85, 0.91, 1.0) * stars * (1.0 - 0.75 * exp(-dm * 1.8) * shines) * (1.0 - cloud);
  vec3 q = vec3((p - m) / 0.150, 0.0); float r2 = dot(q.xy, q.xy);
  float disc = smoothstep(1.0, 0.94, r2);
  float seas = rough3(vec3(q.xy * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(q.xy * 4.5, 6.0)) * 0.4;
  vec3 moon_ = mix(vec3(1.0, 0.80, 0.56), vec3(1.0, 0.95, 0.85), smoothstep(0.0, 0.5, uMoon.z)) * (0.62 + 0.75 * smoothstep(0.32, 0.62, seas)) * (0.75 + 0.25 * sqrt(max(0.0, 1.0 - r2)));
  night = mix(night, night * 0.6 + vec3(0.050, 0.066, 0.105) * (0.35 + 1.4 * shines * exp(-dm * 1.5)) * (0.45 + side), cloud);
  night += vec3(0.16, 0.22, 0.34) * shines * (exp(-dm * 2.0) * 0.75 + exp(-dm * dm * 14.0) * 0.6) * mix(1.0, 1.25, side * cloud);
  vec3 c = mix(night, noon * mix(0.62, 1.0, uDay), light);
  c = mix(c, moon_ * mix(1.5, 0.9, light), disc * (1.0 - 0.72 * cloud) * (1.0 - 0.8 * light));
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30;
  vec2 in_ = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in_.x, in_.y)));
  float under = front - up_;
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(under, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  give(c, smoothstep(front + 0.03, front - 0.03, up_));
}`;

/* How the sculptures are painted: real metal, stone, cloth and scales, lit by the hall they stand in. */
import { CRACKS, GLOWING } from "./spotter-paint";
import { FILM } from "../paint";

/** The glow of gold: how much of it reaches a point. For the well, the shaft lets it out only at the top and the front. */
const GLOW = /* glsl */ `
uniform vec3 uGlowAt, uGlowIs, uGlowAt2, uGlowIs2;
uniform float uWell, uKey;
float seesGlow(vec3 p) {
  if (uWell < 0.5) return 1.0;
  float rim = 1.30;
  float inside = 1.0 - smoothstep(0.355, 0.385, max(abs(p.x), p.z < 0.63 ? length(vec2(p.x, p.z - 0.63)) : abs(p.x)));
  if (uGlowAt.y > rim + 0.10) return p.y > rim - 0.02 ? 1.0 : max(inside, 0.12);
  if (p.y < rim - 0.01) return max(inside, smoothstep(1.02, 1.12, p.z) * 0.25);
  float k = clamp((rim - uGlowAt.y) / max(p.y - uGlowAt.y, 1e-3), 0.0, 1.0);
  vec2 q = mix(uGlowAt.xz, p.xz, k);
  float r = q.y < 0.63 ? length(vec2(q.x, q.y - 0.63)) : abs(q.x);
  float open_ = 1.0 - smoothstep(0.30, 0.44, r);
  return mix(open_, 1.0, smoothstep(rim - 0.12, rim + 0.10, uGlowAt.y));
}
vec3 glowOn(vec3 p, vec3 n) {
  vec3 d = uGlowAt - p;
  float l = length(d);
  return uGlowIs * max(0.0, (dot(n, d / l) + 0.12) / 1.12) / (l * l + 0.035) * seesGlow(p);
}
vec3 glowOn2(vec3 p, vec3 n) {
  vec3 d = uGlowAt2 - p;
  float l = length(d);
  return uGlowIs2 * max(0.0, (dot(n, d / l) + 0.12) / 1.12) / (l * l + 0.035);
}`;

export const FRAG = /* glsl */ `
precision highp float;
varying vec3 vAt, vRest, vN, vWorld, vBay;
#ifdef THROUGH
#ifndef HAZE
#define HAZE 26.0 /* how far one sees in there */
#endif
varying float vDeep; /* how deep in the painting */
uniform float uStorm;
#endif
#ifdef SCALES
varying float vLimb;
#endif
#ifdef CHAR
uniform vec2 uChar; /* how black the fire has left it, how much still glows */
#endif
varying vec4 vTone;
uniform float uTrail, uDim;
#ifdef SOAKED
uniform vec4 uSoak[2]; /* where on the rock water lies, how far, how much */
#endif
#ifdef TRIM
uniform vec4 uTrim[8]; /* batter.py, trim() */
#endif
uniform float uGone, uDay, uRaw, uTime, uBump, uGrain, uScale, uWater, uEmber;
uniform vec3 uEyeAt, uLamp, uBase, uDeep, uSpec;
uniform vec2 uRough;
#ifdef CHALK
uniform float uChalk;
#endif
#ifdef SLIM
uniform float uHair;
#endif
#if defined(ROBOT) || defined(SCREEN)
uniform float uOn; /* switched on */
#endif
#ifdef FLESH
uniform float uMood; /* one: glad; minus one: beaten */
uniform mat4 uFace; /* from where he was cast to his head: his own meters, its joint at nought */
#endif
#ifdef INFIELD
uniform vec4 uHome; /* where the plate lies, and one meter of his in the hall's */
#endif
#ifdef WET
uniform vec4 uWet; /* where the water fell, how far it has run, how much is left */
uniform float uFlow;
#endif
#ifdef TOME
uniform float uMarks; /* how many lines are marked */
#endif
#ifdef APPLE
uniform float uRipe; /* from green to red */
#endif
#ifdef GROW
varying float vThick; /* what has not grown yet is not there */
#endif
#ifdef BARK
varying float vBorn;
uniform vec2 uPulse; /* how far the light has run, how strong */
#endif
uniform vec3 uPaneAt, uPaneSun, uPaneSky; /* the light that comes out of the painting: where its sun or moon stands, what that gives, what the whole sky gives */
#ifdef EYES
uniform vec4 uEyes; /* how open, how bright, how narrow the slit, where along it the head begins */
#endif
#ifdef MIRROR
uniform vec3 uSpark, uSparkIs; /* something bright that is seen in it */
#endif
uniform samplerCube uSeeDay, uSeeDusk;
uniform highp sampler2D uCast;
uniform mat4 uCastFrom;
uniform sampler2D uSkin;
${FILM}
${GLOW}
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lump(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float rough3(vec3 p) { return lump(p) * 0.6 + lump(p * 2.3 + 7.0) * 0.28 + lump(p * 5.1 + 3.0) * 0.12; }
${CRACKS}
vec3 bumped(vec3 n, vec3 p) {
  float e = 0.35 / uGrain;
  vec3 q = p * uGrain;
  float a = rough3(q);
  vec3 g = vec3(rough3(q + vec3(e * uGrain, 0, 0)), rough3(q + vec3(0, e * uGrain, 0)), rough3(q + vec3(0, 0, e * uGrain))) - a;
  g -= n * dot(g, n);
  return normalize(n - g * uBump);
}
vec3 paper(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
  p *= uScale;
  vec3 c = texture2D(uSkin, p.zy).rgb * w.x + texture2D(uSkin, p.xz).rgb * w.y + texture2D(uSkin, p.xy).rgb * w.z;
  return c * c;
}
float unshaded(vec3 p, vec3 n) {
  p += n * 0.014;
  vec4 q = uCastFrom * vec4(p, 1.0);
  vec2 at = q.xy / q.w * 0.5 + 0.5;
  if (q.w <= 0.0 || any(lessThan(at, vec2(0.01))) || any(greaterThan(at, vec2(0.99)))) return 1.0;
  float d = length(uLamp - p) - 0.012, a0 = grainy(gl_FragCoord.xy) * 6.2832, s = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.4 + a0, r = sqrt((float(i) + 0.5) / 12.0) * 0.0042;
    s += step(d, texture2D(uCast, at + r * vec2(cos(a), sin(a))).r);
  }
  return s / 12.0;
}
vec3 look(vec3 d, float l) {
  vec3 a = uDay > 0.004 ? min(textureLod(uSeeDay, d, l).rgb, 1.7) : vec3(0.0), b = uDay < 0.996 ? min(textureLod(uSeeDusk, d, l).rgb, 2.6) : vec3(0.0);
  return a * uDay + b * 1.5 * (1.0 - uDay);
}
vec3 see(vec3 d, float rough) {
  /* a soft look: several glances round the one direction, so no edge in the hall draws a hard line on the metal */
  float w = rough * 0.62, l = rough * 5.0, turn = grainy(gl_FragCoord.xy) * 6.2832;
  vec3 x = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), y = cross(d, x), c = look(d, l) * 1.2;
  for (int i = 0; i < 6; i++) {
    float a = turn + float(i) * 2.399, r = w * sqrt((float(i) + 0.7) / 6.0);
    c += look(normalize(d + (x * cos(a) + y * sin(a)) * r), l);
  }
  return c / 7.2;
}
/* one light: what the surface gives back of it, plain and shining */
vec3 lit(vec3 n, vec3 v, vec3 l, vec3 is, vec3 plain_, vec3 f0, float r, float soft) {
  float nl = dot(n, l);
  vec3 h = normalize(v + l);
  float a = r * r, nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.05), vh = max(dot(v, h), 0.0);
  float d = a * a / (3.1416 * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0));
  float k = a * 0.5 + 0.001, c = max(nl, 0.0);
  float g = 0.25 / ((c * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  vec3 f = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
  return is * (plain_ / 3.1416 * max(0.0, (nl + soft) / (1.0 + soft)) + min(d * g, 12.0) * f * c);
}
/* The painting's own daylight, on what stands before it: a warm edge on the side of the sun, and a soft fill from the whole sky. */
vec3 paneOn(vec3 at, vec3 n, vec3 v, vec3 plain_, vec3 f0, float r, float ao) {
  vec3 l = uPaneAt - at;
  float d2 = dot(l, l) + 0.25;
  vec3 c = lit(n, v, normalize(l), uPaneSun * 1.8 / d2, plain_, f0, max(r, 0.24), 0.10);
#ifdef BRONZE
  /* round metal catches it along its whole edge */
  float edge_ = pow(1.0 - max(dot(n, v), 0.0), 2.5);
  c += uPaneSun / d2 * f0 * edge_ * smoothstep(-0.35, 0.75, dot(n, normalize(l))) * 3.0;
#endif
  l = vec3(clamp(at.x, -0.95, 0.95) * 0.7, mix(2.06, clamp(at.y, 1.2, 2.9), 0.6), 0.0) - at;
  d2 = dot(l, l) + 0.6;
  l = normalize(l);
  c += uPaneSky / d2 * (plain_ / 3.1416 * max(0.0, (dot(n, l) + 0.2) / 1.2) + f0 * pow(max(0.0, dot(reflect(-v, n), l)), mix(14.0, 3.0, r)) * 0.5);
  return c * mix(0.3, 1.0, ao);
}
void main() {
#ifdef GROW
  if (vThick < 0.004) discard;
#endif
  if (uGone > 0.0 && lump(vRest * 60.0) < uGone * 1.05) discard;
#ifdef THROUGH
  /* only what the frame lets us see; and only once the painting itself is there */
  if (vDeep > 0.0 && (abs(vBay.x + 0.006) > 1.035 || abs(vBay.y - 2.057) > 0.9375)) discard;
#endif
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < -0.25) n = -n;
#ifdef SOFT
  /* in a tight fold it can face away from who sees it: it would shine white there */
  n = normalize(n + v * max(0.0, 0.16 - dot(n, v)));
#endif
  float ao = vTone.x, dent = vTone.y, wear = rough3(vRest * 6.0 + 2.0);
#ifdef EYES
  /* shut, a lid lies over the eye: no dark hollow round it, only the line where it closes */
  { vec3 o_ = (vec3(abs(vRest.x), vRest.yz) - vec3(0.0735, 0.076, uEyes.w)) / vec3(0.034, 0.032, 0.042);
    float lid_ = smoothstep(1.35, 0.95, length(o_)) * (1.0 - smoothstep(0.0, 0.25, uEyes.x)), line_ = exp(-pow((o_.y + 0.22 + 0.30 * o_.z * o_.z) / 0.075, 2.0)) * smoothstep(1.0, 0.7, abs(o_.z));
    ao = mix(ao, mix(0.92, 0.15, line_), lid_); dent = mix(dent, mix(0.85, 0.10, line_), lid_); }
#endif
  vec3 base = uBase, f0 = vec3(0.045);
  float r = uRough.x, metal = 0.0, soft = 0.0;
  vec3 m = bumped(n, vRest);
#ifdef BRONZE
  /* brown where hands never reach, bright where they do, a little green in the folds */
  float worn = smoothstep(0.55, 1.12, ao * 0.75 + dent * 0.35 + (wear - 0.5) * 0.35);
  base = mix(uDeep, uBase, worn);
#ifdef STEEL
  /* and rust where it was hit */
#ifdef IRON
  base = mix(base, vec3(0.095, 0.060, 0.040), smoothstep(0.62, 0.25, ao * 0.6 + dent * 0.4) * smoothstep(0.45, 0.70, wear) * 0.45);
#else
  base = mix(base, vec3(0.150, 0.066, 0.030), smoothstep(0.75, 0.30, ao * 0.6 + dent * 0.4) * smoothstep(0.38, 0.66, wear) * 0.75);
#endif
#else
  base = mix(base, vec3(0.115, 0.20, 0.155), smoothstep(0.62, 0.28, ao) * smoothstep(0.42, 0.62, wear) * 0.55);
#endif
  r = mix(uRough.y, uRough.x, worn) + (rough3(vRest * 38.0) - 0.5) * 0.08;
  r += 0.13 * uDay;
  metal = 0.93;
  base *= mix(1.0, 0.66, uDay);
#endif
#ifdef GOLD
  float worn = smoothstep(0.35, 0.95, ao * 0.6 + dent * 0.5);
  base = mix(uDeep, uBase, worn);
  base = mix(base, vec3(0.045, 0.018, 0.006), smoothstep(0.15, 0.6, vTone.z));
  r = mix(uRough.y, uRough.x, worn) + (rough3(vRest * 30.0) - 0.5) * 0.10 + vTone.z * 0.3;
  metal = 0.98;
#endif
#if defined(ROBOT) || defined(PEN)
  /* enamel, a little worn at its edges; black where it turns */
  { float dark_ = smoothstep(0.3, 0.7, vTone.z);
    base = mix(uBase * mix(0.62, 1.0, smoothstep(0.2, 0.9, ao * 0.6 + dent * 0.5)), uDeep, dark_) * mix(1.0, 0.82, uDay);
    metal = 0.75 * dark_; r = mix(uRough.x, uRough.y, dark_) + 0.06 * (rough3(vRest * 60.0) - 0.5); }
#endif
#ifdef TOME
  /* leather; and two printed pages, yellow as far as the pen has come */
  { float paper_ = smoothstep(0.35, 0.65, vTone.z); vec2 q_ = vRest.xy / 0.46 - vec2(0.0, 0.300);
    float left_ = step(0.0, q_.x), x_ = abs(q_.x), row_ = (0.185 - q_.y) / 0.053, k_ = floor(row_), f_ = fract(row_);
    float a_ = left_ > 0.5 ? (0.315 - x_) / 0.27 : (x_ - 0.045) / 0.27, on_ = step(0.0, a_) * step(a_, 1.0) * step(0.0, row_) * step(row_, 7.0);
    float word_ = step(0.22, rough3(vec3(floor(a_ * 21.0 + 3.0 * hash(vec3(k_, floor(f_ * 2.0), left_))) * 3.7, k_ * 5.1 + floor(f_ * 2.0) * 2.3, left_ * 9.0)));
    float ink_ = on_ * word_ * smoothstep(0.17, 0.11, abs(fract(f_ * 2.0) - 0.5)) * step(0.06, fract(a_ * 21.0 + 3.0 * hash(vec3(k_, floor(f_ * 2.0), left_))));
    float done_ = uMarks - (k_ + (1.0 - left_) * 7.0), edge_ = 0.03 * rough3(vRest * 90.0);
    float mark_ = on_ * smoothstep(0.47, 0.42, abs(f_ - 0.5) + edge_) * step(a_ + edge_, clamp(done_, 0.0, 1.0));
    vec3 page_ = vec3(0.78, 0.71, 0.56) * (0.92 + 0.12 * wear);
    page_ = mix(page_, vec3(0.98, 0.80, 0.015), mark_ * 0.94);
    page_ = mix(page_, vec3(0.05, 0.04, 0.035), ink_ * 0.82);
    base = mix(uBase * (0.75 + 0.5 * wear), page_, paper_); r = mix(0.5, 0.92, paper_); metal = 0.0; }
#endif
#ifdef SCREEN
  base = vec3(0.006, 0.008, 0.010); r = 0.12; ao = 1.0; dent = 1.0; m = n;
#endif
#ifdef MIRROR
  base *= mix(0.92, 0.50, uDay);
  r += 0.05 * uDay;
#endif
#ifdef STONE
  vec3 t = paper(vRest, n);
  base = uBase * mix(vec3(dot(t, vec3(0.33))), t, 0.8) * 1.9 * (0.80 + 0.36 * vTone.z);
  base *= mix(0.42, 1.0, smoothstep(0.15, 0.85, dent * 0.6 + ao * 0.5));
  r = uRough.x;
#endif
#ifdef MARBLE
  vec3 t = paper(vRest, n);
  base = uBase * mix(vec3(1.0), t * 1.25, 0.55) * mix(1.0, 0.84, uDay);
  base *= mix(vec3(0.62, 0.50, 0.40), vec3(1.0), smoothstep(0.1, 0.8, ao * 0.55 + dent * 0.5));
  base *= mix(vec3(0.42, 0.33, 0.27), vec3(1.0), smoothstep(0.15, 0.95, ao)); /* a carved body: the furrows are deep */
  r = uRough.x; soft = 0.32;
#endif
#ifdef FLESH
  /* living skin: warmer where it folds and where the blood is near; and on the face brows, eyes, lips, the shadow of a beard, hair at the back */
  { vec3 h_ = (uFace * vec4(vRest, 1.0)).xyz, a_ = vec3(abs(h_.x), h_.yz); float spot_ = rough3(vRest * 38.0), pore_ = rough3(vRest * 420.0), on_ = smoothstep(-0.02, 0.01, h_.y) * smoothstep(0.17, 0.13, length(h_ - vec3(0.0, 0.10, 0.0)));
    base = uBase * (0.86 + 0.20 * spot_ + 0.10 * pore_);
    base *= mix(vec3(0.58, 0.36, 0.27), vec3(1.0), smoothstep(0.10, 0.85, ao * 0.55 + dent * 0.5));
    float warm_ = on_ * max(max(exp(-dot(a_ - vec3(0.046, 0.066, 0.070), a_ - vec3(0.046, 0.066, 0.070)) / 0.0007), exp(-dot(h_ - vec3(0.0, 0.074, 0.115), h_ - vec3(0.0, 0.074, 0.115)) / 0.00035)), smoothstep(0.070, 0.080, a_.x));
    base = mix(base, base * vec3(1.16, 0.70, 0.60), 0.75 * warm_); r = mix(uRough.x, uRough.y, pore_); soft = 0.34;
    float front_ = on_ * smoothstep(0.045, 0.060, h_.z), lip_ = h_.y - 0.0385 - uMood * (5.0 * h_.x * h_.x - 0.0008);
    base *= 1.0 - 0.24 * front_ * smoothstep(0.062, 0.040, h_.y) * (0.6 + 0.8 * pore_);
    base = mix(base, vec3(0.42, 0.150, 0.115) * (0.85 + 0.3 * pore_), 0.85 * front_ * smoothstep(1.15, 0.80, length(vec2(h_.x / 0.0245, lip_ / 0.0088))) * step(0.075, h_.z));
    base *= 1.0 - 0.72 * front_ * smoothstep(0.0022, 0.0008, abs(lip_)) * smoothstep(0.026, 0.020, a_.x);
    float brow_ = front_ * smoothstep(0.0052, 0.0030, abs(a_.y - 0.1215 + 0.10 * abs(a_.x - 0.030) - max(0.0, -uMood) * 0.22 * (0.026 - a_.x))) * smoothstep(0.010, 0.014, a_.x) * smoothstep(0.052, 0.046, a_.x);
    base = mix(base, vec3(0.050, 0.030, 0.020), 0.88 * brow_);
    vec2 e_ = vec2(a_.x - 0.0305, a_.y - 0.0975); float eye_ = front_ * smoothstep(1.04, 0.94, length(e_ / vec2(0.0128, 0.0062))), lid_ = front_ * smoothstep(1.55, 1.10, length((e_ - vec2(0.0, 0.0012)) / vec2(0.0135, 0.0070)));
    base = mix(base, vec3(0.060, 0.034, 0.024), lid_ * 0.80);
    base = mix(base, mix(vec3(0.70, 0.66, 0.60), vec3(0.055, 0.030, 0.016), smoothstep(0.0058, 0.0050, length(e_))), eye_); r = mix(r, 0.16, eye_); m = normalize(mix(m, normalize(vN * sign(dot(vN, v))), eye_));
    float hair_ = on_ * max(smoothstep(0.130, 0.137, h_.y), smoothstep(0.036, 0.046, h_.y) * smoothstep(-0.020, -0.028, h_.z + 0.25 * max(0.0, 0.09 - h_.y)));
    base = mix(base, vec3(0.062, 0.036, 0.022) * (0.55 + 0.9 * rough3(vRest * vec3(330.0, 60.0, 330.0))), hair_); r = mix(r, 0.62, hair_); metal = 0.0; }
#endif
#ifdef ROCK
  vec3 t = paper(vRest, n);
  float g3 = dot(t, vec3(0.33));
  float band = rough3(vec3(vRest.x * 3.0, vRest.y * 16.0 + vRest.x * 3.0, vRest.z * 3.0));
  base = mix(vec3(0.20, 0.185, 0.175), vec3(0.40, 0.355, 0.31), band) * (0.45 + g3 * 1.5);
  base *= mix(0.38, 1.0, smoothstep(0.1, 0.85, dent * 0.6 + ao * 0.5));
  r = 0.86;
#ifdef SOAKED
  { float rag_ = 0.16 * (rough3(vRest * 7.0) - 0.5) + 0.05 * (rough3(vRest * 31.0) - 0.5), deep_ = max(0.0, 0.61 - vRest.y) * 0.8;
    for (int i = 0; i < 2; i++) {
      float w_ = smoothstep(0.0, -0.035, length(vRest.xz - uSoak[i].xy) + deep_ + rag_ - uSoak[i].z) * uSoak[i].w;
      base *= mix(1.0, 0.42, w_); r = mix(r, abs(n.y) > 0.6 ? 0.20 : 0.34, w_); m = normalize(mix(m, normalize(vN * sign(dot(vN, v))), w_ * 0.75));
    } }
#endif
#ifdef INFIELD
  /* raked red clay lies on it, trodden where he stands; two boxes in chalk beside the plate, scuffed by then */
  { float top_ = smoothstep(0.55, 0.85, n.y) * smoothstep(0.535, 0.585, vRest.y), under_ = smoothstep(0.50, 0.60, vRest.y + 0.03 * (rough3(vRest * 21.0) - 0.5)) * (1.0 - top_), clod_ = rough3(vRest * 34.0), fine_ = rough3(vRest * 170.0);
    vec3 clay_ = vec3(0.315, 0.128, 0.060) * (0.62 + 0.34 * rough3(vRest * vec3(3.5, 1.0, 9.0)) + 0.26 * clod_ + 0.34 * fine_) * mix(0.72, 1.0, smoothstep(0.2, 0.9, dent));
    vec2 b_ = vec2(abs(vRest.x - uHome.x) - uHome.w * 0.765, vRest.z - uHome.z + 0.015); vec2 e_ = abs(b_) - uHome.w * vec2(0.425, 0.625); float line_ = abs(max(e_.x, e_.y) + 0.030);
    float chalk_ = smoothstep(0.029, 0.021, line_ + 0.010 * (clod_ - 0.5)) * smoothstep(0.24, 0.42, rough3(vRest * vec3(15.0, 1.0, 15.0) + 5.0) * 0.55 + fine_ * 0.45);
    clay_ = mix(clay_, vec3(0.80, 0.77, 0.70) * (0.80 + 0.3 * fine_), chalk_ * 0.94);
    base = mix(base, vec3(0.120, 0.058, 0.032) * (0.55 + 0.9 * rough3(vRest * 60.0)), under_ * 0.85); base = mix(base, clay_, top_); r = mix(r, 0.96, top_); }
#endif
#ifdef WET
  float ran = length(vRest.xz - uWet.xy) + max(0.0, 0.61 - vRest.y) * 0.75 + (rough3(vRest * vec3(9.0, 3.0, 9.0)) - 0.5) * 0.16 + (rough3(vRest * vec3(38.0, 9.0, 38.0)) - 0.5) * 0.05;
  float soaked = smoothstep(uWet.z, uWet.z - 0.035, ran) * smoothstep(0.0, 0.30, uWet.w * 1.3 - rough3(vRest * 7.0 + 3.0) * 0.75 + 0.25 * (1.0 - ao));
  base *= mix(vec3(1.0), vec3(0.40, 0.42, 0.45), soaked);
  float film_ = soaked * uFlow;
  r = mix(r, 0.42, soaked); r = mix(r, abs(n.y) > 0.6 ? 0.16 : 0.27, film_);
  vec2 run_ = mix(vRest.xz, vec2(vRest.x * 1.6, vRest.y * 0.55 + uTime * 0.42), smoothstep(0.75, 0.45, abs(n.y)));
  run_ += mix(normalize(vRest.xz - uWet.xy + 1e-4) * -uTime * 0.30, vec2(0.0), smoothstep(0.75, 0.45, abs(n.y)));
  float w0 = rough3(vec3(run_ * 26.0, uTime * 0.7)), wx = rough3(vec3((run_ + vec2(0.012, 0.0)) * 26.0, uTime * 0.7)), wy = rough3(vec3((run_ + vec2(0.0, 0.012)) * 26.0, uTime * 0.7));
  vec3 slick = normalize(vN * sign(dot(vN, v)) + (abs(n.y) > 0.6 ? 0.55 * vec3(w0 - wx, 0.0, w0 - wy) : 0.30 * vec3(w0 - wx, w0 - wy, 0.0)));
  m = normalize(mix(m, slick, film_ * 0.85));
#endif
#endif
#ifdef STRAW
  /* dry grass and twigs: every stem its own shade, darker deep inside, a little moss worked in */
  { vec3 lay_ = floor(vRest * vec3(34.0, 90.0, 34.0) + 3.0 * rough3(vRest * 9.0)); float each_ = rough3(lay_ * 0.73), fine_ = rough3(vRest * vec3(160.0, 420.0, 160.0));
    base = mix(mix(vec3(0.115, 0.070, 0.036), vec3(0.420, 0.300, 0.150), smoothstep(0.25, 0.75, each_)), vec3(0.105, 0.120, 0.040), 0.75 * smoothstep(0.62, 0.74, rough3(vRest * 13.0 + 4.0)));
    base *= (0.70 + 0.55 * fine_) * mix(0.16, 1.0, smoothstep(0.10, 0.85, dent * 0.45 + ao * 0.65)); r = 0.80; }
#endif
#ifdef MOSSY
  /* moss where rain stays, pale rounds of lichen, and layers in the stone */
  { float seam_ = rough3(vec3(vRest.x * 1.4, vRest.y * 34.0 + vRest.x * 2.0, vRest.z * 1.4)), high_ = smoothstep(0.35, 0.85, n.y), wet_ = rough3(vRest * vec3(5.0, 5.0, 5.0) + 7.0) * 0.6 + rough3(vRest * 17.0) * 0.4, tuft_ = rough3(vRest * 150.0);
    base *= mix(vec3(0.66, 0.68, 0.72), vec3(1.10, 1.02, 0.92), seam_);
    float spot_ = smoothstep(0.66, 0.72, rough3(vRest * 15.0 + 2.0)) * (0.6 + 0.6 * tuft_);
    base = mix(base, mix(vec3(0.42, 0.43, 0.34), vec3(0.46, 0.30, 0.08), step(0.6, rough3(vRest * 2.3))), spot_ * 0.55);
    float moss_ = smoothstep(0.50, 0.60, wet_ + 0.13 * high_ - 0.05 + 0.10 * (1.0 - dent));
    base = mix(base, mix(vec3(0.030, 0.050, 0.012), vec3(0.150, 0.190, 0.045), tuft_) * mix(0.5, 1.0, ao), moss_ * (0.25 + 0.75 * high_)); m = normalize(mix(m, n + 0.7 * (vec3(tuft_, rough3(vRest * 150.0 + 9.0), rough3(vRest * 150.0 + 19.0)) - 0.5), moss_ * high_)); r = mix(r, 0.95, moss_); }
#endif
#ifdef CRACKED
  vec2 cut_ = uSplit.z > 0.001 ? splits(vRest) : vec2(9.0, 0.0);
  float in_ = smoothstep(cut_.y, cut_.y * 0.55, cut_.x) * step(0.0002, cut_.y);
  base *= mix(1.0, 0.05, in_) * (1.0 + 0.35 * smoothstep(cut_.y * 2.6, cut_.y * 1.1, cut_.x) * (1.0 - in_) * step(0.0002, cut_.y));
#endif
#ifdef BARK
  float furrow = smoothstep(0.62, 0.25, dent), old_ = smoothstep(0.02, 0.30, vTone.z);
  vec3 lichen = vec3(0.23, 0.25, 0.14);
  base = mix(mix(vec3(0.20, 0.17, 0.075), vec3(0.235, 0.165, 0.105), old_), vec3(0.060, 0.038, 0.024), furrow * old_);
  base = mix(base, lichen, old_ * smoothstep(0.60, 0.82, rough3(vRest * 11.0)) * 0.45);
  base *= 0.65 + 0.7 * rough3(vRest * vec3(70.0, 22.0, 70.0));
  r = 0.82;
#endif
#ifdef APPLE
  /* streaks from its stem down, a paler hollow at the top, fine pale dots; inside, flesh; and a woody stem with one leaf */
  { float a_ = atan(vRest.x, vRest.z), up_ = vRest.y / 0.031, run_ = rough3(vec3(sin(a_) * 7.0, cos(a_) * 7.0, up_ * 0.7)) * 0.6 + rough3(vec3(sin(a_) * 19.0, cos(a_) * 19.0, up_ * 1.1)) * 0.4;
    vec3 green_ = vec3(0.235, 0.330, 0.045), red_ = mix(vec3(0.56, 0.024, 0.020), vec3(0.66, 0.20, 0.035), smoothstep(0.48, 0.78, run_ + 0.12 * up_));
    red_ = mix(red_, vec3(0.62, 0.42, 0.075), smoothstep(0.62, 0.92, up_ + 0.35 * (run_ - 0.5)) * 0.8);
    base = mix(green_, red_, smoothstep(0.0, 1.0, uRipe * 1.5 - 0.5 * run_));
    base = mix(base, vec3(0.80, 0.62, 0.34), smoothstep(0.80, 0.90, rough3(vRest * 640.0)) * 0.35);
    float flesh_ = smoothstep(0.35, 0.65, vTone.z);
    base = mix(base, vec3(0.88, 0.78, 0.52) * (0.92 + 0.16 * rough3(vRest * 420.0)), flesh_);
    float leaf_ = smoothstep(0.35, 0.45, vTone.w) * smoothstep(0.65, 0.55, vTone.w), wood_ = smoothstep(0.75, 0.9, vTone.w);
    base = mix(mix(base, vec3(0.065, 0.125, 0.022), leaf_), vec3(0.10, 0.060, 0.030), wood_);
    r = mix(mix(uRough.x, uRough.y, max(flesh_, wood_)), 0.5, leaf_); soft = 0.25 * flesh_; m = normalize(mix(m, normalize(vN * sign(dot(vN, v))), 0.6)); }
#endif
#ifdef BALL
  /* two pieces of white hide, one long seam round both, stitched in red */
  { vec3 d_ = normalize(vRest); float near_ = 9.0, side_ = 0.0, at_ = 0.0; vec3 was_ = vec3(1.0, 0.0, 0.0);
    for (int i = 1; i <= 44; i++) { float t_ = float(i) * 0.142800; vec3 p_ = vec3(0.75 * cos(t_) + 0.25 * cos(3.0 * t_), 0.75 * sin(t_) - 0.25 * sin(3.0 * t_), 0.8660 * sin(2.0 * t_)), l_ = p_ - was_;
      float k_ = clamp(dot(d_ - was_, l_) / dot(l_, l_), 0.0, 1.0); vec3 o_ = d_ - was_ - l_ * k_; float e_ = length(o_);
      if (e_ < near_) { near_ = e_; side_ = sign(dot(cross(l_, p_), o_)); at_ = float(i) + k_; } was_ = p_; }
    float slant_ = abs(fract(at_ * 1.35 - near_ * 5.5) - 0.5), stitch_ = smoothstep(0.30, 0.18, slant_) * smoothstep(0.165, 0.135, near_) * smoothstep(0.018, 0.036, near_), seam_ = smoothstep(0.030, 0.012, near_);
    base = uBase * (0.93 + 0.10 * wear); base = mix(base, base * 0.42, seam_ * 0.8); base = mix(base, uDeep, stitch_); r = mix(uRough.x, uRough.y, stitch_); }
#endif
#ifdef PICTURE
  base = texture2D(uSkin, vTone.xy * 255.0 / 250.0).rgb;
  base *= base * uBase;
  r = 0.5; ao = 1.0; dent = 1.0; m = n;
#endif
#ifdef SLIM
  /* his hair is darker than his skin */
#ifdef MARBLE
  base *= mix(vec3(1.0, 0.90 + 0.10 * wear, 0.86 + 0.12 * wear), vec3(0.215, 0.165, 0.130), vTone.w * uHair);
#else
  base *= 1.0 - 0.45 * vTone.w * uHair;
#endif
#endif
#ifdef CHALK
  { float dust_ = clamp(vTone.z * uChalk * 1.5 - 0.75 * rough3(vRest * 70.0), 0.0, 1.0);
    base = mix(base, vec3(0.80, 0.78, 0.74), dust_ * 0.92); metal *= 1.0 - dust_; r = mix(r, 0.95, dust_); }
#endif
#ifdef CLOTH
  /* woven: it takes a soft light along its edges */
  { float edge_ = pow(1.0 - abs(dot(n, v)), 2.6); base += base * edge_ * 1.6; soft = 0.18; r = uRough.x; }
#endif
#ifdef ROBE
  /* heavy wool, dark down in its folds; its hems and its rope are gold thread */
  base *= mix(0.30, 1.12, smoothstep(0.10, 0.90, dent * 0.6 + ao * 0.5)) * (0.86 + 0.28 * rough3(vRest * vec3(160.0, 60.0, 160.0)));
  { float gold_ = smoothstep(0.30, 0.70, vTone.z);
#ifdef TRIM
    /* a light weave: every fold it falls into shows, and the ridge of it catches the light */
#if TRIM == 1
    base *= mix(0.42, 1.16, smoothstep(0.36, 0.80, dent));
#else
    base *= mix(vec3(0.80, 0.77, 0.73), vec3(1.04), smoothstep(0.30, 0.75, dent)); /* white cloth is never black in its folds */
#endif
    /* the batter's: a hem of gold at his sleeves and his neck, a band round each sock, a stripe down each leg; in meters, from where he was cast */
    vec4 c_ = vec4(abs(vRest.x), vRest.yz, 1.0); float g_;
#if TRIM == 1
    float down_ = dot(uTrim[0], c_), shin_ = dot(uTrim[1], c_), up_ = dot(uTrim[6], c_), z_ = dot(uTrim[7], c_);
    float neck_ = max(length(vec2(c_.x / 0.78, z_ + 0.012)) - 0.125, (0.354 - 0.38 * z_ + 3.6 * c_.x * c_.x - up_) * 0.9);
    g_ = max(min(0.012 - neck_, min(up_ - 0.18, 0.12 - down_)), max(min(up_ + 0.2, min(down_ - 0.212, c_.x - 0.23)), min(-0.2 - up_, 0.024 - abs(shin_ + 0.270))));
#else
    float low_ = smoothstep(0.02, -0.02, dot(uTrim[1], c_)), z_ = mix(dot(uTrim[2], c_), dot(uTrim[3], c_), low_), x_ = mix(dot(uTrim[4], c_), dot(uTrim[5], c_), low_);
    g_ = min(0.0085 - abs(z_ + 0.004), x_ - 0.02);
#endif
    gold_ = clamp(0.5 + g_ / max(fwidth(g_), 0.0006), 0.0, 1.0);
#endif
    float thread_ = 0.55 + 0.45 * sin((vRest.x + vRest.y + vRest.z) * 1500.0);
    base = mix(base, vec3(0.88, 0.55, 0.17) * mix(0.55, 1.0, dent) * mix(0.8, 1.05, thread_), gold_); metal = 0.80 * gold_; r = mix(r, 0.40, gold_); soft *= 1.0 - gold_; }
#endif
#ifdef WOOD
  /* carved from one log: rings that show as long grain along it, darker in the cuts, worn pale where it is held and hit */
  vec3 q_ = vRest * vec3(1.0, 1.0, 0.16);
  float ring_ = length(q_.xy + 0.10 * vec2(rough3(q_ * 3.0), rough3(q_ * 3.0 + 9.0)) + vec2(0.31, 0.12)) * 46.0, grain_ = abs(fract(ring_) - 0.5) * 2.0;
  float fine_ = rough3(vRest * vec3(190.0, 190.0, 11.0));
  base = mix(vec3(0.33, 0.185, 0.082), vec3(0.56, 0.36, 0.185), smoothstep(0.10, 0.85, grain_) * 0.65 + 0.35 * fine_) * uBase;
  base *= mix(0.30, 1.0, smoothstep(0.12, 0.80, dent * 0.6 + ao * 0.5));
  base = mix(base, vec3(0.66, 0.46, 0.27) * uBase, smoothstep(0.86, 1.10, ao * 0.75 + dent * 0.35 + (wear - 0.5) * 0.4) * 0.55);
  r = mix(0.62, 0.44, dent);
#endif
#ifdef SCALES
  /* old bronze gone green in the folds; every scale a little different, and lighter down the belly */
  base = mix(base, vec3(0.045, 0.092, 0.070), 0.42 * smoothstep(0.75, 0.30, ao * 0.6 + dent * 0.5));
  base *= 0.72 + 0.6 * vTone.z;
  /* small round scales on its legs, where the large ones end */
  if (vLimb > 0.01) { vec3 q_ = vRest * 50.0, i_ = floor(q_), f_ = fract(q_) - 0.5; float best_ = 9.0; vec3 to_ = vec3(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g_ = vec3(float(x), float(y), float(z)), o_ = g_ + 0.62 * (vec3(hash(i_ + g_), hash(i_ + g_ + 31.0), hash(i_ + g_ + 67.0)) - 0.5) - f_;
      float d_ = dot(o_, o_); if (d_ < best_) { best_ = d_; to_ = o_; } }
    float limb_ = vLimb * smoothstep(0.05, 0.30, dent), fold_ = smoothstep(0.12, 0.42, best_);
    to_ -= n * dot(to_, n); m = normalize(m - to_ * 0.48 * limb_); base *= 1.0 - 0.26 * fold_ * limb_; ao *= 1.0 - 0.20 * fold_ * limb_; }
  /* hide, not metal: horn and leather, with an old shine on what stands out */
  metal = 0.34 * smoothstep(0.45, 0.95, ao * 0.5 + dent * 0.5);
#endif
#ifdef THIN
  /* the skin between its fingers: dark over the bone, thin and warm between, with small vessels */
  { float bone_ = vTone.z, blot_ = rough3(vRest * vec3(5.0, 5.0, 5.0));
    base = mix(uBase * (0.62 + 0.75 * blot_), uDeep * (0.8 + 0.5 * rough3(vRest * 60.0)), bone_);
    float net_ = pow(1.0 - abs(rough3(vRest * vec3(13.0, 13.0, 1.0) + 2.0) * 2.0 - 1.0), 12.0);
    base = mix(base * 0.42, base, smoothstep(0.15, 0.85, dent)) * (1.0 - 0.45 * net_ * (1.0 - bone_));
    m = normalize(m + 0.10 * net_ * (1.0 - bone_) * n);
    metal = 0.0; r = mix(uRough.y, uRough.x, bone_) + 0.10 * (rough3(vRest * 45.0) - 0.5); }
#endif
#ifdef CHAR
  float coal_ = 0.0;
  { 
#if defined(CLOTH) && !defined(ROBE)
    vec3 q_ = vec3(vTone.z * 6.0, vTone.w * 3.0, 2.0); float reach_ = uChar.x * 1.45 - 0.55 * (1.0 - vTone.z);
#else
    vec3 q_ = vRest * 7.0; float reach_ = uChar.x * 1.30;
#endif
    float n_ = 0.10 + 0.80 * smoothstep(0.22, 0.78, rough3(q_)) * 0.75 + 0.25 * rough3(q_ * 5.0);
#if defined(CLOTH) && !defined(ROBE)
    /* its hem is gone, in bites */
    if (uChar.x > 0.0 && vTone.z > 1.0 - uChar.x * (0.10 + 0.24 * n_)) discard;
    coal_ = uChar.x * exp(-pow((vTone.z - 1.0 + uChar.x * (0.10 + 0.24 * n_)) / 0.030, 2.0));
#endif
    float black_ = smoothstep(n_ - 0.10, n_ + 0.12, reach_);
    vec3 ash_ = mix(vec3(0.0085, 0.0075, 0.0070), vec3(0.060, 0.055, 0.050), smoothstep(0.52, 0.80, rough3(vRest * 21.0)) * 0.8);
    base = mix(base, ash_, black_ * 0.965); metal *= 1.0 - 0.93 * black_; r = mix(r, 0.80, black_); soft *= 1.0 - black_;
    coal_ += exp(-pow((reach_ - n_ - 0.02) / 0.045, 2.0)) * step(0.01, uChar.x) + black_ * 0.70 * pow(1.0 - abs(rough3(vRest * 15.0 + 4.0) * 2.0 - 1.0), 38.0); }
#endif
  r = clamp(r, 0.09, 1.0);
  vec3 plain_ = base * (1.0 - metal);
  f0 = mix(f0, base, metal);
  /* under the water the light wavers */
  float wet = 0.0, through = 0.0;
  if (uWater > 0.5 && vAt.y < 1.135 && vAt.z < 1.09 && max(abs(vAt.x), vAt.z < 0.63 ? length(vec2(vAt.x, vAt.z - 0.63)) : 0.0) < 0.394) {
    wet = 1.0;
    through = (1.075 - vAt.z) * 1.15 + 0.05;
  }
  vec3 c = vec3(0.0);
  float shut = unshaded(vBay, n);
  float open_ = mix(ao, 1.0, 0.25);
  vec3 l = uLamp - vBay;
  float d2 = dot(l, l);
  l = normalize(l);
  vec3 key = mix(vec3(46.0, 34.0, 21.0), vec3(38.0, 34.0, 28.0), uDay) / d2 * mix(uKey, 1.0, uDay);
  if (wet > 0.5) {
    float w = pow(1.0 - abs(sin(vAt.x * 26.0 + sin(vAt.z * 21.0 + uTime * 0.9) * 1.6 + uTime * 0.6) * sin(vAt.z * 23.0 + vAt.y * 9.0 + sin(vAt.x * 17.0 - uTime * 0.7) * 1.7)), 5.0);
    key *= 0.10 + 0.55 * w;
    shut = 1.0;
  }
  c += lit(m, v, l, key * shut * open_, plain_, f0, r, soft);
  /* a cool edge from the far side of the hall, a low warm one from the other */
  vec3 e = vec3(-3.2, 3.4, 1.0) - vAt;
  c += lit(m, v, normalize(e), mix(vec3(5.5, 8.0, 13.0), vec3(12.0, 13.0, 14.5), uDay) / dot(e, e) * 1.25 * open_, plain_, f0, r, soft) * (1.0 - wet * 0.9);
  e = vec3(3.4, 2.1, 3.2) - vAt;
  c += lit(m, v, normalize(e), mix(vec3(7.0, 4.6, 2.6), vec3(8.0, 7.2, 6.2), uDay) / dot(e, e) * 1.2 * open_, plain_, f0, r, soft) * (1.0 - wet * 0.9);
  /* the hall itself: all round for plain stone, mirrored in the metal */
  vec3 back = reflect(-v, m);
  float nv = max(dot(m, v), 0.0);
  vec3 f = f0 + (max(vec3(1.0 - r), f0) - f0) * pow(1.0 - nv, 5.0);
  float calm = mix(1.0, 0.22, wet);
  c += plain_ * see(normalize(m + vec3(0.0, 0.25, 0.3)), 0.92) * ao * calm * 0.95;
  c += f * see(back, r) * clamp(ao * 1.25, 0.0, 1.0) * mix(1.0, dent, 0.4) * calm;
  c *= uDim;
  if (uPaneSky.z > 0.0) c += paneOn(vBay, m, v, plain_, f0, r, ao);
#ifdef THIN
  /* skin stretched so thin that light comes through it, red as an ear against the sun */
  { float vein_ = pow(1.0 - abs(rough3(vRest * vec3(9.0, 9.0, 16.0)) * 2.0 - 1.0), 8.0);
    float bone_ = 1.0 - vTone.z; bone_ *= bone_;
    vec3 thru_ = mix(vec3(0.34, 0.060, 0.024), vec3(0.62, 0.25, 0.085), smoothstep(0.35, 0.75, rough3(vRest * 3.2 + 5.0))) * (1.0 - 0.45 * vein_) * mix(0.30, 1.0, smoothstep(0.15, 0.85, dent)) * bone_;
    /* the hall's lamp behind it as well */
    c += thru_ * key * shut * max(0.0, -dot(m, l)) * 0.16;
    vec3 s_ = uPaneAt - vBay; float ds = dot(s_, s_) + 0.25; s_ /= sqrt(ds);
    c += thru_ * (uPaneSun * max(0.0, -dot(m, s_)) * 0.42 / ds + uPaneSky * 0.16);
    s_ = uGlowAt - vAt; ds = dot(s_, s_) + 0.10; s_ /= sqrt(ds);
    c += thru_ * uGlowIs * max(0.0, -dot(m, s_)) * 0.40 / ds; }
#endif
#ifdef EYES
  { vec3 o_ = vec3(abs(vRest.x), vRest.yz) - vec3(0.0735, 0.076, uEyes.w), q_ = o_ / vec3(0.0265, 0.0265, 0.0325);
    float in_ = smoothstep(1.06, 0.98, length(q_));
    if (in_ > 0.0 && uEyes.x > 0.001) {
      float lid = smoothstep(uEyes.x * 1.05, uEyes.x * 1.05 - 0.10, abs(q_.y + 0.15 * q_.z)) * in_;
      vec2 g_ = q_.zy; float rad = length(g_ * vec2(1.0, 1.0)), slit = smoothstep(uEyes.z, uEyes.z + 0.09, abs(g_.x) / max(0.15, 1.0 - abs(g_.y) * 0.95));
      float ray = 0.65 + 0.7 * rough3(vec3(atan(g_.y, g_.x) * 5.0, rad * 2.0, 1.0));
      vec3 iris = mix(vec3(1.0, 0.60, 0.07), vec3(0.95, 0.17, 0.015), smoothstep(0.20, 0.85, rad)) * ray * slit * smoothstep(1.0, 0.80, rad);
      vec3 wet_ = see(reflect(-v, n), 0.03) * 0.10;
      c = mix(c, iris * uEyes.y + wet_, lid);
    } }
#endif
#ifdef MIRROR
  { vec3 s_ = normalize(uSpark - vAt); float d_ = max(0.0, dot(reflect(-v, m), s_));
    c += uSparkIs * (pow(d_, 900.0) + 0.10 * pow(d_, 60.0)); }
#endif
  /* the gold's own light */
  vec3 g = glowOn(vAt, m);
  vec3 to = normalize(uGlowAt - vAt);
  c += g * (plain_ / 3.1416 * mix(0.5, 1.0, ao) + f0 * pow(max(dot(reflect(-v, m), to), 0.0), mix(26.0, 5.0, r)) * 0.55 + f0 * 0.10 * ao);
  g = glowOn2(vAt, m);
  c += g * (plain_ / 3.1416 * mix(0.5, 1.0, ao) + f0 * pow(max(dot(reflect(-v, m), normalize(uGlowAt2 - vAt)), 0.0), mix(26.0, 5.0, r)) * 0.55 + f0 * 0.10 * ao);
#ifdef CHAR
  c += coal_ * uChar.y * (0.55 + 0.45 * sin(uTime * 7.0 + rough3(vRest * 9.0) * 30.0)) * vec3(1.0, 0.26, 0.035) * mix(1.5, 1.1, uDay);
#endif
#ifdef THROUGH
  if (vDeep > 0.0) {
    /* in the painting it stands in the painting's own weather: dark against the light, its edges burning, then lost in the haze */
    vec3 s_ = normalize(vec3(uPaneAt.xy - vBay.xy, -0.55)), sky_ = mix(vec3(0.070, 0.105, 0.180), vec3(0.80, 0.64, 0.48), uDay) * mix(1.0, 0.42, uStorm);
    float to_ = max(0.0, dot(m, s_)), rim_ = pow(1.0 - nv, 3.0);
    vec3 own_ = mix(base * 1.5, vec3(0.05), 0.3) * sky_ * (0.40 + 0.6 * max(0.0, m.y * 0.5 + 0.5)) + uPaneSun * (base * to_ * 0.8 + rim_ * to_ * 0.35);
#ifdef THIN
    own_ += uPaneSun * vec3(0.60, 0.22, 0.07) * max(0.0, -dot(m, s_)) * (1.0 - vTone.z) * 0.9;
#endif
    own_ = mix(sky_ * mix(vec3(0.72, 0.75, 0.86), vec3(1.10, 1.0, 0.92), uDay), own_, 0.30 + 0.70 * exp(-vDeep / HAZE));
    c = mix(c, own_, smoothstep(0.0, 1.6, vDeep));
  }
#endif
#ifdef ROCK
  if (uTrail > 0.0) {
    /* the way he has come keeps a little of the light */
    float off = vRest.x - (-0.50 + 0.17 * (vRest.y - 1.0) + 0.055 * sin((vRest.y - 1.0) * 6.0));
    float vein = pow(1.0 - abs(rough3(vRest * vec3(17.0, 13.0, 17.0)) * 2.0 - 1.0), 9.0);
    float on_ = smoothstep(uTrail + 0.03, uTrail - 0.05, vRest.y) * smoothstep(0.66, 0.90, vRest.y) * exp(-off * off / 0.011);
    c += on_ * (vein * 1.5 + 0.05) * vec3(1.0, 0.52, 0.14) * mix(1.0, 0.75, uDay);
  }
#endif
#ifdef BARK
  /* what it drank runs through it as gold, deep in the furrows */
  float wave_ = exp(-pow((vBorn - uPulse.x) / 0.16, 2.0)) + 0.16 * step(vBorn, uPulse.x);
  float vein_ = pow(1.0 - abs(rough3(vRest * vec3(34.0, 13.0, 34.0)) * 2.0 - 1.0), 7.0);
  c += uPulse.y * wave_ * (vein_ * 1.5 + 0.9 * furrow * old_ + 0.10 * (1.0 - uDay)) * vec3(1.0, 0.50, 0.10) * mix(1.5, 0.70, uDay);
#endif
  if (uEmber > 0.0) c += uEmber * vec3(1.0, 0.40, 0.055) * mix(0.25, 1.0, smoothstep(0.2, 0.9, dent)) * (0.12 + 0.95 * pow(nv, 2.2)) * (0.72 + 0.56 * rough3(vRest * 9.0)) * (1.0 - 0.96 * smoothstep(0.1, 0.5, vTone.z));
  if (wet > 0.5) {
    vec3 deep = mix(vec3(0.012, 0.030, 0.036), vec3(0.040, 0.098, 0.100), uDay) * (0.45 + 0.75 * smoothstep(0.35, 1.13, vAt.y));
    float glow = 1.0 / (dot(vAt - uGlowAt, vAt - uGlowAt) * 9.0 + 0.35);
    deep += uGlowIs * 0.035 * glow * step(uGlowAt.y, 1.2);
    c = mix(deep, c, exp(-through * mix(vec3(1.9, 1.05, 1.0), vec3(1.6, 0.8, 0.75), uDay)));
  }
${GLOWING}
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

/** Everything a sculpture's paint knows, for things that are painted their own way (water, glass, leaves). */
export const PRE = FRAG.slice(0, FRAG.indexOf("void main() {"));

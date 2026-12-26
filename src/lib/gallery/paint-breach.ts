/* How the clouds and the dust on the way through the roof are painted (breach.ts). */
import { FILM } from "./paint";

export const CLOUD_VERT = /* glsl */ `
varying vec3 vWay;
void main() {
  mat4 P = projectionMatrix;
  vWay = transpose(mat3(viewMatrix)) * vec3((position.x + P[2][0]) / P[0][0], (position.y + P[2][1]) / P[1][1], -1.0);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

/** Seen from above: flat layers of cloud with some depth, walked through a few steps at a time and lit from one side. */
export const CLOUD_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uNoise;
uniform vec3 uEye;
uniform float uDay;
varying vec3 vWay;
${FILM}
/* where between two steps to begin: evenly spread among neighbors, so that it does not sparkle (Jimenez) */
float even(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
/* the flat noise read as a solid one: two slices of it, one over the other */
float puffs(vec3 p, float size) {
  p /= size;
  float i = floor(p.y), f = p.y - i;
  vec2 q = p.xz / 8.0;
  return mix(texture2D(uNoise, q + i * vec2(0.371, 0.173)).r, texture2D(uNoise, q + (i + 1.0) * vec2(0.371, 0.173)).r, f * f * (3.0 - 2.0 * f));
}
/* how thick the cloud is at a point of a layer from lo to hi: a flat foot and heaped tops, with gaps between the heaps */
float thick(vec3 p, float lo, float hi, float cover, float wide, bool near) {
  float h = (p.y - lo) / (hi - lo);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec2 q = p.xz / wide + vec2(lo * 0.013, 0.31);
  float big = (texture2D(uNoise, q).r - 0.48) * 2.6 + 0.5;
  /* the light's way through it needs no more than its shape */
  float fine = near ? puffs(p, wide * 0.030) * 0.62 + puffs(p, wide * 0.0085) * 0.38 : texture2D(uNoise, q * 4.2).r;
  float top = clamp((big - 1.0 + cover) * 2.4, 0.0, 1.0);
  return clamp((top - h * 0.85 - (fine - 0.3) * 0.75 * (0.25 + h)) * 4.0, 0.0, 1.0) * smoothstep(0.0, 0.12, h);
}
/* adds one layer to what is in front of it: rgb and how much still shines through */
void layer(inout vec4 seen, vec3 way, float lo, float hi, float cover, float wide, float solid_, vec3 lit, vec3 dim) {
  float a = (hi - uEye.y) / way.y, b = (lo - uEye.y) / way.y;
  float from = max(0.0, min(a, b)), to = max(a, b);
  if (to <= from) return;
  float step_ = (to - from) / float(STEPS), t = from + step_ * even(gl_FragCoord.xy);
  vec3 sun = normalize(vec3(0.72, 0.42, 0.5)) * (hi - lo);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = uEye + way * t;
    float d = thick(p, lo, hi, cover, wide, true);
    if (d > 0.01) {
      float shade = thick(p + sun * 0.3, lo, hi, cover, wide, false) + thick(p + sun * 0.9, lo, hi, cover, wide, false);
      float h = (p.y - lo) / (hi - lo);
      float bright = exp(-1.9 * shade) * (0.6 + 0.4 * h) + 0.16 * h;
      float gone = exp(-d * step_ * length(way) * solid_);
      seen.rgb += seen.a * (1.0 - gone) * mix(dim, lit, min(1.0, bright));
      seen.a *= gone;
    }
    t += step_;
    if (seen.a < 0.02) break;
  }
}
void main() {
  vec3 lit = mix(vec3(0.17, 0.22, 0.40), vec3(1.25, 1.12, 0.98), uDay);
  vec3 dim = mix(vec3(0.022, 0.034, 0.085), vec3(0.30, 0.41, 0.62), uDay);
  vec3 deep = mix(vec3(0.008, 0.014, 0.042), vec3(0.075, 0.20, 0.44), uDay);
  vec4 seen = vec4(0.0, 0.0, 0.0, 1.0);
  vec3 way = vWay;
  way.y = min(way.y, -0.02);
#ifdef OVER
  layer(seen, way, 52.0, 60.0, 0.50, 120.0, 0.45, lit, dim);
  layer(seen, way, 21.0, 28.0, 0.42, 90.0, 0.45, lit, dim);
  float a = 1.0 - seen.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(film(seen.rgb / a), a);
#else
  layer(seen, way, -13.0, -3.0, 0.70, 150.0, 0.55, lit, dim);
  gl_FragColor = vec4(film(seen.rgb + seen.a * deep) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
#endif
}
`.replaceAll("STEPS", "12");

/** Dust: first a ring of it round the hole, then one that rolls out over the floor from the feet. */
export const DUST_VERT = /* glsl */ `
attribute vec4 own;
uniform float uBlow, uFloor;
varying vec2 vUv;
varying vec3 vHow;
void main() {
  bool low = own.w > 0.58;
  float age = low ? uFloor : uBlow, a = own.x * 6.2832, slow = 1.0 - exp(-2.6 * age);
  vec3 at;
  float size;
  if (low) {
    at = vec3(cos(a), 0.0, sin(a)) * (0.45 + (1.4 + 1.6 * own.y) * slow);
    at.y = 0.10 + 0.40 * own.z * slow;
    size = 0.30 + 0.75 * slow;
    vHow.x = 0.42 * exp(-2.6 * age) * clamp(1.0 - age / 0.7, 0.0, 1.0);
  } else {
    at = vec3(cos(a), 0.0, sin(a)) * (0.35 + 1.1 * own.y + 0.8 * slow);
    at.y = 4.35 + (0.5 - 2.1 * own.z) * slow;
    size = 0.45 + 1.15 * slow;
    vHow.x = 0.62 * exp(-2.0 * age) * clamp(1.0 - age / 1.2, 0.0, 1.0);
  }
  vec4 eye = modelViewMatrix * vec4(at, 1.0);
  /* what is right before the eyes thins out */
  vHow.x *= age < 0.0 ? 0.0 : smoothstep(0.25, 1.1, -eye.z);
  vHow.yz = own.yz;
  vUv = position.xy;
  float c = cos(own.z * 6.0 + age * (own.y - 0.5)), s = sin(own.z * 6.0 + age * (own.y - 0.5));
  eye.xy += mat2(c, s, -s, c) * position.xy * (vHow.x > 0.0 ? size : 0.0);
  gl_Position = projectionMatrix * eye;
}
`;
export const DUST_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uNoise;
uniform float uDay, uRaw;
varying vec2 vUv;
varying vec3 vHow;
${FILM}
void main() {
  float r = length(vUv);
  float n = texture2D(uNoise, vUv * 0.17 + vHow.yz).r * 0.65 + texture2D(uNoise, vUv * 0.55 + vHow.zy).r * 0.35;
  float a = vHow.x * smoothstep(1.0, 0.1, r + (n - 0.5) * 1.3);
  if (a < 0.004 || uRaw > 0.5) discard;
  vec3 c = mix(vec3(0.085, 0.082, 0.095), vec3(0.86, 0.79, 0.69), uDay) * (0.72 + 0.6 * n);
  gl_FragColor = vec4(film(c), a);
}
`;

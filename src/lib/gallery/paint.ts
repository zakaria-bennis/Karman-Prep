/*
 * How the museum's hall is painted. Its color, light and relief and the shine of its gold were worked out once in Blender
 * with real materials (scripts/dev/museum/bake.py) and are looked up here. Added live: the hall's picture in the polished
 * floor, the shadow of what stands before the wall, and the light that comes out of a sculpture or its painting
 * (works/paint.js has the sculptures themselves).
 */

import { SLAB } from "./plan";

/** Light is kept as the square root of itself over this (LIGHT in scripts/dev/museum/pack.py). */
const LIGHT = { day: 3, dusk: 1.5 };

export const VERT = /* glsl */ `
attribute vec2 light;
uniform vec3 uMid, uHalf;
uniform float uRound;
varying vec2 vLight;
varying vec3 vAt, vWorld;
void main() {
  vec3 at = position * uHalf + uMid;
  vAt = at;
#ifdef SLAB
  /* the round wall unrolled: the page above ends in a straight line */
  at = vec3(atan(at.x, uRound - at.z) * uRound, at.y, uRound - length(vec2(at.x, uRound - at.z)));
#endif
  vLight = light;
  vec4 world = modelMatrix * vec4(at, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Blender's own film curve (AgX: Troy Sobotka; the short form by Benjamin Wrensch, MIT), a little firmer. */
export const FILM = /* glsl */ `
vec3 film(vec3 c) {
  c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772,
           0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * max(c, 1e-6);
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + 0.4298 * a + 0.1191 * c - 0.00232;
  /* the "Medium High Contrast" look */
  c = clamp((c - 0.435) * 1.2 + 0.435, 0.0, 1.0);
  return mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417,
              -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c;
}
float grainy(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

/** The lower side of the floor above: plain wood in its own shade. */
export const UNDER_VERT = /* glsl */ `
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const UNDER_FRAG = /* glsl */ `
precision highp float;
uniform float uDay;
void main() { gl_FragColor = vec4(mix(vec3(0.150, 0.075, 0.042), vec3(0.560, 0.468, 0.350), uDay), 1.0); }
`;

export const FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uRaw;
uniform sampler2D uLitDay, uLitDusk;
varying vec2 vLight;
varying vec3 vAt, vWorld;
${FILM}
vec3 open(vec3 c, float most) { return c * c * most; }
/* what the sculpture in this bay does to the light of the hall around it, and what comes out of its painting */
uniform float uGlowHere, uDim, uWell;
uniform vec3 uGlowAt, uGlowIs, uGlowAt2, uGlowIs2, uPaneAt, uPaneSun, uPaneSky;
uniform vec4 uFit;
/* it falls on the frame, on the wall close by and on the floor; the wall with the words stays as it is */
vec3 fromPane(vec3 p) {
  vec2 off = abs(p.xy - vec2(-0.006, 2.057)) - vec2(1.035, 0.9375), o = p.xy - uPaneAt.xy;
  float far = length(vec3(max(off, 0.0), max(p.z - 0.12, 0.0) * 0.8));
  return (uPaneSky * 0.30 + uPaneSun * 0.50 / (0.45 + 1.9 * dot(o, o))) * mix(2.3, 1.5, uDay) * exp(-far * 2.5) * smoothstep(1.34, 1.10, p.x);
}
/* a glow inside something hollow only gets out at its top and its front */
float seesGlow(vec3 p) {
  if (uWell < 0.5) return 1.0;
  float rim = 1.30, k = clamp((rim - uGlowAt.y) / max(p.y - uGlowAt.y, 1e-3), 0.0, 1.0);
  float low = smoothstep(rim + 0.35, rim - 0.45, p.y), up_ = smoothstep(rim, rim + 0.3, uGlowAt.y);
  if (p.z > 1.2) return 0.35 + 0.4 * up_;
  vec2 q = mix(uGlowAt.xz, p.xz, k);
  float r = q.y < 0.63 ? length(vec2(q.x, q.y - 0.63)) : abs(q.x);
  return mix(1.0 - smoothstep(0.26, 0.46, r), 1.0 - 0.85 * low, smoothstep(rim - 0.12, rim + 0.10, uGlowAt.y)) * (p.y < rim ? up_ : 1.0);
}
float shine(vec3 from, vec3 at) { return 1.0 / (dot(from - at, from - at) + 0.25); }
vec3 lively(vec3 c) {
  if (uGlowHere < 0.01) return c;
  /* as it comes out of its frame, its light comes with it */
  float here = min(uGlowHere * 1.25, 1.0);
  vec3 at = (vAt - uFit.xyz) / uFit.w, was = c;
  c *= mix(1.0, uDim, here * smoothstep(-2.45, -1.25, vAt.x) * smoothstep(1.36, 1.02, vAt.x));
  c += (was + 0.02) * (uGlowIs * seesGlow(at) * shine(uGlowAt, at) + uGlowIs2 * shine(uGlowAt2, at)) * uGlowHere
    * smoothstep(-1.40, -0.60, vAt.x) * smoothstep(3.60, 2.50, vAt.x);
  if (uPaneSky.z > 0.0) c += c * fromPane(vAt) * here;
  return c;
}
uniform vec3 uEye;
/* the open ceiling round a visitor who falls in: the way they look, and how far ahead its edge is (0: closed) */
uniform vec3 uHole;
#ifdef SLAB
uniform vec2 uStrip;
#endif
/* the lamp over the exhibit, and what moves in front of it */
uniform highp sampler2D uCast;
uniform mat4 uCastFrom;
uniform vec3 uLamp;
uniform float uCasts;
float unshaded(vec3 p) {
  if (uCasts < 0.01) return 1.0;
  vec4 q = uCastFrom * vec4(p, 1.0);
  vec2 at = q.xy / q.w * 0.5 + 0.5;
  if (q.w <= 0.0 || any(lessThan(at, vec2(0.01))) || any(greaterThan(at, vec2(0.99)))) return 1.0;
  float d = length(uLamp - p) - 0.02, turn_ = grainy(gl_FragCoord.xy) * 6.2832;
  float near = 0.0, found = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 2.4 + turn_, r = sqrt((float(i) + 0.5) / 8.0) * 0.014;
    float c = texture2D(uCast, at + r * vec2(cos(a), sin(a))).r;
    if (c < d) { near += c; found += 1.0; }
  }
  if (found < 0.5) return 1.0;
  /* the farther from what is in the way, the softer its edge */
  float soft = clamp((d - near / found) * 0.02, 0.0012, 0.014), clear_ = 0.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.4 + turn_, r = sqrt((float(i) + 0.5) / 16.0) * soft;
    clear_ += step(d, texture2D(uCast, at + r * vec2(cos(a), sin(a))).r);
  }
  return 1.0 - uCasts * (1.0 - clear_ / 16.0);
}
#ifdef FLOOR
uniform sampler2D uMirror;
uniform vec2 uSize;
#endif

void main() {
#ifdef SLAB
  if (vAt.y < uStrip.x || vAt.y > uStrip.y) discard;
#else
  if (vWorld.y > ${SLAB.under} && dot(vWorld.xz - uEye.xz, uHole.xy) < uHole.z) discard;
#endif
#ifdef FLOOR
  /* the floor is not in its own picture (uRaw 1), but it is in what the metal mirrors (2) */
  if (uRaw > 0.5 && uRaw < 1.5) discard;
#endif
  vec3 c = vec3(0.0);
  if (uDay > 0.004) c += uDay * open(texture2D(uLitDay, vLight).rgb, ${LIGHT.day.toFixed(1)});
  if (uDay < 0.996) c += (1.0 - uDay) * open(texture2D(uLitDusk, vLight).rgb, ${LIGHT.dusk.toFixed(1)});
  c = lively(c) * unshaded(vAt);
#ifdef FLOOR
  /* waxed wood: the hall stands in it, softly, and more so toward the far end */
  vec3 eye = uEye - vWorld;
  float far = length(eye), facing = eye.y / far;
  float edge = 0.03 + 0.62 * pow(1.0 - facing, 4.0);
  vec2 q = gl_FragCoord.xy / uSize;
  vec3 seen = vec3(0.0);
  for (int i = 0; i < 5; i++) seen += textureLod(uMirror, q + vec2(0.0, (float(i) - 2.0) * 0.011), 2.4).rgb;
  c = c * (1.0 - edge * 0.5) + edge * seen / 5.0;
#endif
  /* the picture in the floor keeps plain light */
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

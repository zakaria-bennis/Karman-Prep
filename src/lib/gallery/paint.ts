/*
 * How the museum is painted. Everything a visitor sees, the color, the light, the relief and the shine of the gold,
 * was worked out once in Blender with real materials (scripts/dev/museum/bake.py) and is looked up here. Three things
 * are added live: the hall's picture in the polished floor, the shadow of what moves, and the lines the pens draw.
 */

import { UNDER } from "./plan";

/** Light is kept as the square root of itself over this (LIGHT in scripts/dev/museum/pack.py). */
const LIGHT = { day: 3, dusk: 1.5 };

/** The most parts any exhibit has, times three points each, is the width of a track. */
export const VERT = /* glsl */ `
attribute vec2 light;
uniform vec3 uMid, uHalf;
varying vec2 vLight;
varying vec3 vAt, vWorld;
#ifdef MOVES
attribute vec2 part;
uniform highp sampler2D uPoses;
uniform float uFrame;
varying float vGrown;
#ifdef GRAIN
varying vec3 vOwn;
varying float vKind;
#endif
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
void main() {
  vec3 at = position * uHalf + uMid;
#ifdef MOVES
  int m = int(part.x + 0.5) * 3, f = int(uFrame);
  float t = uFrame - float(f);
  vec4 a = texelFetch(uPoses, ivec2(m, f), 0), b = texelFetch(uPoses, ivec2(m, f + 1), 0);
  /* what is not there yet does not swell up from nothing: it waits for its frame */
  vec4 to = a.w == 0.0 || b.w == 0.0 ? a : mix(a, b, t);
  vec4 q = normalize(mix(texelFetch(uPoses, ivec2(m + 1, f), 0), texelFetch(uPoses, ivec2(m + 1, f + 1), 0), t));
#ifdef GRAIN
  vOwn = at;
  vKind = part.y;
#endif
  at = turn(q, at * to.w) + to.xyz;
  vGrown = part.y / 255.0 - mix(texelFetch(uPoses, ivec2(m + 2, f), 0).x, texelFetch(uPoses, ivec2(m + 2, f + 1), 0).x, t);
#endif
  vAt = at;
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

export const FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uRaw;
uniform sampler2D uLitDay, uLitDusk;
varying vec2 vLight;
varying vec3 vAt, vWorld;
${FILM}
vec3 open(vec3 c, float most) { return c * c * most; }
#ifdef MOVES
varying float vGrown;
#endif
#ifdef GRAIN
/* what the pieces of the ceiling are made of, close up: wood along its length, plaster, copper */
uniform sampler2D uGrain;
varying vec3 vOwn;
varying float vKind;
float grain() {
  vec2 q = vec2(vOwn.x * 0.9, vOwn.y + vOwn.z);
  if (vKind < 1.5) return texture2D(uGrain, q.yx * vec2(1.7, 0.9)).r * 2.0;
  if (vKind < 2.5) return texture2D(uGrain, q * 1.3).g * 2.0;
  return vKind < 3.5 ? texture2D(uGrain, q * 0.9).b * 2.0 : 1.0;
}
#endif
#ifdef HALL
/* what the exhibit in this bay does to the light on its wall and floor */
uniform sampler2D uShadeDay, uShadeDusk;
vec3 shade(vec3 at) {
  vec2 q = vec2(at.x / 2.7 + 0.5, at.y > 0.02 ? 1.0 - (at.y + 1.62) / 4.86 : 1.0 - (1.62 - at.z) / 4.86);
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec3(1.0);
  vec3 s = mix(open(texture2D(uShadeDusk, q).rgb, 4.0), open(texture2D(uShadeDay, q).rgb, 4.0), uDay);
  float edge = smoothstep(0.0, 0.12, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
  return mix(vec3(1.0), s, edge);
}
#endif
#ifndef MOVES
uniform vec3 uEye;
/* the hole in the ceiling: where its middle is, how wide it is (0: closed), and which way the wall is */
uniform vec4 uHole;
/* seen from above, the roof stands where the ceiling was */
uniform float uAbove;
bool torn(float off) {
  vec2 q = vWorld.xz - uHole.xy;
  float a = atan(q.y, q.x);
  return length(q) < uHole.z + off + 0.07 * sin(a * 7.0) + 0.05 * sin(a * 13.0 + 1.0);
}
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
#endif
#ifdef FLOOR
uniform sampler2D uMirror;
uniform vec2 uSize;
/* the shadow the rubble lays on the floor */
uniform sampler2D uUnder;
uniform float uSettled;
#endif

void main() {
#ifdef MOVES
  if (vGrown > 0.0) discard;
#endif
#ifdef HALL
  if (uHole.z > 0.0 && vAt.y > ${UNDER} && (uAbove > 0.5 || torn(0.0))) discard;
  /* and the top of the wall, which is higher than the gutter, stays under the roof's slope */
  if (uHole.z > 0.0 && uAbove > 0.5 && vAt.y > 3.6 + 0.27 * max(0.0, 16.3 - length(vWorld.xz))) discard;
#endif
#ifdef FLOOR
  /* the floor is not in its own picture */
  if (uRaw > 0.5) discard;
#endif
  vec3 c = vec3(0.0);
  if (uDay > 0.004) c += uDay * open(texture2D(uLitDay, vLight).rgb, ${LIGHT.day.toFixed(1)});
  if (uDay < 0.996) c += (1.0 - uDay) * open(texture2D(uLitDusk, vLight).rgb, ${LIGHT.dusk.toFixed(1)});
#ifdef GRAIN
  c *= grain();
#endif
#ifdef HALL
  c *= shade(vAt);
#endif
#ifndef MOVES
  c *= unshaded(vAt);
#endif
#ifdef ROOF
  if (uHole.z > 0.0 && vAt.y > 2.0 && torn(-0.12)) discard;
  /* its walls stand in the clouds */
  c = mix(c, mix(vec3(0.06, 0.08, 0.16), vec3(0.95, 1.0, 1.1), uDay), smoothstep(1.0, -9.0, vAt.y));
#endif
#ifdef FLOOR
  if (uSettled > 0.0) {
    vec2 q = vWorld.xz - uHole.xy;
    float a = uHole.w;
    q = vec2(cos(a) * q.x + sin(a) * q.y, cos(a) * q.y - sin(a) * q.x) / 6.4 + 0.5;
    if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) c *= 1.0 - uSettled * texture2D(uUnder, q).r;
  }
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

/** How far each moving part is from the lamp, for the shadow it throws. */
export const CAST_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uLamp;
varying vec3 vAt;
varying float vGrown;
void main() {
  if (vGrown > 0.0) discard;
  gl_FragColor = vec4(length(uLamp - vAt), 0.0, 0.0, 1.0);
}
`;

/** Ink on paper: red is how dark a line is, green when it is drawn. */
export const INK_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = vec2(uv.x, 1.0 - uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const INK_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uInk;
uniform float uClock, uDay;
varying vec2 vUv;
void main() {
  vec2 ink = texture2D(uInk, vUv).rg;
  float a = ink.r * step(ink.g, uClock);
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.06, 0.055, 0.07), vec3(0.13, 0.14, 0.19), uDay), a * 0.93);
}
`;

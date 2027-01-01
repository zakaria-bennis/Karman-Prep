/* Where every point of a sculpture stands: bent by its bones, grown, blown by the wind, cracked apart, or still inside the painting. */

export const VERT = /* glsl */ `
attribute vec4 tone;
#ifdef CARRIES
attribute vec3 carry; /* what goes with it, however it is bent */
#endif
varying vec3 vAt, vRest, vN, vWorld;
varying vec4 vTone;
uniform mat4 uMove;
uniform vec4 uFit;
varying vec3 vBay;
#ifdef SKIN
attribute vec4 bones, weights;
#ifndef BONES
#define BONES 48
#endif
uniform vec4 uBones[BONES];
#endif
#ifdef SLIM
attribute vec3 slim;
attribute vec4 lean; /* where the point would be if he were thin, and which way it would face */
uniform float uFull[BONES / 3]; /* for each bone, how thin: below nought is stronger than he was cast */
#endif
#ifdef SOFT
/* how it gives as it moves: folds of cloth, muscles that swell; SOFT shapes at a time, each in two pictures (shapes.ts) */
uniform sampler2D tSoft;
uniform vec4 uSoft[SOFT * 2];
uniform int uPick[SOFT]; /* which ones */
uniform int uRows;
#endif
#if defined(GROW) || defined(LEAF)
/* the wind: the higher and the farther out, the more it gives; a branch and its leaves give alike */
uniform float uGrow, uTime, uGust;
vec3 swayed(vec3 c) {
  float h = max(0.0, c.y - 0.95), far = h * h * 0.6 + h * 0.10 * length(c.xz - vec2(0.13, 0.64));
  return c + far * (0.007 + 0.030 * uGust) * vec3(sin(uTime * 1.25 + c.y * 1.7 + c.z * 2.0) + 0.5 * sin(uTime * 2.9 + c.x * 6.0), 0.45 * sin(uTime * 2.1 + c.x * 5.0), sin(uTime * 1.6 + c.x * 2.4 + 1.0));
}
#endif
#ifdef PART
/* the rock, cut along its cracks: every piece leaves the seed its own way, its top more than its foot */
uniform vec4 uParts[6];
uniform int uPiece;
vec3 parted(vec3 p) {
  vec2 q = p.xz - vec2(0.13, 0.64);
  int k = uPiece;
  if (k < 0) {
    float a = degrees(atan(q.x, q.y));
    k = a >= -31.0 && a < 9.0 ? 0 : a >= 9.0 && a < 47.0 ? 1 : a >= 47.0 && a < 112.0 ? 2 : a >= 112.0 || a < -155.0 ? 3 : a < -78.0 ? 4 : 5;
  }
  float up_ = clamp(p.y / 0.62, 0.0, 1.0);
  return p + vec3(uParts[k].x, uParts[k].z, uParts[k].y) * mix(0.35, 1.0, up_) * (uPiece < 0 ? smoothstep(0.02, 0.12, length(q)) : 1.0);
}
#endif
#ifdef GROW
attribute vec4 heart;
varying float vBorn, vThick;
#endif
#ifdef LEAF
attribute vec4 at, way, face, more; /* where, when it opens; which way it points, how thick its twig; which way it looks, how big; when it falls, chance, when its twig was born (or how much of the drought it has felt), how open to the light */
uniform float uDry;
varying vec4 vLeaf;
#endif
#ifdef THROUGH
/* what is behind the wall is inside the painting: painted where it would be seen from the place the painting is drawn for */
uniform vec3 uPainter;
varying float vDeep;
#endif
#ifdef SCALES
varying float vLimb;
#endif
void main() {
#ifdef LEAF
  vec3 at_leaf, n;
  vRest = position;
#else
  vec4 at = vec4(position, 1.0);
#ifdef SCALES
  vLimb = 0.0;
  for (int i = 0; i < 4; i++) vLimb += step(34.5, bones[i]) * weights[i] / 255.0;
#endif
  vec3 n = normal;
#ifdef CARRIES
  vRest = carry;
#else
  vRest = position;
#endif
#endif
#ifdef LEAF
  float dry_ = uDry * more.z, open_ = smoothstep(0.0, uGrow > 0.5 ? 0.030 : 0.055, uGrow - at.w), falls = smoothstep(0.0, 0.05, uGrow - more.x), k_ = clamp((uGrow - more.z) / max(1.0 - more.z, 0.001), 0.0, 1.0);
  float size = face.w * (open_ * (0.55 + 0.45 * smoothstep(0.0, 0.16, uGrow - at.w))) * (1.0 - falls);
  vec3 y_ = normalize(way.xyz + vec3(0.0, 1.1, 0.0) * (1.0 - open_) - vec3(0.0, 0.55, 0.0) * dry_ * more.y), f_ = face.xyz;
  vec3 x_ = normalize(cross(y_, f_));
  f_ = cross(x_, y_);
  float turn_ = sin(uTime * (2.2 + 2.3 * more.y) + more.y * 40.0) * (0.09 + 0.42 * uGust) * (1.0 - 0.8 * dry_);
  f_ = normalize(f_ + x_ * turn_);
  x_ = cross(y_, f_);
  /* dried, it is narrow, and rolled in from its edges and its tip */
  float cup = mix(0.9, 0.22, open_) + 1.9 * dry_, u_ = position.x, v_ = position.y;
  vec3 stem = swayed(at.xyz) + y_ * way.w * pow(k_, 0.85);
  at_leaf = stem + size * (y_ * v_ + x_ * u_ * mix(0.35, 1.0, open_) * (1.0 - 0.5 * dry_) + f_ * (abs(u_) * cup * 0.8 - v_ * v_ * (0.24 + 0.36 * dry_) + dry_ * 0.05 * sin(v_ * 11.0 + more.y * 20.0) * (0.4 + sign(u_) * 0.8)));
  n = normalize(f_ - x_ * sign(u_) * cup * 0.55 + y_ * v_ * 0.40);
  vTone = vec4(more.w, dry_, more.y, open_);
  vLeaf = vec4(u_, v_, smoothstep(0.30, 0.0, uGrow - at.w), open_);
#else
  vTone = tone / 255.0;
#endif
#ifdef SLIM
  float thin_ = 0.0;
  for (int i = 0; i < 4; i++) thin_ += uFull[int(bones[i] + 0.5)] * weights[i] / 255.0;
  at.xyz += slim * thin_;
  n = normalize(mix(n, lean.xyz / 255.0 * 2.0 - 1.0, clamp(thin_, 0.0, 1.0)));
  vTone.xy = mix(vTone.xy, max(vTone.xy, 0.62), clamp(thin_, 0.0, 1.0)); /* the furrows between the muscles go with them */
#endif
#ifdef SOFT
  vec4 gives = vec4(0.0), turns = vec4(0.0);
  ivec2 on_ = ivec2(gl_VertexID % 1024, gl_VertexID / 1024);
  for (int i = 0; i < SOFT; i++) {
    gives += (texelFetch(tSoft, on_ + ivec2(0, uPick[i] * 2 * uRows), 0) - 128.0 / 255.0) * uSoft[i * 2];
    turns += (texelFetch(tSoft, on_ + ivec2(0, (uPick[i] * 2 + 1) * uRows), 0) - 128.0 / 255.0) * uSoft[i * 2 + 1];
  }
  at.xyz += gives.xyz;
  n = normalize(n + turns.xyz);
  vTone.y = clamp(vTone.y - 0.38 * gives.w, 0.0, 1.0);
#endif
#ifdef SKIN
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    int k = int(bones[i] + 0.5) * 3;
    float w = weights[i] / 255.0;
    a += uBones[k] * w; b += uBones[k + 1] * w; c += uBones[k + 2] * w;
  }
  float all_ = dot(weights, vec4(1.0)) / 255.0;
  a /= all_; b /= all_; c /= all_;
  at = vec4(dot(a, at), dot(b, at), dot(c, at), 1.0);
  n = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
#endif
#ifdef GROW
  float thick_ = pow(clamp((uGrow - heart.w) / max(1.0 - heart.w, 0.001), 0.0, 1.0), 0.85), dies_ = tone.w / 255.0;
  if (dies_ > 0.004) thick_ = smoothstep(0.0, 0.05, uGrow - heart.w) * smoothstep(dies_, dies_ - 0.03, uGrow);
  at.xyz = swayed(heart.xyz) + (position - heart.xyz) * thick_;
  vBorn = heart.w; vThick = thick_;
#endif
#ifdef PART
  at.xyz = parted(at.xyz);
#endif
#ifdef LEAF
  vec4 there = uMove * vec4(at_leaf, 1.0);
  vAt = there.xyz;
#else
  at = uMove * at;
  vAt = at.xyz;
#ifdef THROUGH
  vDeep = -at.z;
  if (at.z < 0.0) at.xy = uPainter.xy + (at.xy - uPainter.xy) * uPainter.z / (uPainter.z - at.z);
#ifdef STANDS
  at.z = 0.05 + 0.015 * (at.z + STANDS); /* one who stands that deep in it: his own depth is kept, or his clothes would show through each other */
#else
  if (at.z < 0.15) at.z = 0.03 + 0.12 / (1.0 + (0.15 - at.z) / 0.12);
#endif
  if (vDeep > 0.0) vAt = at.xyz;
#endif
#endif
  vN = mat3(uMove) * n;
#if defined(THROUGH) && !defined(LEAF)
  vBay = at.xyz * uFit.w + uFit.xyz;
#else
  vBay = vAt * uFit.w + uFit.xyz;
#endif
  vec4 world = modelMatrix * vec4(vBay, 1.0);
  vWorld = world.xyz / world.w; /* pressed into its frame, a scene has a w of its own */
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** How far it is from the lamp, for the shadow it throws. */
export const CAST = /* glsl */ `
precision highp float;
uniform vec3 uLamp;
uniform float uGone;
varying vec3 vBay;
#ifdef GROW
varying float vThick;
#endif
#ifdef THROUGH
varying float vDeep;
#endif
void main() {
#ifdef GROW
  if (vThick < 0.004) discard;
#endif
#ifdef THROUGH
  if (vDeep > -0.02) discard;
#endif
  if (uGone > 0.5) discard; gl_FragColor = vec4(length(uLamp - vBay), 0.0, 0.0, 1.0); }`;

export const HALO_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 uHalo;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(uHalo * pow(max(0.0, 1.0 - d), 2.6), 1.0);
}`;
export const HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Motes of gold light, that rise as a sculpture wakes. */
export const MOTE_VERT = /* glsl */ `
attribute vec4 seed;
uniform float uClock, uMuch, uTall;
uniform vec4 uFit;
varying float vOn;
void main() {
  float life = 3.0 + 3.4 * seed.w, t = fract(uClock / life + seed.x * 7.31);
  vec3 p = vec3(-0.95 + 1.9 * seed.x, 0.62 + 1.25 * seed.y, 0.72 + 0.55 * seed.z);
  p.y += t * (0.45 + 0.4 * seed.w);
  p.x += 0.07 * sin(uClock * 0.9 + seed.y * 40.0) + 0.05 * sin(t * 9.0 + seed.z * 20.0);
  p.z += 0.05 * cos(uClock * 0.7 + seed.x * 30.0);
  vOn = sin(3.1416 * t) * uMuch * (0.55 + 0.45 * sin(uClock * (2.0 + seed.z * 3.0) + seed.x * 60.0));
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p * uFit.w + uFit.xyz, 1.0);
  gl_PointSize = uTall * (0.0045 + 0.0085 * seed.w * seed.w) * 1.41 * projectionMatrix[1][1] / gl_Position.w;
}`;
export const MOTE_FRAG = /* glsl */ `
precision highp float;
uniform float uDay;
varying float vOn;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, vOn) * (exp(-d * d * 14.0) + 0.16 * max(0.0, 1.0 - d) * (1.0 - d));
  gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.34), vec3(0.95, 0.66, 0.24), uDay) * a, a * mix(0.25, 0.85, uDay));
}`;

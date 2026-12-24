/*
 * How the research gallery is painted. Its light was worked out once in Blender with real materials
 * (scripts/dev/gallery) and is looked up here: a point's color is its scan times the light that falls on it. What
 * depends on where the eye is, the shine of brass, glaze and the floor, is added live.
 */

/** Light is kept as the square root of itself over this (scripts/dev/gallery/pack.py). */
export const LIGHT = { day: 6, dusk: 2.4 };

export const SHARED = /* glsl */ `
precision highp float;
uniform vec3 uEye;
uniform float uDay, uTime, uHere, uRaw;
vec3 open(vec3 c, float most) { return c * c * most; }

/* AgX, as Blender shows it (Troy Sobotka; the short form by Benjamin Wrensch, MIT) */
vec3 film(vec3 c) {
  c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772,
           0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * max(c, 1e-6);
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + 0.4298 * a + 0.1191 * c - 0.00232;
  /* a little more contrast and color than the plain curve */
  c = pow(max(c, 0.0), vec3(1.14));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.16);
  return mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417,
              -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c;
}
float grainy(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/* the finished color; the picture in the floor keeps plain light */
vec4 finish(vec3 c) {
  if (uRaw > 0.5) return vec4(c, 1.0);
  c *= mix(vec3(1.7), vec3(2.36, 2.27, 2.12), uDay);
  return vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

export const VERT = /* glsl */ `
attribute vec2 grain, light;
attribute vec3 paint;
#ifdef CORNERS
attribute vec3 day, dusk;
varying vec3 vDayLit, vDuskLit;
#endif
#ifdef MOVES
attribute float ao;
uniform mat3 uTurn;
varying float vOpen;
#endif
#ifdef HANG
uniform vec3 uMid, uHalf, uTint, uTops[3], uLeans[3];
uniform float uBend, uRaw;
uniform int uOver;
#endif
uniform float uGrain, uTime;
varying vec3 vAt, vNormal, vPaint;
varying vec2 vGrain, vLight, vLocal;
void main() {
  vec3 own = position;
#ifdef HANG
  /* threads at a hand: they bend from the top down, and lie over the top's shoulder where they meet it */
  own = own * uHalf + uMid;
  float along = clamp(-own.y / 0.178, 0.0, 1.0);
  float b = uBend * smoothstep(0.0, 0.55, along);
  own.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * own.xy;
#endif
  vec4 at = modelMatrix * vec4(own, 1.0);
#ifdef HANG
  if (uRaw < 0.5) {
    vec3 axis = uLeans[uOver], d = at.xyz - uTops[uOver];
    float h = dot(d, axis);
    vec3 out_ = d - h * axis;
    float r = length(out_), body = 0.036 + 0.165 * exp(-max(h - 0.13, 0.0) / 0.034);
    if (h > 0.0 && r < body) at.xyz += out_ / max(r, 0.001) * (body - r);
  }
#endif
#ifdef CURTAIN
  /* the air from the window moves the linen, least where it hangs from its rail */
  float loose = clamp((4.7 - at.y) / 4.7, 0.0, 1.0);
  at.z += loose * (0.012 * sin(uTime * 0.55 + at.x * 2.1 + at.y * 0.7) + 0.006 * sin(uTime * 1.13 + at.x * 5.0));
#endif
  vAt = at.xyz;
  vNormal = normal;
  vPaint = paint * paint * 4.0;
#ifdef MOVES
  vNormal = uTurn * normal;
  vOpen = ao;
#endif
#ifdef HANG
  vPaint *= uTint;
#endif
  vGrain = grain * uGrain;
  /* the sheets of light start at their top */
  vLight = vec2(light.x, 1.0 - light.y);
  vLocal = position.xy;
#ifdef CORNERS
  vDayLit = day * day;
  vDuskLit = dusk * dusk;
#endif
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;

/** The hall's light on something that moves: from all round, and from the lamp with what stands in its way. */
export const LIVE_LIGHT = /* glsl */ `
uniform vec3 uSkyDay[9], uSkyDusk[9];
/* the light from all round on a surface facing n */
vec3 sky(vec3 s[9], vec3 n) {
  return max(vec3(0.0), 0.282095 * s[0] + 0.488603 * (n.y * s[1] + n.z * s[2] + n.x * s[3])
    + 1.092548 * (n.x * n.y * s[4] + n.y * n.z * s[5] + n.x * n.z * s[7])
    + 0.315392 * (3.0 * n.z * n.z - 1.0) * s[6] + 0.546274 * (n.x * n.x - n.y * n.y) * s[8]);
}
uniform vec3 uLamp, uLampTo, uTops[3], uLeans[3], uBehind;
uniform float uWide[3];
uniform sampler2D uCast;
uniform mat4 uCastFrom;
/* the lamp over the work: what it throws on a point, before anything is in its way (kit.py, hour()) */
vec3 lamp(vec3 p, vec3 n) {
  vec3 to = uLamp - p;
  float d = length(to);
  to /= d;
  float cone = smoothstep(0.0, 1.0, (dot(-to, uLampTo) - 0.9063) / 0.0937);
  float watts = mix(560.0, 60.0, uDay);
  return vec3(1.0, 0.83, 0.64) * watts / (39.478 * d * d) * cone * max(dot(n, to), 0.0);
}
/* how much of the lamp a point still sees past the moving parts */
float unshaded(vec3 p, vec3 n) {
  vec4 q = uCastFrom * vec4(p + n * 0.006, 1.0);
  vec2 at = q.xy / q.w * 0.5 + 0.5;
  if (any(lessThan(at, vec2(0.004))) || any(greaterThan(at, vec2(0.996)))) return 1.0;
  float d = length(uLamp - p) - 0.012;
  float open_ = 0.0, near = 0.0, found = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 2.4, r = sqrt((float(i) + 0.5) / 8.0) * 0.006;
    float c = texture2D(uCast, at + r * vec2(cos(a), sin(a))).r * 10.0;
    if (c < d) { near += c; found += 1.0; }
  }
  if (found < 0.5) return 1.0;
  /* the farther from what is in the way, the softer its edge */
  float soft = clamp((d - near / found) * 0.0065, 0.0009, 0.006);
  for (int i = 0; i < 20; i++) {
    float a = float(i) * 2.4 + 0.7, r = sqrt((float(i) + 0.5) / 20.0) * soft;
    open_ += step(d, texture2D(uCast, at + r * vec2(cos(a), sin(a))).r * 10.0);
  }
  return open_ / 20.0;
}
`;

export const FRAG = /* glsl */ `
${SHARED}
varying vec3 vAt, vNormal, vPaint;
varying vec2 vGrain, vLight, vLocal;
#ifdef CORNERS
varying vec3 vDayLit, vDuskLit;
#else
uniform sampler2D uLitDay, uLitDusk;
#endif
#ifdef SCAN
uniform sampler2D uScan;
#endif
uniform sampler2D uAroundDay, uAroundDusk;
uniform float uDim;
#ifdef MOVES
varying float vOpen;
#endif
#if defined(MOVES) || defined(SHADED)
${LIVE_LIGHT}
#endif
#ifdef SKIN
uniform sampler2D uSkin;
uniform float uBlur;
#endif
#ifdef CLIP
uniform float uDrum;
#endif
#ifdef FLOOR
uniform sampler2D uMirror;
uniform vec2 uSize;
#endif

const float PI = 3.14159265;
vec3 around(vec3 d, float blur) {
  vec2 q = vec2(atan(d.x, -d.z) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI);
  vec3 c = vec3(0.0);
  if (uDay > 0.004) c += uDay * open(textureLod(uAroundDay, q, blur).rgb, 16.0);
  if (uDay < 0.996) c += (1.0 - uDay) * open(textureLod(uAroundDusk, q, blur).rgb, 16.0);
  return c;
}

void main() {
#ifdef FLOOR
  /* the floor is not in its own picture */
  if (uRaw > 0.5) discard;
#endif
#ifdef CLIP
  /* the cord ends where it winds on to the drum */
  if (abs(vAt.y) > uDrum) discard;
#endif
  vec3 lit = vec3(0.0);
#if defined(MOVES) || defined(SHADED)
  /* in the floor's picture the hall stands on its head */
  vec3 real = vec3(vAt.x, abs(vAt.y), vAt.z), way = normalize(vNormal);
  float seen_ = uDay > 0.99 || uRaw > 0.5 ? 1.0 : unshaded(real, way);
#endif
#ifdef SHADED
  /* what the lamp cannot reach keeps the light of the room, and a place already in shade gets no darker */
  vec3 room = max(sky(uSkyDusk, way), 0.02);
#define EVENING(e) mix(min(e, room), e, seen_)
#else
#define EVENING(e) (e)
#endif
#ifdef MOVES
  lit = (uDay * sky(uSkyDay, way) + (1.0 - uDay) * sky(uSkyDusk, way)) * vOpen
      + lamp(real, way) * seen_ * mix(1.0, vOpen, 0.6);
#elif defined(CORNERS)
  lit = mix(EVENING(vDuskLit * ${LIGHT.dusk.toFixed(1)}), vDayLit * ${LIGHT.day.toFixed(1)}, uDay);
#else
  if (uDay > 0.004) {
    vec3 day = open(texture2D(uLitDay, vLight).rgb, ${LIGHT.day.toFixed(1)});
    /* thin clouds pass: the sun on the floor softens and comes back */
    float sun = smoothstep(1.4, 2.8, day.r);
    float cloud = 0.5 + 0.5 * sin(uTime * 0.11 + vAt.x * 0.05) * sin(uTime * 0.067 + 1.3);
    lit += uDay * day * (1.0 - sun * 0.34 * cloud);
  }
  if (uDay < 0.996) lit += (1.0 - uDay) * EVENING(open(texture2D(uLitDusk, vLight).rgb, ${LIGHT.dusk.toFixed(1)}));
#endif
#ifdef SHADED
  /* what moves keeps the sky off what lies under it */
  float shut = 0.0;
  for (int i = 0; i < 3; i++) {
    float wide = uWide[i];
    if (wide <= 0.0) continue;
    vec3 to = uTops[i] + (i < 2 ? uLeans[i] * 0.1 : vec3(0.0)) - real;
    float d2 = dot(to, to);
    to /= sqrt(d2);
    float flat_ = i < 2 ? 0.3 + 0.7 * abs(dot(uLeans[i], to)) : 1.0;
    shut += wide * wide * flat_ * clamp(dot(way, to) * 1.1 + 0.1, 0.0, 1.0) / (d2 + wide * wide);
  }
  /* and by day a wide thing leaves the faintest shade on the wall behind it */
  float behind = uDay * uBehind.z * smoothstep(0.5, 0.08, length(real.xy - vec2(uBehind.x, uBehind.y - 0.03)))
               * smoothstep(0.05, 0.0, real.z);
  lit *= (1.0 - 0.88 * min(shut, 1.0)) * (1.0 - behind);
#endif
  /* at dusk the lamps come up over the work the visitor stands at */
  float here = smoothstep(7.0, 2.6, abs(vAt.x - uHere));
  lit *= mix(mix(0.62, 1.0, here), 1.0, uDay);

  vec3 skin = vPaint;
#ifdef SCAN
  skin *= open(texture2D(uScan, vGrain).rgb, 1.0);
#endif
#ifdef SKIN
  /* its pattern runs together as it spins, and comes apart again as it slows */
  vec3 worn = vec3(0.0);
  vec2 dx = dFdx(vGrain), dy = dFdy(vGrain);
  dx.x = max(abs(dx.x), uBlur / 12.0);
  for (int i = 0; i < 12; i++) {
    vec3 s = textureGrad(uSkin, vGrain + vec2((float(i) - 5.5) / 12.0 * uBlur, 0.0), dx, dy).rgb;
    worn += s * s;
  }
  skin *= worn / 12.0;
#endif
  skin *= mix(uDim, 1.0, uDay);
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(uEye - vAt);
  float facing = clamp(dot(n, eye), 0.0, 1.0);
  vec3 c = skin * lit;
#ifdef METAL
  float shade = clamp(dot(lit, vec3(0.4)) / mix(0.5, 0.75, uDay), 0.0, 1.25);
  vec3 r = reflect(-eye, n);
#if defined(MOVES) || defined(SHADED)
  vec3 tint = mix(skin, vec3(1.0), 0.18 * pow(1.0 - facing, 5.0));
#else
  vec3 tint = mix(skin, vec3(1.0), pow(1.0 - facing, 5.0));
#endif
  c = tint * (around(r, 3.1) * 0.75 + around(r, 4.5) * 0.35 + lit * 0.16) * shade;
#endif
#ifdef GLOSS
#ifdef MOVES
  float edge = (0.04 + 0.4 * pow(1.0 - facing, 5.0)) * pow(vOpen, 4.0);
#elif defined(SHADED)
  /* carved and waxed by hand: it does not mirror the room along its edge */
  float edge = 0.03 + 0.14 * pow(1.0 - facing, 5.0);
#else
  float edge = 0.045 + 0.95 * pow(1.0 - facing, 5.0);
#endif
  c += edge * around(reflect(-eye, n), GLOSS) * clamp(dot(lit, vec3(0.5)), 0.0, 1.0);
#endif
#ifdef FLOOR
  float edge = 0.035 + 0.8 * pow(1.0 - facing, 4.6);
  vec2 q = gl_FragCoord.xy / uSize;
  float board = grainy(floor(vec2(vGrain.x * 3.0, vGrain.y * 7.0)));
  q.x += (board - 0.5) * 0.004;
  vec3 seen = vec3(0.0);
  for (int i = 0; i < 5; i++) seen += textureLod(uMirror, q + vec2(0.0, (float(i) - 2.0) * 0.012), 2.6).rgb;
  c += edge * seen / 5.0;
#endif
#ifdef EDGELESS
  float fade = smoothstep(1.0, 0.72, max(abs(vLocal.x), abs(vLocal.y)));
  gl_FragColor = vec4(finish(c).rgb, fade);
#else
  gl_FragColor = finish(c);
#endif
}
`;

/** How far each moving part is from the lamp, for the shadow it throws. */
export const CAST_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uLamp;
#ifdef CLIP
uniform float uDrum;
#endif
varying vec3 vAt;
void main() {
#ifdef CLIP
  if (vAt.y > uDrum) discard;
#endif
  gl_FragColor = vec4(vec3(length(uLamp - vAt) / 10.0), 1.0);
}
`;

/** The lettering on the works and beside them. */
export const WORD_VERT = /* glsl */ `
attribute vec2 at;
attribute float ink;
varying vec2 vUv;
varying float vInk, vX;
void main() {
  vUv = at;
  vInk = ink;
  vec4 p = modelMatrix * vec4(position, 1.0);
  vX = p.x;
  gl_Position = projectionMatrix * viewMatrix * p;
}
`;
export const WORD_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uWords;
uniform float uDay, uHere;
varying vec2 vUv;
varying float vInk, vX;
void main() {
  float a = texture2D(uWords, vUv).a;
  if (a < 0.01) discard;
  /* 0: on the work itself, always dark. 1: on the wall, dark by day and light at dusk. 2: stamped on a book */
  vec3 dark = vec3(0.11, 0.095, 0.12), light = vec3(1.0, 0.965, 0.91), foil = vec3(0.95, 0.85, 0.66);
  vec3 c = vInk < 0.5 ? dark : vInk < 1.5 ? mix(light, dark, step(0.5, uDay)) : foil;
  float near = smoothstep(6.2, 3.0, abs(vX - uHere));
  gl_FragColor = vec4(c, a * mix(0.35, 1.0, near));
}
`;

/** Dust in the daylight. */
export const DUST_VERT = /* glsl */ `
attribute vec4 seed;
uniform float uTime, uPixels, uDay;
uniform vec3 uEye;
varying float vGlow;
void main() {
  vec3 p = seed.xyz * vec3(7.0, 3.6, 5.0);
  p += vec3(sin(uTime * 0.09 + seed.w * 40.0) * 0.4, sin(uTime * 0.07 + seed.w * 71.0) * 0.3 - uTime * 0.012,
            cos(uTime * 0.08 + seed.w * 23.0) * 0.3);
  p.x = mod(p.x - uEye.x + 3.5, 7.0) - 3.5 + uEye.x;
  p.y = mod(p.y, 3.6);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = uPixels * (0.0022 + 0.0022 * seed.w) / max(gl_Position.w, 0.6);
  float wink = 0.5 + 0.5 * sin(uTime * (0.3 + seed.w * 0.5) + seed.w * 90.0);
  vGlow = uDay * wink * smoothstep(0.5, 1.4, gl_Position.w);
}
`;
export const DUST_FRAG = /* glsl */ `
precision highp float;
varying float vGlow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(1.0, 0.95, 0.86, (1.0 - smoothstep(0.1, 1.0, d)) * vGlow * 0.34);
}
`;

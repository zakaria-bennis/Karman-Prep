/*
 * How the sea of clouds is painted, in the graphics card's own language (scene.ts runs these in order).
 *
 * 1. MAP: the clouds from above, once a picture: how high their tops stand over each place (heaps growing out
 *    of heaps, sliding over one another so that they change as they flow, bending around the mountains).
 * 2. REACH: how high you would have to stand over each place to see the low sun, over clouds and mountains.
 * 3. The sky, the stars and the mountains, at full size.
 * 4. MARCH: each line of sight walked through the clouds, at about half size.
 * 5. FINAL: the clouds laid over the mountains, and the colours finished.
 *
 * uDay goes from 0 (a clear night, dark mode) to 1 (just after sunrise, light mode). z is up; kilometres.
 */
import { FLOOR, TILE } from "./land";

/** level.webp runs from FLOOR to FLOOR + LEVEL (clouds-bake.py). */
const LEVEL = 2.9;

const COMMON = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform float uDay;
uniform vec3 uCam;
const float TILE = ${TILE}.;
const vec3 SUN = vec3(-.5667, .7973, .2079);
vec3 sunC() { return mix(vec3(.050, .066, .105), vec3(9.0, 5.1, 2.25), uDay); }
vec3 airC() { return mix(vec3(.017, .024, .046), vec3(.23, .39, .84), uDay); }
vec3 skyBase(vec3 d) {
  float g = max(dot(d, SUN), 0.), h = max(d.z, 0.);
  float side = .5 + .5 * dot(normalize(d.xy), normalize(SUN.xy));
  vec3 low = mix(vec3(.74, .78, .90), vec3(1.45, .98, .66), side * side);
  vec3 day = mix(low, mix(vec3(.42, .66, .98), vec3(.74, .80, .88), side * side), smoothstep(0., .15, h));
  day = mix(day, vec3(.15, .37, .80), smoothstep(.06, .66, h));
  day += vec3(1., .60, .28) * (pow(g, 6.) * .28 + pow(g, 40.) * .6);
  vec3 night = mix(vec3(.018, .027, .042), vec3(.0040, .0068, .0145), smoothstep(0., .30, h));
  night += vec3(.020, .024, .030) * pow(g, 3.);
  return mix(night, day, uDay);
}
/** The air between here and there: what is seen through it, and how much of it there is. */
vec3 hazeC(vec3 d) { return skyBase(normalize(vec3(d.xy, max(d.z, .012)))) * mix(.9, .97, uDay); }
float hazeA(float t) { return 1. - exp(-pow(t * mix(.034, .042, uDay), 1.25)); }
vec3 finish(vec3 c) {
  c *= mix(3.1, .60, uDay);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), mix(.35, .55, uDay));
  return clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.12), 0., 1.);
}
float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}
`;

/** One triangle over the whole picture. */
export const FULL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 1., 1.);
}
`;

/** Red: the height of the clouds' tops. Green: how torn and thin their edge is. Blue: how near land is.
 *  Each uSlide is a drift that has already been wrapped, so nothing runs out of exactness. */
export const MAP_FRAG =
  COMMON +
  /* glsl */ `
varying vec2 vUv;
uniform sampler2D uDome, uSoft, uNear;
uniform vec2 uSlide[5];
void main() {
  vec2 e = vec2(1. / 256., 0.);
  float near = texture(uNear, vUv).r;
  vec2 g = vec2(texture(uNear, vUv + e.xy).r - texture(uNear, vUv - e.xy).r,
    texture(uNear, vUv + e.yx).r - texture(uNear, vUv - e.yx).r);
  vec2 q = vUv + g * .009;
  float swell = texture(uSoft, q + uSlide[0]).r;
  float bend = texture(uSoft, q * 3. + uSlide[1]).r;
  vec2 w = (vec2(bend, texture(uSoft, q.yx * 3. - uSlide[1]).r) - .5) * .030;
  float big = texture(uDome, q * 2. + w + uSlide[2]).r;
  float mid = texture(uDome, q.yx * 5. + w * 2.4 + uSlide[3]).r;
  float thin = texture(uSoft, q * 7. + uSlide[4]).r;
  float heap = smoothstep(.34, .66, swell);
  float h = -.17 + (swell - .5) * .34 + (big - .5) * mix(.34, .84, heap) + (mid - .5) * mix(.10, .27, heap);
  h += near * .10;
  gl_FragColor = vec4(h, smoothstep(.42, .72, thin) * (1. - .5 * heap), near, 1.);
}
`;

export const REACH_FRAG =
  COMMON +
  /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap, uLevel;
void main() {
  vec2 way = normalize(SUN.xy) / TILE;
  float up = SUN.z / length(SUN.xy), t = .05, s = -9.;
  for (int i = 0; i < 18; i++) {
    float h = textureLod(uMap, vUv + way * t, clamp(log2(t * 6.), 0., 3.)).r;
    s = max(s, h - t * up);
    t *= 1.27;
  }
  float land = texture(uLevel, vUv).r * ${LEVEL} + (${FLOOR});
  gl_FragColor = vec4(s, land, 0., 1.);
}
`;

export const SKY_FRAG =
  COMMON +
  /* glsl */ `
varying vec2 vUv;
uniform mat3 uLook;
uniform vec2 uWide;
uniform sampler2D uMilky, uSoft;
uniform vec3 uBand, uAcross;
uniform vec2 uHigh;
void main() {
  vec3 d = normalize(uLook * vec3((vUv * 2. - 1.) * uWide, -1.));
  vec3 c = skyBase(d);
  // the Milky Way, dimmed low down by the air
  vec3 up = cross(uBand, uAcross);
  float along = atan(dot(d, up), dot(d, uBand)), over = asin(clamp(dot(d, uAcross), -1., 1.));
  vec3 m = texture(uMilky, vec2(along / 1.745 + .5, over / .628 + .5)).rgb;
  c += pow(m, vec3(1.7)) * vec3(.150, .142, .150) * smoothstep(-.01, .24, d.z) * (1. - uDay);
  // a little high, thin cloud in the morning
  vec2 q = d.xy / (max(d.z, .02) + .16);
  float a = texture(uSoft, q * vec2(.05, .08) + uHigh).r;
  float b = texture(uSoft, q * vec2(.21, .30) + uHigh * 2. + a * .15).r;
  float wisp = smoothstep(.70, 1.0, a * .6 + b * .5) * smoothstep(.02, .14, d.z);
  c = mix(c, vec3(1.30, 1.18, 1.10) + .4 * pow(max(dot(d, SUN), 0.), 4.), wisp * .55 * uDay);
  gl_FragColor = vec4(c, 1.);
}
`;

export const STAR_VERT = /* glsl */ `
attribute vec4 star;
uniform float uPx, uTwinkle, uDay;
varying vec3 vC;
varying float vR;
void main() {
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.);
  gl_Position = vec4(p.xy, p.w * .99999, p.w);
  // a faint star is a dim dot, not a small one: never less than a pixel and a half across
  float r = uPx * (.00075 + .00085 * star.x * star.x);
  vR = max(r, .95);
  gl_PointSize = vR * 2. + 1.;
  float low = smoothstep(.0, .30, position.z);
  float beat = 1. - (.10 + .22 * (1. - low)) * (.5 + .5 * sin(uTwinkle * floor(3. + star.y * 9.) + star.y * 40.));
  vC = mix(vec3(1.05, .93, .80), vec3(.84, .93, 1.10), star.z) * star.x * star.w * beat * low * (1. - uDay)
    * min(1., r * r / (vR * vR) * 1.6);
}
`;

export const STAR_FRAG = /* glsl */ `
precision highp float;
varying vec3 vC;
varying float vR;
void main() {
  float d = length(gl_PointCoord - .5) * (vR * 2. + 1.) / vR;
  gl_FragColor = vec4(vC * exp(-d * d * 2.6), 1.);
}
`;

export const LAND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.);
  vP = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}
`;

export const LAND_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vP;
uniform sampler2D uFace, uSunny, uSoft, uRock, uReach;
float rock(vec4 q, float side) { return mix(texture(uRock, q.zw).r, texture(uRock, q.xy).r, side); }
void main() {
  vec2 uv = vP.xy / TILE;
  vec2 g = texture(uFace, uv + .5 / ${2048}.).rg * 2. - 1.;
  vec3 N = normalize(vec3(g, sqrt(max(.03, 1. - dot(g, g)))));
  vec3 V = vP - uCam;
  float dist = length(V);
  V /= dist;
  float near = exp(-dist * .16);
  vec3 w = pow(abs(N), vec3(4.));
  w /= w.x + w.y + w.z;
  // broken rock, seen from two sides, coarse and fine; it holds where the ground is steep
  vec3 p = vP;
  float a = texture(uSoft, p.xy * .55).r, side = w.x / (w.x + w.y + .001);
  vec4 q = vec4(p.yz, p.xz) * 1.1 + (a - .5) * .12;
  vec2 e = vec2(.0025, 0.);
  float r0 = rock(q, side), r1 = rock(q * 3.7, side);
  vec2 k = (vec2(rock(q + e.xyxy, side), rock(q + e.yxyx, side)) - r0) * 9.
    + (vec2(rock(q * 3.7 + e.xyxy, side), rock(q * 3.7 + e.yxyx, side)) - r1) * 4. * near;
  // from the wall's own across and up to the world's
  vec3 T = normalize(vec3(-N.y, N.x, .0001)), U = cross(N, T);
  vec3 Nr = normalize(N - (T * k.x * (side > .5 ? sign(N.x) : -sign(N.y)) + U * k.y) * .55);

  // snow lies where it can: in gullies, on ledges, higher up more of it; ribs stand out bare
  vec2 G = textureLod(uFace, uv + .5 / 2048., 3.5).rg * 2. - 1.;
  float broad = sqrt(max(.03, 1. - dot(G, G)));
  vec2 o = vec2(3. / 2048., 0.), mid = uv + .5 / 2048.;
  float rib = textureLod(uFace, mid + o.xy, 1.2).r - textureLod(uFace, mid - o.xy, 1.2).r
    + textureLod(uFace, mid + o.yx, 1.2).g - textureLod(uFace, mid - o.yx, 1.2).g;
  float lie = N.z * .45 + broad * .35 + Nr.z * .22 - rib * .5 + (a - .5) * .25 + clamp(vP.z, 0., 2.) * .04;
  float soft = max(.0225, fwidth(lie) * .7), snow = smoothstep(.6225 - soft, .6225 + soft, lie);
  float bed = texture(uSoft, vec2(vP.z * 1.1 + a * .4, .37)).r;
  vec3 stone = mix(vec3(.046, .051, .062), vec3(.128, .130, .138), smoothstep(.3, .75, bed * .5 + r0 * .3 + a * .25))
    * (.6 + .8 * r1) * clamp(1. + rib * 1.6, .45, 1.5);
  vec3 body = mix(stone, vec3(.86, .88, .93), snow);
  vec3 n = normalize(mix(Nr, N + (Nr - N) * .22, snow));

  vec2 reach = texture(uReach, uv).rg;
  float lit = texture(uSunny, uv).r * smoothstep(-.05, .09, vP.z - reach.r);
  float open = .45 + .55 * n.z;
  vec3 col = body * (sunC() * max(dot(n, SUN), 0.) * lit * mix(1.5, .92, uDay) + airC() * open * mix(1.5, .95, uDay)
    // light coming back up from the clouds
    + sunC() * mix(.10, .070, uDay) * (.6 - .4 * n.z));
  col += snow * lit * sunC() * .10 * pow(max(dot(V, SUN), 0.), 3.);
  col = mix(col, hazeC(V), hazeA(dist));
  gl_FragColor = vec4(col, 1.);
}
`;

/** `steps`: how many times each line of sight may stop in the clouds. */
export const marchFrag = (steps: number) =>
  COMMON +
  /* glsl */ `
varying vec2 vUv;
uniform mat3 uLook;
uniform vec2 uWide, uPlanes;
uniform sampler2D uMap, uReach, uDepth;
uniform sampler3D uPuff;
uniform vec3 uBoil[2];
/** How far inside the clouds a place is, in kilometres; below zero outside. m: the map there, with how far
 *  out of its creases it stands in place of the land. */
float lod0(vec3 p) { return smoothstep(3.2, 1., length(p - uCam)); }
float inside(vec3 p, float lod, float fine, out vec3 m) {
  m = textureLod(uMap, p.xy / TILE, lod).rgb;
  float g = m.r - p.z;
  m.b = .5;
  if (g < -.19 || fine < .02) return g;
  float a = textureLod(uPuff, p * .625 + uBoil[0], lod * .5).r;
  float b = textureLod(uPuff, p * 2.5 + uBoil[1], lod).r;
  if (lod < .01) {
    float c = textureLod(uPuff, p * 7.5 + uBoil[1].yxz * 2., 0.).r - .55;
    g += c * .034 * lod0(p);
    b += c * .22 * lod0(p);
  }
  m.b = mix(.5, a * .5 + b * .5, fine);
  return g + ((a - .55) * .26 + (b - .55) * .15 * (.6 + m.g)) * fine;
}
/** The light a place in the clouds sends to the eye. */
vec3 lightAt(vec3 p, vec3 V, float g, float crease, float lod, float fine) {
  // clouds throw most light onward, a little back
  float mu = dot(V, SUN), phase = .62 + .95 * pow(max(mu, 0.), 5.) + .16 * mu * mu;
  // the sun: over the far clouds and mountains, then through what is close by
  vec2 r = textureLod(uReach, p.xy / TILE, 0.).rg;
  float open = smoothstep(-.07, .06, p.z - r.r) * smoothstep(-.05, .09, p.z - r.g);
  vec3 k;
  float d1 = max(inside(p + SUN * .026, lod, fine, k), 0.), d2 = max(inside(p + SUN * .10, lod, fine, k), 0.);
  float deep = d1 * 16. + d2 * 12.;
  float sun = open * (.80 * exp(-deep * 1.9) + .20 * exp(-deep * .5));
  // the sky: less of it down in the hollows and creases
  float mean = textureLod(uMap, p.xy / TILE, 5.).r;
  float sky = clamp(exp(-(mean + .10 - p.z) * 2.6), .25, 1.25) * (.55 + .45 * exp(-g * 9.)) * smoothstep(.0, .75, crease + .12);
  return sunC() * (sun * phase * .34 + .022 * sky) + airC() * sky * .74;
}
void main() {
  vec2 s = vUv * 2. - 1.;
  vec3 ray = uLook * vec3(s * uWide, -1.);
  float len = length(ray);
  vec3 V = ray / len;
  float z = texture(uDepth, vUv).r;
  float end = z >= 1. ? 70. : len * uPlanes.x * uPlanes.y / (uPlanes.y - z * (uPlanes.y - uPlanes.x));
  float top = .50, t = .12;
  if (V.z < 0.) t = max(t, (top - uCam.z) / V.z);
  else if (uCam.z > top) end = 0.;
  vec3 col = vec3(0.);
  float T = 1.;
  if (t < end) {
    float gap = .007 + .004 * t;
    t += gap * grain(gl_FragCoord.xy);
    vec3 m, p, far = hazeC(V);
    float hurry = 1.;
    for (int i = 0; i < ${steps}; i++) {
      if (t > end || T < .02) break;
      p = uCam + V * t;
      float fine = exp(-t * .045), lod = clamp(log2(t * .16), 0., 5.);
      float g = inside(p, lod, fine, m);
      if (i > ${steps >> 1}) hurry *= 1.05;
      gap = (.007 + .0040 * t) * hurry;
      if (g <= 0.) {
        t += max(gap, -g * .75);
        continue;
      }
      float edge = mix(.014, .13, m.g) + .0022 * t;
      float rho = smoothstep(0., edge, g) * mix(62., 17., m.g);
      float a = 1. - exp(-rho * min(gap, end - t));
      col += T * a * mix(lightAt(p, V, g, m.b, lod, fine), far, hazeA(t));
      T *= 1. - a;
      t += gap;
    }
    // what ran out of steps was skimming the far clouds
    if (V.z < 0. && t < end && T > .02) {
      float left = smoothstep(.5, .2, uCam.z + V.z * t);
      col += T * left * mix(lightAt(uCam + V * t, V, .03, .5, 3., 0.), far, hazeA(t));
      T *= 1. - left;
    }
  }
  gl_FragColor = vec4(col, T);
}
`;

export const FINAL_FRAG =
  COMMON +
  /* glsl */ `
varying vec2 vUv;
uniform sampler2D uScene, uDepth, uClouds;
uniform vec2 uPlanes, uHalf;
float away(vec2 uv) {
  return uPlanes.x * uPlanes.y / (uPlanes.y - texture(uDepth, uv).r * (uPlanes.y - uPlanes.x));
}
void main() {
  // the clouds were drawn smaller: gather the near ones that belong to the same distance
  float here = away(vUv), sum = 0.;
  vec2 q = vUv * uHalf - .5, i = floor(q), f = q - i;
  vec4 c = vec4(0.);
  for (int y = -1; y <= 2; y++)
    for (int x = -1; x <= 2; x++) {
      vec2 o = vec2(float(x), float(y)), uv = (i + o + .5) / uHalf, d = o - f;
      float w = exp(-dot(d, d) * 1.5);
      w *= 1. / (1. + 14. * abs(away(uv) - here) / here) + .0001;
      c += textureLod(uClouds, uv, 0.) * w;
      sum += w;
    }
  c /= sum;
  vec3 col = texture(uScene, vUv).rgb * c.a + c.rgb;
  gl_FragColor = vec4(finish(col) + (grain(gl_FragCoord.xy) - .5) / 200., 1.);
}
`;

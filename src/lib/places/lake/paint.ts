/*
 * The lake's light and air, and how its solid things are painted: mountains, trees, the stony shore and its
 * boulders. The water is in water.ts, the sky and the northern lights in sky.ts.
 *
 * uDay goes from 0 (a clear night with the northern lights, dark mode) to 1 (early morning, light mode).
 * Everything is drawn twice: as it is, and from under the water looking up (uMirror = 1), which is what the
 * lake reflects. Colours stay in real light until finish(), so a reflection is as strong as the thing itself.
 */
import { FAR, NEAR, SPAN } from "./land";
import { EDGE, SHORE } from "./shore";

const f = (n: number) => (Number.isInteger(n) ? `${n}.` : `${n}`);

const GROUND = /* glsl */ `
/* water bends the eye's line down, so what is under it seems to lie much nearer the surface */
float lifted(float y, float r) { return y < 0. ? y * 2.7 * 1.1 / max(r, 3.) - r * .004 * smoothstep(40., 90., r) : y; }
/* the ground near the camera: metres out from the water's edge */
float edge(float x) { return ${f(SHORE)}${EDGE.map(
  ([n, size, start]) =>
    ` + ${f(size)} * sin(x * ${((n * 2 * Math.PI) / SPAN).toFixed(8)} + ${f(start)})`
).join("")}; }
float bed(float q) { return q < 0. ? -q * .075 : max(-16., -.05 * q - .00085 * q * q); }
`;

export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uMirror, uGlow;
uniform vec4 uDrift[4];
uniform sampler2D uNoise, uAurora;
const vec3 SUN = normalize(vec3(-.74, .40, .50));
const vec3 GREEN = vec3(.20, 1., .50);

vec3 skyBase(vec3 d) {
  float y = max(d.y, 0.), side = d.x * .5 + .5;
  vec3 night = mix(vec3(.0070, .0125, .0200), vec3(.0022, .0046, .0110), smoothstep(0., .55, y));
  night += GREEN * .0065 * exp(-y * 5.) * uGlow;
  vec3 low = mix(vec3(.80, .80, .80), vec3(.66, .76, .88), smoothstep(.0, .7, side));
  vec3 day = mix(vec3(.36, .58, .88), vec3(.105, .27, .62), smoothstep(.10, .62, y));
  day = mix(low, day, smoothstep(-.03, .27, y));
  return mix(night, day, uDay);
}
vec3 sunLight() { return mix(vec3(.0175, .0245, .038), vec3(3.5, 2.75, 2.0), uDay); }
vec3 skyLight() { return mix(vec3(.0070, .0125, .0230) + GREEN * .010 * uGlow, vec3(.36, .52, .84), uDay); }

vec3 finish(vec3 c) {
  c *= mix(5.2, .80, uDay);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  return clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.06 + .06 * uDay), 0., 1.);
}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec4 give(vec3 c, float a) {
  if (uMirror > .5) return vec4(min(c, vec3(8.)), a);
  return vec4(finish(c) + (grain(gl_FragCoord.xy) - .5) / 255., a);
}
/* the air between here and there takes the colour of the sky behind */
vec3 air(vec3 c, vec3 v, float dist, float high) {
  vec3 behind = skyBase(normalize(vec3(v.x, max(v.y, .02) * .6 + .015, v.z)));
  float thick = dist * mix(.000050, .000082, uDay) * (.30 + .70 * exp(-max(high, 0.) / 700.));
  thick += mix(.05, .20, uDay) * smoothstep(900., 4200., dist) * exp(-max(high, 0.) / 150.);
  return mix(c, behind, 1. - exp(-thick));
}
${GROUND}/* what lies under the water is seen through it: red goes first, and the water's own colour comes in */
vec3 under(vec3 c, float y, vec3 v) {
  if (y >= 0.) return c;
  float deep = -y, path = deep * 2.4;
  vec3 left = exp(-path * mix(vec3(.62, .17, .15), vec3(.62, .13, .15), uDay));
  vec3 own = mix(vec3(.0009, .0026, .0040) + GREEN * .0012 * uGlow,
    mix(vec3(.030, .43, .47), vec3(.012, .105, .23), smoothstep(.5, 6.5, deep)), uDay);
  return c * left + own * (1. - exp(-path * vec3(.62, .62, .62)));
}
`;

const PASS_VERT = /* glsl */ `
varying vec3 vP, vW;
void main() {
  vP = position;
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const LAND_VERT = PASS_VERT;

export const LAND_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vP, vW;
uniform sampler2D uSlopes, uOpen;
/* noise that repeats with the land: n of its squares fit along the whole range */
vec4 tile(vec2 p, float n) { return texture2D(uNoise, p * (n / ${f(SPAN)})); }
void main() {
  if (vP.y < -2.) discard;
  if (uMirror > .5 && vP.y < 0.) discard;
  vec3 p = vP;
  vec2 uv = vec2(p.x / ${f(SPAN)}, (-p.z - ${f(NEAR)}) / ${f(FAR - NEAR)});
  vec4 L = texture2D(uSlopes, uv);
  vec2 O = texture2D(uOpen, uv).rg;
  vec2 g = (L.xy - .5) * 2.;
  /* the picture's second slope runs away from the camera */
  vec3 N = normalize(vec3(-g.x, sqrt(max(.03, 1. - dot(g, g))), g.y));
  vec3 V = vW - cameraPosition;
  float dist = length(V);
  V /= dist;

  /* cracks and ledges: finer than the land's own picture, fading before they would shimmer */
  vec3 w = pow(abs(N), vec3(3.));
  w /= w.x + w.y + w.z;
  vec4 a = tile(p.zy * vec2(1., .55), 33.) * w.x + tile(p.xz, 33.) * w.y + tile(p.xy * vec2(1., .55), 33.) * w.z;
  vec4 b = tile(p.zy * vec2(1., .45), 171.) * w.x + tile(p.xz, 171.) * w.y + tile(p.xy * vec2(1., .45), 171.) * w.z;
  vec3 Nr = normalize(N + (vec3(a.b, b.g, b.b) - .5) * .85 + (vec3(b.a, a.a, b.r) - .5) * .5);

  float snow = L.a + (a.g - .5) * .34 + (b.g - .5) * .30 + (b.a - .5) * .18;
  snow = smoothstep(.47, .60, snow) * smoothstep(90., 620., p.y + (a.r - .5) * 420.);
  float bands = tile(vec2(p.y * 2.2 + p.x * .22 + a.r * 90., p.x * .12), 60.).g;
  vec3 rock = mix(vec3(.085, .080, .078), vec3(.235, .215, .195), smoothstep(.2, .85, bands * .6 + b.g * .45));
  rock = mix(rock, vec3(.20, .155, .125), smoothstep(.55, .8, a.r) * .5);
  /* loose stone and thin grass below the cliffs */
  float gentle = smoothstep(.62, .86, N.y);
  vec3 low = mix(vec3(.19, .175, .15), vec3(.105, .115, .055), smoothstep(700., 200., p.y + (a.g - .5) * 500.));
  rock = mix(rock, low * (.7 + .6 * b.g), gentle * .8);
  float wood = smoothstep(.34, .62, O.y + (b.g - .5) * .5 + (b.a - .5) * .3);
  vec3 body = mix(rock, vec3(.76, .80, .86), snow);
  vec3 forest = mix(vec3(.014, .026, .016), vec3(.045, .062, .030), b.a * b.g * 1.8);
  body = mix(body, forest, wood);
  /* wet stones along the far edge of the water */
  body *= mix(.45, 1., smoothstep(.5, 5., p.y));
  vec3 Ns = normalize(mix(Nr, N + (a.xyz - .5) * .22, max(snow, wood * .5)));

  float cloud = smoothstep(.34, .60, texture2D(uNoise, p.xz * (3. / ${f(SPAN)}) + uDrift[0].xy).r);
  float sun = max(dot(Ns, SUN), 0.) * L.b * mix(1., mix(.30, 1., cloud), uDay * .8 + .2);
  float open = O.x * O.x;
  vec3 col = body * (sunLight() * sun + skyLight() * open * (.62 + .38 * Ns.y));
  /* snow far away throws light back on what stands near it */
  col += body * sunLight() * .045 * open * (1. - L.b);
  /* the northern lights stand behind the range: they brush what faces up */
  vec3 lights = textureLod(uAurora, vec2(.5 + atan(V.x, -V.z) / 2.4, .45), 5.5).rgb;
  col += body * lights * (1. - uDay) * open * (.20 + .45 * Ns.y);
  gl_FragColor = give(air(col, V, dist, p.y), 1.);
}
`;

export const TREE_VERT = /* glsl */ `
attribute vec4 place;
attribute vec2 kind;
varying vec2 vUv;
varying vec3 vW;
varying float vTone, vHigh;
void main() {
  float flip = fract(kind.y * 7.3) > .5 ? 1. : -1.;
  vUv = vec2((kind.x + .5 + position.x * .98 * flip) / 4., 1. - position.y);
  vTone = kind.y;
  vHigh = position.y;
  vec4 w = modelMatrix * vec4(place.xyz + vec3(position.x * place.w, position.y * place.w, 0.), 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const TREE_FRAG =
  COMMON +
  /* glsl */ `
varying vec2 vUv;
varying vec3 vW;
varying float vTone, vHigh;
uniform sampler2D uTrees;
void main() {
  if (vW.y < 0.) discard;
  vec4 t = texture2D(uTrees, vUv, -.9);
  /* small and far, a tree's picture blurs thin: keep its body */
  float thin = clamp(log2(max(fwidth(vUv.y) * 256., 1.)) * .07, 0., .26);
  t.r /= max(t.a, .3);
  float a = clamp((t.a - .42 + thin) / max(fwidth(t.a), .08) + .5, 0., 1.);
  if (a < .3) discard;
  vec3 V = vW - cameraPosition;
  float dist = length(V);
  V /= dist;
  vec3 body = mix(vec3(.022, .040, .024), vec3(.060, .078, .034), vTone) * (.5 + 1.1 * t.r);
  float lit = t.r * (.35 + .65 * vHigh);
  vec3 col = body * (sunLight() * lit * .85 + skyLight() * (.25 + .5 * vHigh));
  gl_FragColor = give(air(col, V, dist, vW.y), a);
}
`;

/** The stony ground, on land and under the water. */
export const SHORE_VERT =
  GROUND +
  /* glsl */ `
varying vec3 vW;
uniform float uFar;
void main() {
  vec3 p = position;
  p.y = bed(-p.z - edge(p.x + uFar));
  vW = p;
  p.y = lifted(p.y, length(p.xz));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;

const STONE = /* glsl */ `
/* stones: mostly grey, some rust, some green, some pale; dark and shining where they are wet */
vec3 stone(float t, float n) {
  vec3 c = mix(vec3(.050, .054, .060), vec3(.20, .197, .188), t * t);
  c = mix(c, vec3(.22, .135, .095), smoothstep(.62, .66, t) * smoothstep(.74, .70, t) * .8);
  c = mix(c, vec3(.115, .13, .118), smoothstep(.30, .33, t) * smoothstep(.42, .39, t) * .7);
  return c * (.72 + .56 * n);
}
vec3 shine(vec3 c, vec3 N, vec3 V, float wet) {
  vec3 R = reflect(V, N);
  float edge = pow(1. - max(dot(-V, N), 0.), 5.);
  vec3 s = skyBase(vec3(R.x, abs(R.y) + .05, R.z));
  s += textureLod(uAurora, vec2(.5 + atan(R.x, max(-R.z, .05)) / 2.4, clamp(R.y, .1, .9)), 4.).rgb * (1. - uDay);
  c += s * wet * (.03 + .34 * edge);
  return c + sunLight() * wet * .35 * pow(max(dot(R, SUN), 0.), 60.);
}
`;

export const SHORE_FRAG =
  COMMON +
  STONE +
  /* glsl */ `
varying vec3 vW;
uniform sampler2D uStones, uWaves;
uniform vec4 uWave[3];
uniform float uNear;
void main() {
  vec3 V = vW - cameraPosition;
  float dist = length(V);
  V /= dist;
  if (vW.y < -11.) {
    gl_FragColor = give(under(vec3(0.), -16., V), 1.);
    return;
  }
  float deep = max(-vW.y, 0.);
  vec2 q = vec2(vW.x + uNear, vW.z);
  /* the surface bends what is seen through it */
  vec2 bend = texture2D(uWaves, vW.xz * .27 + uWave[0].xy).rg - .5;
  q += bend * min(deep, 1.6) * .34;
  /* the taller stones hide the ones behind them */
  vec2 slide = V.xz / max(-V.y, .24) * .10;
  float h = 0.;
  if (dist < 34.) for (int i = 0; i < 5; i++) {
    float level = 1. - float(i + 1) / 6.;
    h = texture2D(uStones, (q + slide * (1. - level) - slide * .5) / 7.).b;
    if (h > level * .85) { q += slide * (1. - level) - slide * .5; break; }
  }
  vec4 s = texture2D(uStones, q / 7.);
  vec4 n = texture2D(uNoise, q * .5), m = texture2D(uNoise, q / 28.);
  vec2 g = (s.xy - .5) * 2.4;
  vec3 N = normalize(vec3(-g.x, .75, -g.y) + (n.xyz - .5) * .30);
  float high = vW.y + s.b * .16;
  float wet = 1. - smoothstep(.03, .16, high + (m.g - .5) * .12);
  vec3 c = stone(s.a, n.a) * mix(1., .40, wet);
  /* the finest gravel is sand; below the water, silt and a little green growth settle */
  c = mix(c, vec3(.16, .145, .12) * (.6 + .6 * n.g) * mix(1., .5, wet), smoothstep(.16, .03, s.b) * .7);
  c = mix(c, vec3(.19, .20, .15), smoothstep(.1, 1.6, deep) * .55);
  float gap = smoothstep(-.02, .34, s.b + .06);
  vec3 col = c * (sunLight() * max(dot(N, SUN), 0.) * smoothstep(.0, .22, s.b + .04) * .8
    + skyLight() * gap * (.55 + .45 * N.y));
  if (deep > 0.) {
    float k1 = texture2D(uWaves, vW.xz * .31 + uWave[0].xy).b, k2 = texture2D(uWaves, vW.zx * .23 - uWave[1].yx).b;
    float net = 1. - abs(k1 + k2 - 1.) * 3.2;
    col *= 1. + smoothstep(.02, .5, deep) * uDay * (smoothstep(.62, 1., net) * 1.1 - .18);
  } else {
    vec3 lights = textureLod(uAurora, vec2(.5, .4), 6.).rgb;
    col += c * lights * (1. - uDay) * gap * .35;
    col = shine(col, N, V, wet * gap);
  }
  gl_FragColor = give(under(col, vW.y, V), 1.);
}
`;

export const ROCK_VERT =
  GROUND +
  /* glsl */ `
varying vec3 vW, vN, vO, vM;
varying float vTone;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 w = m * vec4(position, 1.);
  float size = length(instanceMatrix[0].xyz);
  vTone = fract(instanceMatrix[0].x * 91.7 + instanceMatrix[2].x * 53.1);
  vO = position * size + vTone * 37.;
  vW = w.xyz;
  vN = normalize(mat3(m) * normal);
  vM = normal;
  w.y = lifted(w.y, length(w.xz));
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const ROCK_FRAG =
  COMMON +
  STONE +
  /* glsl */ `
varying vec3 vW, vN, vO, vM;
varying float vTone;
vec4 around(vec3 p, vec3 w, float s) {
  return texture2D(uNoise, p.zy * s) * w.x + texture2D(uNoise, p.xz * s) * w.y + texture2D(uNoise, p.xy * s) * w.z;
}
void main() {
  if (uMirror > .5 && vW.y < 0.) discard;
  vec3 N = normalize(vN), V = normalize(vW - cameraPosition);
  vec3 w = pow(abs(normalize(vM)), vec3(4.));
  w /= w.x + w.y + w.z;
  vec4 a = around(vO, w, .55), b = around(vO + 3.3, w, 2.3), e = around(vO + 7.7, w, 6.1);
  N = normalize(N + (a.gba - .5) * .9 + (b.gba - .5) * .7 + (e.gba - .5) * .7);
  float wet = 1. - smoothstep(.02, .13, vW.y + (a.r - .5) * .12);
  vec3 c = stone(vTone * .62 + a.r * .1, b.g * .6 + a.a * .4) * (.62 + .38 * a.r + .5 * (e.g * .6 + b.b * .4));
  /* dry lichen on the tops */
  c = mix(c, vec3(.24, .24, .20), smoothstep(.58, .70, a.g * .45 + b.r * .25 + e.r * .3) * smoothstep(.2, .8, N.y) * .6 * (1. - wet));
  c *= mix(1., .36, wet);
  float low = smoothstep(-.25, .35, vW.y + .12) * .5 + .5;
  vec3 col = c * (sunLight() * max(dot(N, SUN), 0.) + skyLight() * low * (.45 + .55 * N.y));
  vec3 lights = textureLod(uAurora, vec2(.5, .4), 6.).rgb;
  col += c * lights * (1. - uDay) * (.12 + .30 * max(N.y - N.z * .4, 0.));
  col = shine(col, N, V, wet * step(0., vW.y) + .05);
  gl_FragColor = give(under(col, vW.y, V), 1.);
}
`;

/** The dark on the ground under each boulder. */
export const SHADE_VERT = /* glsl */ `
varying vec2 vQ;
void main() {
  vQ = position.xz;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.);
}
`;

export const SHADE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vQ;
void main() { gl_FragColor = vec4(.008, .010, .014, .72 * smoothstep(1., .25, length(vQ))); }
`;

/** Thin mist standing off the water: a few soft sheets, one behind another. */
export const MIST_VERT = /* glsl */ `
attribute vec3 sheet; // distance, height, which
varying vec3 vW, vS;
varying float vUp;
void main() {
  vUp = position.y;
  vS = sheet;
  vec3 p = vec3(position.x * sheet.x * 2.6, position.y * sheet.y, -sheet.x);
  vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;

export const MIST_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vW, vS;
varying float vUp;
uniform vec4 uMist[5];
void main() {
  vec4 o = uMist[int(vS.z + .5)];
  vec2 p = vW.xy;
  vec4 a = texture2D(uNoise, vec2(p.x / 900. + o.x, p.y / 420. + o.z));
  vec4 b = texture2D(uNoise, vec2(p.x / 310. + o.y + a.r * .10, p.y / 120. - o.w + a.g * .12));
  float body = smoothstep(.34, .72, a.r * .55 + b.r * .30 + b.g * .22);
  float reach = .25 + .75 * a.g;
  float m = body * exp(-vUp * 2.6 / reach) * smoothstep(1., .55, vUp) * smoothstep(-.01, .10, vUp);
  vec3 V = normalize(vW - cameraPosition);
  vec3 c = mix(skyLight() * .55 + textureLod(uAurora, vec2(.5, .4), 6.).rgb * .22, vec3(.80, .86, .93), uDay);
  c = mix(c, skyBase(vec3(V.x, .05, V.z)), .35);
  gl_FragColor = give(c, m * mix(.34, .85, uDay));
}
`;

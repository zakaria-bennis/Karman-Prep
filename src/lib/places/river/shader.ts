/*
 * How the gorge is painted: the air every part shares, the rock, the sky and what grows (water.ts has the
 * river). Slopes, sun, sky and thrown light come from pictures worked out beforehand
 * (scripts/dev/river-bake.py); close rock, gravel and stains are laid over them here.
 *
 * Inside the shaders a place is (x across, s along the river, z up). Everything laid along s repeats in 128,
 * as the river does, so nothing jumps when the flight comes round again. Everything that moves is handed in
 * already wrapped (uDrift), so it stays exact for hours.
 *
 * uDay goes from 0 (dusk, the last sun high on one wall) to 1 (day).
 */
export const COMMON = /* glsl */ `
precision highp float;
uniform float uDay;
uniform vec3 uEye;        // the camera: x, s, z
uniform vec4 uDrift;      // mist along and across, cloud shadow, high cloud: each 0 to 1 and round again
uniform sampler2D uNoise;
const vec3 SUN_DAY = normalize(vec3(-.60, .30, .86));
const vec3 SUN_DUSK = normalize(vec3(-.80, .52, .235));

vec3 skyBase(vec3 d) {
  float up = max(d.z, 0.);
  float toward = dot(normalize(vec3(d.xy, .001)), normalize(SUN_DUSK.xy)) * .5 + .5;
  vec3 low = mix(vec3(.34, .22, .33), vec3(1.05, .47, .20), pow(toward, 2.2));
  vec3 mid = mix(vec3(.17, .16, .33), vec3(.42, .27, .36), toward);
  vec3 dusk = mix(low, mid, smoothstep(.0, .30, up));
  dusk = mix(dusk, vec3(.050, .068, .185), smoothstep(.14, .80, up));
  float g = max(dot(d, SUN_DAY), 0.);
  vec3 day = mix(vec3(.66, .80, .93), vec3(.13, .33, .70), pow(smoothstep(-.02, .85, up), .7));
  day += vec3(1., .86, .62) * pow(g, 6.) * .20;
  return mix(dusk, day, uDay);
}

/** The air between the eye and a place: far things take the colour of the light in the gorge. */
vec3 hazeAt(vec3 V) {
  float toward = max(dot(V, normalize(vec3(SUN_DUSK.xy, .1))), 0.);
  vec3 dusk = mix(vec3(.150, .150, .285), vec3(.60, .33, .27), pow(toward, 2.5) * .75);
  float g = max(dot(V, normalize(vec3(SUN_DAY.xy, .5))), 0.);
  vec3 day = mix(vec3(.47, .62, .74), vec3(.86, .82, .70), pow(g, 2.) * .6);
  return mix(dusk, day, uDay);
}

float mistAt(vec3 p) {
  float a = texture2D(uNoise, vec2(p.x * .055 + uDrift.y, p.y * 5. / 128. - uDrift.x)).r;
  float b = texture2D(uNoise, vec2(p.x * .13 - uDrift.y, p.y * 13. / 128. - uDrift.x * 2. + a * .15)).g;
  float d = a * .65 + b * .45;
  float top = .15 + 2.6 * max(0., d - .42);
  return smoothstep(.36, .68, d) * exp(-max(p.z, 0.) / (.25 + top * .5));
}

float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}

vec3 veil(vec3 col, vec3 P, vec3 V, float dist) {
  vec3 haze = hazeAt(V);
  float low = exp(-max(P.z, 0.) * .16);
  float air = 1. - exp(-max(dist - 5., 0.) * mix(.0165, .0098, uDay) * (.55 + .75 * low));
  col = mix(col, haze, air);
  #ifdef MIST
  float t0 = 0., t1 = dist, lid = (2.6 - uEye.z) / (abs(V.z) < .001 ? .001 : V.z);
  if (V.z < 0.) t0 = max(0., lid); else t1 = min(t1, max(0., lid));
  t1 = min(t1, t0 + 46.);
  if (t1 > t0 && P.z < 2.6) {
    float st = (t1 - t0) / float(MIST), j = grain(gl_FragCoord.xy), sum = 0.;
    for (int i = 0; i < MIST; i++) {
      float t = t0 + st * (float(i) + j);
      sum += mistAt(uEye + V * t) * smoothstep(2., 9., t);
    }
    float T = exp(-sum * st * mix(.115, .012, uDay));
    vec3 m = mix(vec3(.225, .225, .39), vec3(.80, .88, .92), uDay);
    col = mix(mix(m, haze, air * .7), col, T);
  }
  #endif
  return col;
}

vec3 finish(vec3 c) {
  c *= mix(.92, .86, uDay);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), mix(.22, .30, uDay));
  return clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, mix(1.06, 1.08, uDay)), 0., 1.);
}
vec4 seal(vec3 c) {
  #ifdef MIRROR
  return vec4(sqrt(clamp(c * .25, 0., 1.)), 1.);
  #else
  return vec4(finish(c) + (grain(gl_FragCoord.xy + 3.) - .5) / 255., 1.);
  #endif
}
`;

/** The way the river runs at s, as in land.ts. */
const WINDS = /* glsl */ `
const float K = 6.2831853 / 128.;
float slopeAt(float s) {
  return K * (4.6 * cos(K * s + .4) + 6.9 * cos(3. * K * s + 1.9) + 4. * cos(5. * K * s + 4.));
}
`;

export const LAND_VERT =
  WINDS +
  /* glsl */ `
attribute vec4 shift;
uniform vec2 uMelt;     // from which distance along the river this piece melts into a plainer one, to which
uniform float uAhead;   // how many units this lap of the river is ahead
uniform vec3 uEye;
varying vec3 vP;
varying vec2 vAt, vRay;
varying float vWind;
float s1(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
void main() {
  float m = smoothstep(uMelt.x, uMelt.y, -position.z + uAhead - uEye.y);
  vec3 p = position + shift.xyz * 4. * m;
  float s = -p.z;
  vP = vec3(p.x, s + uAhead, p.y);
  vAt = vec2(shift.w, s / 128.);
  vWind = slopeAt(s);
  // the ray each place was found along (river-land.py, rays)
  float side = shift.w < .5 ? -1. : 1., t = abs(shift.w - .5) * 2.;
  float ang = radians(90. - 62. * s1((t - .10) / .17) + 57. * s1((t - .75) / .17));
  vRay = vec2(cos(ang) * side, -sin(ang));
  #ifdef MIRROR
  p.y = -p.y;
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, p.y, p.z - uAhead, 1.);
}
`;

export const LAND_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vP;
varying vec2 vAt, vRay;
varying float vWind;
uniform sampler2D uSlope, uGlow, uRock, uStones, uBeds;
void main() {
  #ifdef MIRROR
  if (vP.z < -.03) discard;
  #endif
  vec4 A = texture2D(uSlope, vAt);
  vec3 G = texture2D(uGlow, vAt).rgb;
  G *= G;
  // the slope, from the frame of the ray it was found along
  vec2 g = A.xy * 2. - 1.;
  float k = inversesqrt(1. + vWind * vWind);
  vec3 T = vec3(vWind, 1., 0.) * k, O = vec3(1., -vWind, 0.) * k * sign(vRay.x);
  float rx = abs(vRay.x);
  vec3 E = -vRay.y * O + vec3(0., 0., rx), B = -(rx * O + vec3(0., 0., vRay.y));
  vec3 N = normalize(T * g.x + E * g.y + B * sqrt(max(.01, 1. - dot(g, g))));

  vec3 V = vP - uEye;
  float dist = length(V);
  V /= dist;
  float s = vP.y, z = vP.z;
  float across = dot(vec3(vP.xy, 0.), O);
  float near = exp(-dist * .055);

  // which bed of rock this is: they dip and wander along the river
  float zb = z + 1.1 * sin(.0490874 * s + 1.) + .45 * sin(.0981748 * s + 2.);
  vec4 broad = texture2D(uNoise, vec2(s * 5. / 128., z * .045 + across * .03));
  vec4 rough = texture2D(uNoise, vec2(s * 28. / 128. + across * .2, z * .27));
  float zw = zb + (rough.r - .5) * .16;
  vec2 bed = texture2D(uBeds, vec2((zw + 4.) / 28., .5)).rg;

  // close rock, laid on from the three sides
  vec3 w = pow(abs(vec3(dot(N, O), dot(N, T), N.z)), vec3(3.));
  w /= w.x + w.y + w.z;
  float SC = 43. / 128.;
  vec4 r1 = texture2D(uRock, vec2(s * SC, -zw * SC));
  vec4 r2 = texture2D(uRock, vec2(across * SC + .37, -zw * SC + .21));
  vec4 r0 = texture2D(uRock, vec2(s * 9. / 128. + .4, -zb * .085));
  vec4 st = texture2D(uStones, vec2(vP.x * .5, s * 64. / 128.));
  float side = w.x + w.y;
  vec2 d1 = (r1.rg - .5) * w.x, d2 = (r2.rg - .5) * w.y;
  float cavity = mix(st.b, (r1.b * w.x + r2.b * w.y) / max(side, .001), smoothstep(.1, .6, side));
  float close = mix(.45, 1., near);
  vec3 Nd = N + (T * d1.x + O * d2.x + vec3(0., 0., 1.) * -(d1.y + d2.y)) * 3.1 * close
    + (T * (r0.r - .5) - vec3(0., 0., r0.g - .5)) * 1.3 * side;

  // stone: pale hard beds, redder soft ones, a grey skin where weather has been at it, dark streaks below
  vec3 pale = mix(vec3(.52, .42, .31), vec3(.40, .245, .145), bed.g);
  vec3 dark = mix(vec3(.27, .20, .145), vec3(.225, .115, .070), bed.g);
  vec3 body = mix(dark, pale, bed.r * .85 + (r0.b - .5) * .5);
  body *= .72 + .56 * smoothstep(.1, .9, cavity);
  float skin = smoothstep(.42, .66, broad.r * .6 + rough.g * .4 + (r1.b - .5) * .22);
  body = mix(body, vec3(.245, .225, .200) * (.7 + .6 * cavity), skin * .58);
  float run = texture2D(uNoise, vec2(s * 61. / 128. + across * .3 + rough.r * .05, z * .021 + .3)).b;
  float runs = texture2D(uNoise, vec2(s * 13. / 128., z * .03 + .7)).g;
  float stain = smoothstep(.50, .74, run * .55 + runs * .5) * side * smoothstep(.85, .3, N.z);
  body *= mix(vec3(1.), vec3(.40, .36, .36), stain * .75);
  body = mix(body, vec3(.62, .57, .49), smoothstep(.66, .80, run * .4 + broad.g * .6) * side * .35);

  // the ground: gravel by the water, thin soil and dark green on ledges and rims
  float flatness = smoothstep(.62, .86, N.z + (rough.g - .5) * .30);
  float shore = 1. - smoothstep(.45, .95, z + (rough.r - .5) * .7);
  vec3 stones = mix(vec3(.20, .185, .165), vec3(.60, .56, .50), st.a) * (.35 + .75 * smoothstep(.02, .5, st.b));
  float onBar = shore * smoothstep(.45, .75, N.z);
  body = mix(body, stones, onBar);
  Nd = mix(Nd, N + vec3(st.r - .5, st.g - .5, 0.) * 1.7 * close, onBar);
  float grow = flatness * smoothstep(.5, 1.3, z) * smoothstep(.30, .52, broad.g * .5 + rough.b * .5 + z * .012);
  vec3 green = mix(vec3(.040, .060, .022), vec3(.135, .140, .055), rough.b * .6 + st.b * .5);
  green = mix(green, vec3(.27, .22, .12), smoothstep(.5, .75, broad.b * .5 + st.a * .5) * .6);
  vec3 soil = mix(vec3(.20, .155, .11), vec3(.38, .31, .22), st.b);
  body = mix(body, mix(soil, green, grow), flatness * (1. - shore) * .92);
  // moss creeping out of damp cracks low down
  float damp = smoothstep(4.5, .4, z) * smoothstep(.5, .72, rough.b * .5 + broad.g * .55) * (1. - G.r);
  body = mix(body, vec3(.055, .075, .030), damp * .45 * (1. - onBar));
  // wet and dark along the water
  float wet = 1. - smoothstep(.02, .17, z + (st.b - .5) * .06);
  body *= mix(1., .46, wet);
  Nd = normalize(Nd);

  // light
  float shut = mix(1., smoothstep(-.1, .45, cavity), .55 * close);
  float cloud = smoothstep(.34, .56, texture2D(uNoise, vec2(vP.x * .017 + uDrift.w, s * 2. / 128. - uDrift.z)).r);
  vec3 sunDay = vec3(4.7, 3.95, 2.95) * mix(.42, 1., cloud) * A.z * max(dot(Nd, SUN_DAY), 0.);
  vec3 sunDusk = vec3(6.2, 2.20, .62) * A.w * max(dot(Nd, SUN_DUSK), 0.);
  float up = .5 + .5 * Nd.z;
  vec3 skyDay = vec3(.50, .74, 1.10) * G.r * (.55 + .75 * up) * 1.15;
  vec3 skyDusk = mix(vec3(.30, .25, .42), vec3(.25, .29, .58), up) * G.r * 1.25;
  vec3 backDay = vec3(1.30, .88, .56) * G.g * 1.15 + vec3(.035, .045, .05);
  vec3 backDusk = vec3(1.30, .46, .17) * G.b * .95 + vec3(.020, .021, .036);
  vec3 lit = mix(sunDusk, sunDay, uDay) + (mix(skyDusk, skyDay, uDay) + mix(backDusk, backDay, uDay)) * shut;
  vec3 col = body * lit;
  vec3 H = normalize(mix(SUN_DUSK, SUN_DAY, step(.5, uDay)) - V);
  col += wet * pow(max(dot(Nd, H), 0.), 40.) * mix(sunDusk, sunDay, uDay) * .10;
  gl_FragColor = seal(veil(col, vP, V, dist));
}
`;

export const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = vec3(position.x, -position.z, position.y);
  vec3 p = position;
  #ifdef MIRROR
  p.y = -p.y;
  #endif
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.);
}
`;

export const SKY_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vD;
uniform float uTwinkle;
void main() {
  vec3 d = normalize(vD), c = skyBase(d);
  vec2 q = d.xy / (max(d.z, .02) + .20);
  float a = texture2D(uNoise, q * vec2(.045, .085) + vec2(uDrift.w, 0.)).r;
  float b = texture2D(uNoise, q * vec2(.15, .33) + vec2(uDrift.w * 2., a * .25)).g;
  float wisp = smoothstep(.47, .80, a * .62 + b * .48) * smoothstep(.02, .16, d.z);
  float toward = dot(normalize(d.xy + 1e-4), normalize(SUN_DUSK.xy)) * .5 + .5;
  vec3 lit = mix(mix(vec3(.30, .20, .34), vec3(1.0, .46, .30), toward * toward), vec3(1.02, 1., .98), uDay);
  c = mix(c, lit, wisp * mix(.42, .72, uDay));
  vec2 g = vec2(atan(d.x, d.y), d.z) * 70., id = floor(g), f = fract(g) - .5;
  float r = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5);
  vec2 o = vec2(fract(r * 57.), fract(r * 131.)) - .5;
  float star = smoothstep(.075, .0, length(f - o * .7)) * step(.90, r) * smoothstep(.22, .6, d.z);
  star *= .35 + .65 * fract(r * 311.) + .15 * sin(uTwinkle * floor(1. + r * 7.) + r * 90.);
  c += star * vec3(.85, .86, .95) * (1. - uDay) * (1. - wisp);
  c = mix(c, hazeAt(d), (1. - smoothstep(-.02, .13, d.z)) * .7);
  gl_FragColor = seal(c);
}
`;

/** Pines and bushes: flat pictures of them that turn to face the eye. */
export const PLANT_VERT = /* glsl */ `
attribute vec4 at;      // x, s, z, size
attribute vec4 lit;     // which plant, sun by day, sun at dusk, sky
uniform vec3 uEye;
uniform float uSway;
varying vec3 vP;
varying vec2 vUv;
varying vec4 vLit;
void main() {
  float s = uEye.y - 4. + mod(at.y - uEye.y + 4., 128.);
  float far = s - uEye.y;
  float size = at.w * (1. - smoothstep(100., 122., far));
  vec2 away = normalize(vec2(at.x, s) - uEye.xy);
  vec2 side = vec2(away.y, -away.x);
  vec2 c = position.xy;
  float wide = .5;
  float flip = fract(at.y * 7.31) < .5 ? -1. : 1.;
  float sway = sin(uSway * floor(2. + fract(at.x * 9.7) * 3.) + at.y * 3.) * .006 * c.y * c.y * size;
  vec3 p = vec3(vec2(at.x, s) + side * (c.x * wide * size + sway), at.z + c.y * size);
  vP = p;
  vUv = vec2((lit.x + .5 + c.x * flip * .98) / 8., (1. - c.y) * .996 + .002);
  vLit = vec4(lit.yzw, c.x * 2.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, p.z, -p.y, 1.);
}
`;

export const PLANT_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
varying vec4 vLit;
uniform sampler2D uPlants;
void main() {
  vec4 t = texture2D(uPlants, vUv);
  float a = clamp((t.b - .42) / max(fwidth(t.b), .02) + .5, 0., 1.);
  if (a < .08) discard;
  vec3 V = vP - uEye;
  float dist = length(V);
  V /= dist;
  float kind = floor(vUv.x * 8.);
  float shade = t.r;
  vec3 leaf = kind < 4. ? vec3(.052, .078, .034) : mix(vec3(.085, .105, .035), vec3(.17, .15, .06), fract(kind * .37));
  leaf *= .45 + 1.35 * shade;
  float facing = .5 - .5 * vLit.w;
  vec3 sun = mix(vec3(6., 2.2, .62) * vLit.y, vec3(4.7, 3.95, 2.95) * vLit.x, uDay) * (.25 + .75 * facing) * (.35 + .8 * shade);
  float open = vLit.z * vLit.z;
  vec3 sky = mix(vec3(.25, .27, .50), vec3(.52, .74, 1.05), uDay) * open * (.4 + .9 * shade);
  vec3 col = leaf * (sun + sky + mix(vec3(.04, .035, .045), vec3(.16, .13, .09), uDay));
  gl_FragColor = vec4(seal(veil(col, vP, V, dist)).rgb, a);
}
`;

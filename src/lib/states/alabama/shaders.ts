/*
 * How the Cahaba shoals are painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * The river is clear and shallow, so three things show in it at once: the rock of its bed, the trees and sky that
 * stand in it, and white water where it breaks over a ledge. The lilies are the lightest thing here by day and by
 * night. Everything stands in the same air: `air` is the sky's color looking a given way, and `done` puts a length
 * of morning mist in front of a thing, thicker low over the water.
 *
 * uDay goes from 0 (night, dark mode) to 1 (morning, light mode). uOpen clears the far mist at the page's end, so
 * Karman's valley stands up the river, and uGone takes away what is left.
 */
import { STARS } from "../stars";

export const SHOALS = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(.24, .52, -.62));
const vec3 MOON = normalize(vec3(-.02, .40, -.92));
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) {
  return noise(p) * .5 + noise(p * 2.03 + 7.1) * .25 + noise(p * 4.1 + 3.7) * .125 + noise(p * 8.3) * .0625;
}
vec3 air(vec3 d) {
  float up = max(d.y, 0.);
  vec3 day = mix(vec3(.905, .925, .885), vec3(.42, .65, .90), smoothstep(.0, .50, up));
  day += vec3(.17, .13, .04) * pow(max(dot(d, SUN), 0.), 5.);
  vec3 night = mix(vec3(.095, .145, .245), vec3(.018, .032, .088), smoothstep(.0, .6, up));
  night += vec3(.09, .11, .15) * pow(max(dot(d, MOON), 0.), 9.);
  return mix(night, day, uDay);
}
float mist(vec3 p) {
  float far = length(p - uCam);
  float low = exp(-max(p.y, 0.) * .30);
  return 1. - exp(-far * mix(.012, .0135, uDay) * (.5 + low));
}
vec4 done(vec3 c, vec3 p) {
  float m = mist(p);
  c = mix(c, air(normalize(p - uCam) * vec3(1., .4, 1.)), m);
  float a = (1. - uOpen * smoothstep(.16, .52, m)) * (1. - uGone);
  return vec4(c * a, a);
}
vec3 lit(vec3 skin, vec3 n, vec3 p, float open) {
  float sun = max(dot(n, mix(MOON, SUN, uDay)), 0.) * open;
  vec3 look = normalize(uCam - p);
  float edge = pow(1. - abs(dot(n, look)), 3.) * .5;
  vec3 day = mix(vec3(.34, .41, .44), vec3(.78, .86, .92), n.y * .5 + .5) + vec3(1.05, .95, .74) * sun + vec3(.5, .52, .46) * edge;
  vec3 night = mix(vec3(.050, .072, .125), vec3(.14, .19, .30), n.y * .5 + .5) + vec3(.25, .33, .48) * sun + vec3(.15, .20, .31) * edge;
  return skin * mix(night, day, uDay);
}
`;

/** Rock ledges and the banks. `deep` is how far under the water a place is, how far the nearer bank is, and how
 *  far the nearest crack in the rock. */
export const LAND_VERT = /* glsl */ `
attribute vec3 deep;
varying vec3 vP, vN, vDeep;
void main() {
  vP = position;
  vN = normal;
  vDeep = deep;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${SHOALS}
varying vec3 vP, vN, vDeep;
void main() {
  // close by, the rock is pitted: its light breaks up
  vec2 pit = vec2(noise(vP.xz * 9.) + noise(vP.xz * 27.) * .5, noise(vP.xz * 9. + 5.3) + noise(vP.xz * 27. + 1.7) * .5) - .75;
  vec3 n = normalize(vN + vec3(pit.x, 0., pit.y) * .55 * exp(-length(vP - uCam) * .06));
  float grain = cloud(vP.xz * vec2(1.1, 2.9)), fine = noise(vP.xz * 23.) * .6 + noise(vP.xz * 61.) * .4;
  // each plate of the ledge has its own height, and so its own tone
  float own = mix(.5, fract(vP.y * 23.), smoothstep(.19, .23, vDeep.z));
  vec3 rock = mix(vec3(.36, .33, .29), vec3(.66, .62, .54), grain * .6 + own * .45);
  // thin beds, seen where a plate's edge is broken, and pits and lichen on its top
  float bed = noise(vec2(vP.x * .7 + vP.z * .3, vP.y * 70.));
  rock *= mix(1., .72 + bed * .36, smoothstep(.75, .35, n.y));
  rock *= .70 + fine * .5 + (noise(vP.xz * 140.) - .5) * .22;
  // hairline cracks
  rock *= 1. - .38 * smoothstep(.035, .0, abs(noise(vP.xz * 2.3 + 11.) - .5)) * smoothstep(.02, .12, vP.y);
  rock = mix(rock, vec3(.72, .71, .64), smoothstep(.60, .78, noise(vP.xz * 6.5) * .6 + noise(vP.xz * 2.1 + 9.) * .5) * .5 * smoothstep(.6, .9, n.y));
  rock *= mix(.55, 1., smoothstep(.01, .13, vDeep.z));
  float moss = smoothstep(.46, .66, cloud(vP.xz * 1.9) + n.y * .2 - .1) * smoothstep(.07, .2, vP.y);
  rock = mix(rock, mix(vec3(.19, .26, .10), vec3(.41, .47, .20), fine), moss * .5);
  // wet and dark at the water's edge, and green with weed under it
  rock = mix(rock, rock * vec3(.38, .43, .37), smoothstep(.075, .012, vP.y));
  rock = mix(rock, vec3(.13, .17, .09), smoothstep(.0, -.2, vP.y) * .7);
  vec3 grass = mix(vec3(.15, .23, .08), vec3(.37, .47, .17), cloud(vP.xz * 2.3) * .7 + fine * .4);
  vec3 litter = mix(vec3(.24, .185, .12), vec3(.43, .34, .21), fine);
  vec3 soil = mix(litter, grass, smoothstep(.30, .58, cloud(vP.xz * .7 + 4.)));
  vec3 skin = mix(rock, soil, smoothstep(-2.2, .6, vDeep.y) * smoothstep(.3, .8, vP.y));
  gl_FragColor = done(lit(skin, n, vP, .9), vP);
}
`;

/** The river, drawn over its bed. */
export const WATER_VERT = /* glsl */ `
attribute vec3 deep;
varying vec3 vP, vDeep;
void main() {
  vP = position;
  vDeep = deep;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const WATER_FRAG = /* glsl */ `
${SHOALS}
varying vec3 vP, vDeep;
void main() {
  vec3 d = normalize(vP - uCam);
  float far = length(vP - uCam), deep = max(vDeep.x, 0.);
  float thin = smoothstep(.34, .06, deep);
  vec2 q = vP.xz;
  // it runs toward +z, and quicker over the ledges
  float run = uTime * .42;
  float r = noise(vec2(q.x * 1.5, q.y * 2.4 - run * 2.)) + noise(vec2(q.x * 4.1 + uTime * .06, q.y * 6.2 - run * 3.6)) * .5 - .75;
  r += (noise(vec2(q.x * 11., q.y * 15. - run * 7.)) - .5) * .6 * exp(-far * .07);
  r *= .6 + thin * .7;
  vec3 up = normalize(vec3(d.x + r * .12, max(-d.y, .03) + r * .08, d.z + r * .05));
  // what stands in the water: the sky, and under it the trees of both banks, taller near each bank
  float bank = smoothstep(-11., -1.5, vDeep.y);
  vec3 trees = mix(vec3(.018, .034, .048), vec3(.115, .215, .105), uDay);
  trees = mix(trees, air(vec3(d.x, .0, d.z)), min(far * .009, .72));
  float line = mix(.07, .50, bank * bank) + (noise(vec2(q.x * .30 + up.x * 5., 3.)) - .5) * .12;
  vec3 c = mix(trees, air(up) * mix(1., .93, uDay), smoothstep(line, line + .13, up.y + r * .10));
  // the bed shows where the water is thin, and when it is looked straight down into: plates of rock, each its
  // own tone, dark cracks between them, and by day the net of light the ripples throw on it
  vec2 w = q + r * .22;
  vec3 stone = mix(vec3(.42, .37, .26), vec3(.21, .25, .15), smoothstep(.06, .34, deep)) * (.55 + .5 * mix(.5, fract(deep * 23.), smoothstep(.19, .23, vDeep.z))) * (.8 + .4 * noise(w * 7.));
  stone *= mix(.72, 1., smoothstep(.0, .12, vDeep.z));
  float net = pow(1. - abs(noise(w * 2.6 + vec2(0., -run * 1.4)) + noise(w * 5.3 + vec2(run * .4, -run * 2.)) * .5 - .75) * 1.5, 6.);
  stone += vec3(.30, .28, .18) * clamp(net, 0., 1.) * uDay * (.5 + thin);
  stone = mix(stone * vec3(.10, .15, .28), stone, uDay);
  float graze = pow(1. - min(1., abs(d.y)), 2.6);
  c = mix(stone, c, mix(.30, .96, graze) * mix(1., .70, thin));
  // each ripple has a light side and a dark one
  float small_ = noise(vec2(q.x * 7., q.y * 13. - run * 6.)) + noise(vec2(q.x * 17. + run, q.y * 29. - run * 11.)) * .5 - .75;
  c *= 1. + small_ * mix(.16, .30, uDay) * exp(-far * .05);
  c = mix(c, c * vec3(.86, 1.02, .98), .5 * uDay);
  // sun on the ripples, or the moon's path
  vec3 light = mix(MOON, SUN, step(.5, uDay));
  float glint = pow(max(dot(reflect(d, normalize(vec3(r * .5, 1., r * .36))), light), 0.), mix(60., 190., uDay));
  c += glint * mix(vec3(.46, .56, .76), vec3(1., .95, .80), uDay) * mix(1., 1.1, uDay);
  // white water where it breaks over the edge of a plate, and a thin, broken line of foam round every rock
  float streak = noise(vec2(q.x * 2.6, q.y * .8 - run * 1.9)) * .6 + noise(vec2(q.x * 6., q.y * 2.1 - run * 3.2)) * .4;
  float rush = smoothstep(.10, .03, vDeep.z) * smoothstep(.05, .30, deep) * .7 + thin * .28;
  float foam = smoothstep(.62, .82, streak * .78 + rush * .40) * (.55 + .45 * noise(q * vec2(9., 4.) - vec2(0., run * 5.)));
  foam = max(foam, smoothstep(.028, .004, deep) * smoothstep(.25, .6, noise(vec2(q.x * 7., q.y * 7. - run * 2.))));
  c = mix(c, mix(vec3(.36, .44, .58), vec3(.965, .965, .93), uDay), foam * .8);
  gl_FragColor = done(c, vP);
}
`;

/** Lilies and trees. tint.x says what a piece is made of (shapes.ts), tint.y how light it is, tint.z marks the
 *  throat of a flower. */
export const PLANT_VERT = /* glsl */ `
${SHOALS}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vTint;
varying float vSpot;
void main() {
  float c = cos(own.x), s = sin(own.x);
  vec3 p = position * at.w;
  // the current pulls at what stands in it, and the wind at the rest
  float give = own.z * max(p.y, 0.);
  p.xz += vec2(sin(uTime * .9 + own.y * 6. + p.y * .7), cos(uTime * .7 + own.y * 9.) + .6) * give * .012;
  p.y += sin(uTime * 1.3 + own.y * 5. + p.x * 2.) * own.z * length(p.xz) * .008;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = vec3(tint.xy, own.y);
  vSpot = tint.z;
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const PLANT_FRAG = /* glsl */ `
${SHOALS}
varying vec3 vP, vN, vTint;
varying float vSpot;
void main() {
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  float kind = vTint.x, light = vTint.y, seed = fract(vTint.z * 7.3);
  if ((kind > 1.5 && kind < 4.5) && dot(n, look) < 0.) n = -n;
  vec3 skin, c;
  float open = 1.;
  // against the light a leaf glows
  float through = pow(max(dot(-look, SUN), 0.), 2.) * uDay;
  if (kind < .5) skin = mix(vec3(.21, .175, .14), vec3(.36, .29, .22), light);
  else if (kind < 1.5) {
    vec3 dark = mix(vec3(.030, .078, .035), vec3(.045, .085, .030), seed);
    vec3 pale = mix(vec3(.22, .40, .12), vec3(.36, .47, .13), seed);
    skin = mix(dark, pale, light) * (.92 + through * .9 * light);
    open = .85;
  } else if (kind < 2.5) skin = mix(vec3(.035, .115, .045), vec3(.19, .40, .13), light) * (1. + through * .6);
  else if (kind < 3.5) skin = mix(mix(vec3(.80, .84, .80), vec3(1., 1., .975), light), vec3(.80, .86, .36), smoothstep(.25, 1., vSpot) * .8);
  else if (kind < 4.5) skin = mix(vec3(.90, .52, .08), vec3(1., .74, .16), light);
  else {
    skin = mix(vec3(.035, .095, .050), vec3(.22, .37, .15), light) * (1. + through * .5);
    open = .9;
  }
  c = lit(skin, n, vP, open);
  if (kind > 1.5 && kind < 2.5) c += mix(vec3(.03, .04, .06), vec3(.20, .22, .20), uDay) * pow(max(dot(reflect(-look, n), SUN), 0.), 14.);
  // a petal is thin: it is nearly as light in its own shade, and by night it is the palest thing on the river
  if (kind > 2.5 && kind < 4.5) c = mix(skin * vec3(.40, .48, .68) + c * .9, skin * (.80 + through * .12) * vec3(1., .995, .97) * .52 + c * .44, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** The heron. uAt is where it stands and which way it looks; uTuck draws its neck in, the way it sleeps. */
export const BIRD_VERT = /* glsl */ `
uniform vec4 uAt;
uniform float uTuck, uTurn, uSize, uNod;
attribute vec2 part;
varying vec3 vP, vN, vOwn;
varying float vPart;
void main() {
  vec3 p = position, n = normal;
  vOwn = position;
  vPart = part.x;
  float f = part.y;
  // asleep: its neck folded onto its back, its bill on its chest
  p.y -= uTuck * f * (p.y - .98) * .62;
  p.x -= uTuck * f * .10;
  // awake: it leans its neck out and brings it back, and turns its head
  p.x += uNod * f * (p.y - .88) * .22;
  p.y -= uNod * f * .035;
  float a = uTurn * f, ca = cos(a), sa = sin(a);
  p.x -= .19; p.xz = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca); p.x += .19;
  n.xz = vec2(n.x * ca - n.z * sa, n.x * sa + n.z * ca);
  float c = cos(uAt.w), s = sin(uAt.w);
  p *= uSize;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + uAt.xyz;
  vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const BIRD_FRAG = /* glsl */ `
${SHOALS}
varying vec3 vP, vN, vOwn;
varying float vPart;
void main() {
  // nothing of it shows under the water
  if (vP.y < 0.) discard;
  vec3 n = normalize(vN), o = vOwn;
  float feather = noise(vec2(o.x * 60. + o.y * 40., o.y * 26. + o.z * 30.));
  vec3 skin;
  if (vPart < .5) {
    // slate above, paler and streaked below
    skin = mix(vec3(.25, .30, .38), vec3(.37, .43, .52), feather * .6 + smoothstep(.66, .82, o.y) * .4);
    skin = mix(skin, mix(vec3(.17, .17, .19), vec3(.62, .62, .60), feather), smoothstep(.70, .62, o.y) * smoothstep(-.2, .0, o.x) * .7);
  } else if (vPart < 1.5) {
    // a gray neck, pale down its front with dark flecks, and a white face under a black cap
    skin = mix(vec3(.43, .41, .43), vec3(.60, .58, .58), feather);
    float front = smoothstep(.020, .006, abs(o.z)) * step(o.y, 1.25) * step(.0, n.x + .3);
    float fleck = step(.62, noise(vec2(o.y * 130., o.z * 300.)));
    skin = mix(skin, mix(vec3(.86, .86, .83), vec3(.14, .13, .15), fleck), front * .85);
    float face = smoothstep(1.262, 1.285, o.y + (o.x - .2) * .25);
    skin = mix(skin, vec3(.95, .95, .93), face);
    skin = mix(skin, vec3(.05, .05, .07), face * smoothstep(1.318, 1.328, o.y) * step(.008, abs(o.z)));
    float eye = length(vec2(o.x - .292, o.y - 1.309));
    skin = mix(skin, vec3(.92, .78, .12), smoothstep(.0105, .0085, eye) * step(.018, abs(o.z)));
    skin = mix(skin, vec3(.02), smoothstep(.0055, .004, eye) * step(.018, abs(o.z)));
  } else if (vPart < 2.5) skin = mix(vec3(.86, .66, .18), vec3(.52, .44, .22), smoothstep(1.285, 1.30, o.y + (o.x - .33) * .07));
  else if (vPart < 3.5) skin = mix(vec3(.30, .27, .22), vec3(.15, .15, .14), smoothstep(.62, .40, o.y));
  else if (vPart < 4.5) skin = vec3(.05, .05, .07);
  else if (vPart < 5.5) {
    // the wing: blue-gray coverts, each feather edged paler, a black shoulder, and dark flight feathers behind
    float row = noise(vec2(o.x * 34. - o.y * 20., o.y * 9.));
    skin = mix(vec3(.24, .29, .37), vec3(.42, .49, .58), row);
    skin = mix(skin, vec3(.11, .12, .16), smoothstep(-.14, -.34, o.x) * .85);
    skin = mix(skin, vec3(.07, .07, .09), smoothstep(.07, .11, o.x) * smoothstep(.80, .83, o.y));
  } else skin = mix(vec3(.55, .56, .58), vec3(.84, .84, .82), feather);
  vec3 c = lit(skin, n, vP, 1.);
  c = mix(c * 1.5, c * .88, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** All round: a spring morning's cloud, or the stars and the moon; and the wooded ridges past the river. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${SHOALS}
varying vec3 vP;
${STARS}
void main() {
  vec3 d = normalize(vP - uCam);
  vec3 c = air(d);
  float turn = atan(d.x, -d.z);
  float puff = smoothstep(.36, .70, cloud(vec2(turn * 2.1 + uTime * .004, d.y * 5.2) + 21.)) * smoothstep(.02, .30, d.y);
  c = mix(c, vec3(.985, .98, .965), puff * .8 * uDay);
  c = mix(c, vec3(.17, .21, .31), puff * .30 * (1. - uDay));
  c += stars(d) * (1. - uDay) * smoothstep(.02, .30, d.y) * (1. - puff * .7);
  float moon = dot(d, MOON);
  c += (smoothstep(.99955, .99972, moon) * vec3(.96, .95, .88) + pow(max(moon, 0.), 900.) * vec3(.22, .26, .34)) * (1. - uDay);
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float ridge = .060 - k * .022 - uCam.y * .004 + (noise(vec2(turn * (1.3 + k) + k * 9., k)) - .3) * .05;
    // the tops of the trees
    ridge += noise(vec2(turn * (70. + k * 50.), k * 3.)) * (.007 + k * .004) + noise(vec2(turn * (17. + k * 9.), k * 5.)) * .012;
    vec3 hill = mix(mix(vec3(.070, .100, .165), vec3(.042, .064, .105), k), mix(vec3(.66, .77, .74), vec3(.47, .61, .52), k), uDay);
    c = mix(c, mix(hill, air(vec3(d.x, 0., d.z)), smoothstep(.07, -.03, d.y) * .5), smoothstep(.004, -.004, d.y - ridge));
  }
  float a = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

/** Fireflies over the banks and the flowers by night; by day the same specks are seed fluff in the sun. */
export const FLY_VERT = /* glsl */ `
${SHOALS}
uniform float uPx;
attribute vec4 own;
varying float vA;
void main() {
  vec3 p = position + vec3(sin(uTime * .31 + own.x * 20.), sin(uTime * .23 + own.z * 9.) * .35, cos(uTime * .27 + own.w * 13.)) * .7;
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  float blink = pow(max(sin(uTime * (.7 + own.y) + own.x * 40.), 0.), 5.);
  vA = mix(blink, .22, uDay) * smoothstep(.6, 2.5, far) * (1. - smoothstep(.2, .6, mist(p)));
  gl_PointSize = clamp(uPx * mix(.11, .045, uDay) / far, 1.5, uPx * .03);
  gl_Position = projectionMatrix * v;
}
`;
export const FLY_FRAG = /* glsl */ `
${SHOALS}
varying float vA;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = (pow(max(1. - r, 0.), 2.2) + smoothstep(.35, .0, r) * .8) * vA * (1. - uOpen) * (1. - uGone);
  if (a < .004) discard;
  vec3 c = mix(vec3(.82, 1., .32), vec3(1., 1., .96), uDay);
  gl_FragColor = vec4(c * a, a * uDay);
}
`;

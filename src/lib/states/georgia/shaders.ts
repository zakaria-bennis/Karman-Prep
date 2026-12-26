/*
 * How the orchard is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * uSeason goes from 0 (March, every branch in flower) to 1 (June, the fruit ripe), with the page. uDay goes from 0
 * (night, dark mode) to 1 (morning, light mode). `air` is the sky's color looking a given way, and `done` puts a
 * length of it in front of a thing. uOpen clears the far air at the page's end, so Karman's valley stands past the
 * last trees, and uGone takes away what is left.
 */
import { STARS } from "../stars";

export const ORCHARD = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone, uSeason;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(-.42, .55, -.30));
const vec3 MOON = normalize(vec3(.26, .33, -1.));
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
  vec3 day = mix(vec3(.985, .905, .835), vec3(.42, .655, .875), smoothstep(-.02, .50, up));
  day = mix(day, vec3(1., .955, .85), .55 * pow(max(dot(d, normalize(vec3(-.42, .30, -1.))), 0.), 5.));
  vec3 night = mix(vec3(.150, .150, .285), vec3(.024, .030, .092), smoothstep(.0, .62, up));
  night += vec3(.16, .17, .24) * pow(max(dot(d, MOON), 0.), 9.);
  return mix(night, day, uDay);
}
vec4 done(vec3 c, vec3 p) {
  float far = length(p - uCam);
  float m = 1. - exp(-max(far - 2., 0.) * mix(.030, .034, uDay));
  c = mix(c, air(normalize(p - uCam) * vec3(1., .5, 1.)), m);
  float a = (1. - uOpen * smoothstep(.30, .62, m)) * (1. - uGone);
  return vec4(c * a, a);
}
/** \`thin\` is how much light comes through from behind, as it does through a petal or a leaf. */
vec3 lit(vec3 skin, vec3 n, vec3 p, float open, float thin) {
  vec3 look = normalize(uCam - p);
  float sun = max(dot(n, SUN), 0.) * open, moon = max(dot(n, MOON), 0.) * open;
  float back = max(dot(-n, SUN), 0.) * thin, moonBack = max(dot(-n, MOON), 0.) * thin;
  float sky = n.y * .5 + .5;
  vec3 day = mix(vec3(.50, .41, .37), vec3(.74, .80, .90), sky) + vec3(1.02, .88, .66) * (sun + back * .75);
  vec3 night = mix(vec3(.10, .10, .17), vec3(.19, .22, .37), sky) + vec3(.40, .46, .66) * (moon + moonBack * .8);
  float edge = pow(1. - abs(dot(n, look)), 3.);
  return skin * (mix(night, day, uDay) + edge * mix(vec3(.10, .12, .19), vec3(.24, .21, .17), uDay));
}
`;

/** The ground: red clay under the trees, mown grass between the rows, and the petals that have come down. */
export const LAND_VERT = /* glsl */ `
varying vec3 vP, vN;
void main() {
  vP = position;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${ORCHARD}
uniform float uRow;
varying vec3 vP, vN;
void main() {
  vec3 n = normalize(vN);
  float far = length(vP - uCam);
  // how far from the nearest row of trees: 0 at the trunks, 1 in the middle of the grass
  float row = 1. - abs(fract(vP.x / uRow + .5) - .5) * 2.;
  float ragged = (cloud(vP.xz * 1.3) - .47) * .5 + (noise(vP.xz * 9.) - .5) * .14;
  float grass = smoothstep(.40, .52, row + ragged);
  float clods = cloud(vP.xz * 3.1) * .7 + noise(vP.xz * 17.) * .2 + noise(vP.xz * 43.) * .1 * smoothstep(9., 2., far);
  vec3 clay = mix(vec3(.37, .145, .085), vec3(.68, .345, .215), clods * 1.15);
  // blades close by, a soft pile farther off
  float near = smoothstep(9., 2., far);
  float blade = noise(vec2(vP.x * 46. + noise(vP.xz * 7.) * 3., vP.z * 13.)) * .6 + noise(vec2(vP.x * 110., vP.z * 30.)) * .4;
  vec3 green = mix(vec3(.155, .245, .10), vec3(.42, .50, .215), cloud(vP.xz * .7 + 4.) * .62 + .12 + (blade - .5) * .5 * near);
  vec3 skin = mix(clay, green, grass);
  // petals: a few still coming down in flower, most of them just after, and gone by summer
  float fall = smoothstep(-.1, .30, uSeason) * (1. - smoothstep(.42, .72, uSeason));
  float drift = smoothstep(.30, .75, cloud(vP.xz * .9 + 9.) + (1. - abs(row - .35)) * .22);
  float one = 0., tone = 0.;
  for (int i = 0; i < 3; i++) {
    float k = float(i), turn = k * 1.1 + .4;
    vec2 g = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vP.xz * (6.5 + k * 1.7) + k * 7.3;
    vec2 cell = floor(g), f = fract(g) - .5;
    float h = hash(cell + k * 13.), a = h * 40.;
    vec2 off = (vec2(hash(cell + 4.1), hash(cell + 9.2)) - .5) * .7, q = f - off;
    q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
    float here = smoothstep(.15, .09, length(q * vec2(1., 1.45))) * step(1. - (.12 + .62 * drift) * fall, h);
    one = max(one, here);
    tone = mix(tone, hash(cell + 2.), here);
  }
  float many = drift * fall * .34;
  vec3 pink = mix(vec3(.80, .46, .53), vec3(.90, .67, .71), tone);
  skin = mix(skin, pink, mix(many, one, smoothstep(15., 6., far)));
  // the trees' shade, broken by the light that comes through
  float shade = smoothstep(.85, .30, row);
  float gaps = smoothstep(.42, .62, cloud(vP.xz * 1.15 + vec2(uTime * .012, 2.)));
  float open = mix(1., .18 + .82 * gaps, shade * mix(.55, .9, uSeason));
  skin *= 1. - .30 * smoothstep(.22, .0, row);
  gl_FragColor = done(lit(skin, n, vP, open, 0.), vP);
}
`;

/** Trees and the branches close by. tint.x says what a piece is made of (shapes.ts), tint.y how light it is. Each
 *  flower, leaf and peach opens from its own heart, in its own time. */
export const PLANT_VERT = /* glsl */ `
${ORCHARD}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint, heart;
varying vec3 vP, vN, vOwn;
varying vec4 vTint;
varying vec2 vSpot;
void main() {
  float late = hash(heart.xz * 31.7 + heart.y * 17.3 + own.y * 9.), kind = tint.x;
  float grown = 1.;
  if (kind > 3.5 || (kind > 1.5 && kind < 2.5)) grown = 1. - smoothstep(.20 + late * .26, .30 + late * .26, uSeason);
  else if (kind > 2.5) grown = smoothstep(.40 + late * .12, .86 + late * .1, uSeason);
  else if (kind > .5) grown = smoothstep(.16 + late * .22, .46 + late * .24, uSeason);
  vec3 p = heart + (position - heart) * grown;
  vOwn = (position - heart) * at.w;
  float c = cos(own.x), s = sin(own.x);
  p *= at.w;
  float air_ = sin(uTime * .9 + own.y * 6. + p.x * .7 + p.y) + .5 * sin(uTime * 2.1 + own.y * 11. + p.z * 2.);
  p += vec3(.012, .006, .008) * air_ * own.z * length(heart) * at.w;
  // each leaf and petal stirs by itself
  if (kind > .5 && (kind < 2.5 || kind > 3.5)) p.y += sin(uTime * 2.4 + late * 40.) * .06 * own.z * length(position - heart) * at.w;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = vec4(tint.xy, late, grown);
  vSpot = vec2(floor(tint.z + .003) / 200., fract(tint.z + .003) / .99);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const PLANT_FRAG = /* glsl */ `
${ORCHARD}
varying vec3 vP, vN, vOwn;
varying vec4 vTint;
varying vec2 vSpot;
void main() {
  float kind = vTint.x, light = vTint.y, late = vTint.z;
  if (vTint.w < .02) discard;
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  if (kind < 2.5 && dot(n, look) < 0.) n = -n;
  vec3 skin;
  float thin = 0., open = 1., far = length(vP - uCam);
  if (kind < .5) {
    // a peach tree's bark is banded round, with pale marks
    float turn = vSpot.x * 6.2832, up = vSpot.y * 2.6;
    float band = noise(vec2(cos(turn) * 1.6 + up * 5., up * 85. + sin(turn) * 2.));
    float mark = smoothstep(.72, .80, noise(vec2(turn * 2.2, up * 130.)));
    skin = mix(vec3(.215, .135, .125), vec3(.44, .315, .275), band * .75 + noise(vOwn.xy * 30.) * .25);
    skin = mix(skin, vec3(.60, .49, .42), mark * .45 * smoothstep(14., 4., far));
  } else if (kind < 1.5) {
    float k = vSpot.x, half_ = abs(vSpot.y - .5) * 2.;
    float edge = pow(sin(3.1416 * pow(clamp(k * .97 + .03, 0., 1.), .82)), .72);
    if (half_ > max(edge, smoothstep(12., 30., far) * .8)) discard;
    vec3 young = mix(vec3(.31, .43, .15), vec3(.48, .57, .24), light), full = mix(vec3(.10, .215, .085), vec3(.29, .42, .15), light);
    skin = mix(young, full, smoothstep(.35, .8, uSeason));
    float vein = smoothstep(.10, .03, half_) + .45 * smoothstep(.16, .04, abs(fract(k * 11. - half_ * 1.6) - .5)) * smoothstep(.95, .3, half_);
    skin = mix(skin, skin * 1.5 + .05, vein * .5 * smoothstep(7., 2.5, far));
    n = normalize(n + vec3(0., .25, 0.));
    thin = .55;
  } else if (kind < 2.5) {
    // deep pink at the throat, paler to the edge
    skin = mix(vec3(.86, .28, .43), vec3(.99, .735, .805), smoothstep(.0, .62, light));
    skin = mix(skin, vec3(1., .835, .87), late * .45);
    n = normalize(n + vec3(0., .5, .15));
    thin = .5;
  } else if (kind < 3.5) {
    float ripe = smoothstep(.62 + late * .1, .97, uSeason);
    float fuzz = noise(vOwn.xy * 160. + vOwn.z * 90.), patch_ = cloud(vOwn.xy * 5.5 + vOwn.z * 4. + late * 9.);
    vec3 green = mix(vec3(.46, .55, .20), vec3(.68, .70, .34), patch_);
    float red = smoothstep(-.35, .75, dot(n, SUN) * .75 + n.x * -.25 + patch_ * .9 - .35 + (light - .5) * .5);
    vec3 gold = mix(vec3(.985, .70, .30), vec3(.80, .185, .14), red);
    gold = mix(gold, vec3(.62, .09, .11), smoothstep(.72, 1., red) * .5);
    skin = mix(green, gold, ripe) * (.94 + fuzz * .12);
    open = .85;
  } else if (kind < 4.5) skin = mix(vec3(.94, .72, .76), vec3(.93, .62, .24), step(.5, light));
  else {
    vec2 q = vSpot * 2. - 1.;
    float r = length(q), a = atan(q.y, q.x) + late * 6.28, petal = abs(cos(a * 2.5));
    if (r > mix(.52 + .46 * pow(petal, .55), .93, smoothstep(10., 22., far))) discard;
    skin = mix(vec3(.80, .22, .38), vec3(.985, .70, .78), smoothstep(.08, .52, r));
    skin = mix(skin, vec3(1., .83, .87), late * .5);
    skin *= 1. - .22 * smoothstep(.5, .1, petal) * smoothstep(.25, .6, r);
    skin = mix(skin, vec3(.93, .66, .30), smoothstep(.17, .10, abs(r - .16)) * .5);
    // each one is a little cup
    n = normalize(n + vec3(q.x, 0., q.y) * .35 + vec3(0., .75, 0.));
    thin = .5;
  }
  vec3 c = lit(skin, n, vP, open, thin);
  if (kind > 2.5 && kind < 3.5) {
    // the bloom on its skin catches the light all round the edge
    float rim = pow(1. - max(dot(n, look), 0.), 2.4);
    c += mix(vec3(.10, .12, .20), vec3(.30, .20, .15), uDay) * rim;
  }
  if ((kind > 1.5 && kind < 2.5) || kind > 4.5) c = mix(c * vec3(1.62, 1.40, 1.18), min(c * vec3(.80, .74, .74) + vec3(.13, .085, .10), vec3(1.)), uDay);
  gl_FragColor = done(c, vP);
}
`;

/** The swallowtail: uAt is where it stands and which way it looks, uFold how far its wings are up. */
export const WING_VERT = /* glsl */ `
${ORCHARD}
uniform vec4 uAt;
uniform float uSize, uFold;
attribute vec3 tint;
attribute float side;
varying vec3 vP, vN, vOwn;
varying float vPart;
void main() {
  vec3 p = position, n = normal;
  vOwn = p; vPart = tint.x;
  if (tint.x < 1.5) {
    float a = uFold * (tint.x > .5 ? .92 : 1.) + p.z * p.z * .22;
    p = vec3(p.x, p.y + p.z * sin(a), p.z * cos(a));
    n = vec3(0., cos(a), -sin(a));
  }
  p.z *= side; n.z *= side;
  // it stands a little head up
  float t = .32, ct = cos(t), st = sin(t);
  p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
  n = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);
  float c = cos(uAt.w), s = sin(uAt.w);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) * uSize + uAt.xyz;
  vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const WING_FRAG = /* glsl */ `
${ORCHARD}
varying vec3 vP, vN, vOwn;
varying float vPart;
float band(float v, float at, float half_) { return smoothstep(half_, half_ * .55, abs(v - at)); }
void main() {
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  if (dot(n, look) < 0.) n = -n;
  vec3 yellow = mix(vec3(.985, .80, .27), vec3(.96, .70, .16), noise(vOwn.xz * 9.)), black = vec3(.055, .045, .055), skin;
  vec2 q = vOwn.xz;
  if (vPart > 1.5) skin = mix(black, yellow * .8, step(.55, abs(sin(atan(vOwn.z, vOwn.y) * 1.5))) * .7);
  else if (vPart < .5) {
    // four tiger stripes down from the front edge, and a dark border with a row of yellow spots
    float front = q.x - .18 - (q.y - .02) * .70, out_ = q.y - .10 * (q.x - .3);
    float rim = smoothstep(.545, .565, out_ + (q.x - .2) * .06);
    float stripe = 0.;
    stripe = max(stripe, band(out_, .16, .026) * smoothstep(-.24, -.18, front));
    stripe = max(stripe, band(out_, .27, .024) * smoothstep(-.17, -.12, front));
    stripe = max(stripe, band(out_, .37, .020) * smoothstep(-.12, -.07, front));
    stripe = max(stripe, band(out_, .47, .018) * smoothstep(-.13, -.08, front));
    stripe = max(stripe, smoothstep(-.035, -.012, front));
    vec2 s = vec2(fract(q.x * 11.) - .5, (out_ - .625) * 13.);
    skin = mix(yellow, black, max(rim, stripe));
    skin = mix(skin, yellow, rim * smoothstep(.36, .24, length(s)));
  } else {
    float r = length((q - vec2(.0, .02)) * vec2(1.05, 1.)), rim = smoothstep(.385, .405, r);
    float stripe = band(q.y - q.x * .25, .10 + .02, .018) * step(-.3, q.x);
    skin = mix(yellow, black, max(rim, stripe));
    float a = atan(q.y, -q.x) * 7.;
    skin = mix(skin, yellow, rim * smoothstep(.34, .2, length(vec2(fract(a) - .5, (r - .475) * 11.))));
    skin = mix(skin, vec3(.30, .46, .78), smoothstep(.028, .012, abs(r - .425)) * step(q.x, -.08) * .85);
    skin = mix(skin, vec3(.88, .32, .12), smoothstep(.038, .024, length(q - vec2(-.335, .17))));
  }
  vec3 c = lit(skin, n, vP, 1., .6);
  c = mix(c * 1.35, c, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** All round: a spring sky, or the moon and stars, and the soft low hills of the Piedmont. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${ORCHARD}
varying vec3 vP;
${STARS}
void main() {
  vec3 d = normalize(vP - uCam);
  vec3 c = air(d);
  float turn = atan(d.x, -d.z);
  float puff = smoothstep(.44, .62, cloud(vec2(turn * 1.9 + uTime * .003, d.y * 5.2) + 21.)) * smoothstep(.03, .26, d.y);
  c = mix(c, mix(vec3(.20, .21, .36), vec3(1., .965, .925), uDay), puff * mix(.30, .82, uDay));
  c += stars(d) * (1. - uDay) * smoothstep(.04, .30, d.y) * (1. - puff * .7);
  float off = length(d - MOON);
  float face = smoothstep(.0505, .0480, off);
  vec3 moon = vec3(.97, .95, .885) * (.90 + .12 * smoothstep(.35, .65, cloud((d.xy - MOON.xy) * 34. + 5.)));
  c = mix(c, moon, face * (1. - uDay));
  c += vec3(.38, .39, .50) * exp(-off * 9.) * (1. - uDay) * (1. - face);
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float ridge = .058 - k * .030 + noise(vec2(turn * (3. + k * 2.) + k * 9., k)) * .042 + noise(vec2(turn * (60. + k * 40.), k * 3.)) * .007;
    vec3 hill = mix(mix(vec3(.105, .115, .215), vec3(.075, .080, .150), k), mix(vec3(.70, .765, .775), vec3(.58, .67, .56), k), uDay);
    c = mix(c, mix(hill, air(vec3(d.x, 0., d.z)), .35), smoothstep(.003, -.003, d.y - ridge));
  }
  float a = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

/** Petals in the air, turning over as they come down. */
export const PETAL_VERT = /* glsl */ `
${ORCHARD}
uniform float uPx;
attribute vec4 own;
varying vec3 vP;
varying vec3 vLook;
void main() {
  // a box of air that goes with the visitor
  vec3 box = vec3(9., 4.6, 10.);
  vec3 p = position * box;
  p.y -= uTime * (.16 + own.x * .16);
  p.x += uTime * .20 + sin(uTime * (.5 + own.y * .5) + own.z * 6.28) * .34;
  p.z += sin(uTime * .4 + own.w * 6.28) * .3;
  vec3 low = uCam + vec3(-4.5, -2.0, -10.4);
  p = low + mod(p - low, box);
  vP = p;
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  // most of them fall as the flowers go over
  float share = mix(.42, 1., smoothstep(.05, .30, uSeason)) * (1. - smoothstep(.46, .66, uSeason));
  float on = step(own.w, share) * smoothstep(.5, 1.3, far) * smoothstep(10.2, 7., far);
  vLook = vec3(uTime * (1.1 + own.x) + own.y * 6.28, own.z * 6.28 + uTime * .4, on);
  gl_PointSize = on * uPx * (.050 + own.y * .022) / far;
  gl_Position = projectionMatrix * v;
}
`;
export const PETAL_FRAG = /* glsl */ `
${ORCHARD}
varying vec3 vP;
varying vec3 vLook;
void main() {
  if (vLook.z < .01) discard;
  vec2 q = (gl_PointCoord - .5) * 2.;
  float c = cos(vLook.y), s = sin(vLook.y);
  q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  float turn = sin(vLook.x), flat_ = max(abs(turn), .16);
  q.y /= flat_;
  float r = length(q * vec2(1.25 - q.y * .25, 1.05));
  float a = smoothstep(1., .82, r) * vLook.z;
  if (a < .01) discard;
  vec3 day = mix(vec3(.945, .60, .69), vec3(1., .865, .895), .5 + .5 * turn), night = mix(vec3(.36, .31, .47), vec3(.66, .62, .80), .5 + .5 * turn);
  vec4 o = done(mix(night, day, uDay), vP);
  gl_FragColor = o * a;
}
`;

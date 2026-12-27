/*
 * How Blackwater Falls is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * The river is the color of tea, from the needles of hemlock and red spruce that fall in it, so the thin edges of
 * the falls glow amber and only the broken water is white. Everything stands in the same mist: `air` is the sky's
 * color looking a given way, and `done` puts a length of mist in front of a thing.
 *
 * uDay goes from 0 (night, dark mode) to 1 (morning, light mode). uOpen clears the far mist at the page's end, so
 * Karman's valley stands past the top of the falls, and uGone takes away what is left.
 */
export const FALLS = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone;
uniform vec3 uCam, uFoot;
const vec3 SUN = normalize(vec3(-.46, .62, .28));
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
  vec3 day = mix(vec3(.865, .905, .915), vec3(.60, .755, .865), smoothstep(.02, .75, up));
  day += vec3(.10, .07, .02) * pow(max(dot(d, normalize(vec3(-.6, .35, -.7))), 0.), 4.);
  vec3 night = mix(vec3(.105, .145, .235), vec3(.020, .032, .085), smoothstep(.0, .62, up));
  return mix(night, day, uDay);
}
/** Mist lies over the whole gorge, and thicker where the water lands. */
float mist(vec3 p) {
  float far = length(p - uCam);
  float spray = exp(-dot((p - uFoot) * vec3(.24, .62, .40), (p - uFoot) * vec3(.24, .62, .40)));
  return 1. - exp(-far * mix(.026, .031, uDay) - spray * min(far * .06, 1.) * .75);
}
vec4 done(vec3 c, vec3 p) {
  float m = mist(p);
  c = mix(c, air(normalize(p - uCam) * vec3(1., .5, 1.)), m);
  float a = (1. - uOpen * smoothstep(.10, .42, m)) * (1. - uGone);
  return vec4(c * a, a);
}
vec3 lit(vec3 skin, vec3 n, vec3 p, float open) {
  float sun = max(dot(n, SUN), 0.) * open;
  vec3 look = normalize(uCam - p);
  float edge = pow(1. - abs(dot(n, look)), 3.) * .5;
  vec3 day = mix(vec3(.36, .42, .46), vec3(.80, .88, .94), n.y * .5 + .5) + vec3(1.02, .92, .72) * sun + vec3(.5, .52, .5) * edge;
  vec3 night = mix(vec3(.055, .075, .13), vec3(.15, .20, .31), n.y * .5 + .5) + vec3(.27, .35, .50) * sun + vec3(.16, .21, .32) * edge;
  return skin * mix(night, day, uDay);
}
vec3 tea(float white) {
  vec3 day = mix(vec3(.30, .155, .055), vec3(.80, .54, .25), smoothstep(0., .30, white));
  day = mix(day, vec3(.965, .905, .79), smoothstep(.20, .50, white));
  day = mix(day, vec3(.985, .98, .955), smoothstep(.45, .85, white));
  vec3 night = mix(vec3(.030, .030, .045), vec3(.22, .20, .22), smoothstep(0., .30, white));
  night = mix(night, vec3(.40, .46, .60), smoothstep(.20, .52, white));
  night = mix(night, vec3(.72, .80, .94), smoothstep(.45, .9, white));
  return mix(night, day, uDay);
}
`;

/** Rock and ground: beds of sandstone, moss on what faces the sky, needles where it is flat. */
export const LAND_VERT = /* glsl */ `
varying vec3 vP, vN;
void main() {
  vP = position;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${FALLS}
varying vec3 vP, vN;
void main() {
  vec3 n = normalize(vN);
  float flat_ = smoothstep(.45, .85, n.y);
  float grain = cloud(vec2(vP.x * 2.1 + vP.z * 1.7, vP.y * 6.5)), fine = noise(vec2((vP.x + vP.z * .8) * 17., vP.y * 31.)) * .6 + noise(vec2((vP.x - vP.z) * 41., vP.y * 67.)) * .4;
  float bed = noise(vec2(vP.x * .25 + vP.z * .2, vP.y * 3.1));
  vec3 rock = mix(vec3(.235, .205, .18), vec3(.60, .535, .455), grain * .75 + bed * .35);
  rock *= .70 + fine * .52;
  float crack = smoothstep(.50, .42, noise(vec2(vP.x * 3.1 + vP.z * 2.4, vP.y * .9 + 5.))) * smoothstep(.62, .5, bed);
  float seam = smoothstep(.46, .50, bed) * smoothstep(.54, .50, bed);
  rock *= (1. - crack * .32) * (1. - seam * .5);
  // wet and dark beside the water
  float wet = smoothstep(2.6, .2, abs(vP.x - uFoot.x) - 3.0) * smoothstep(7.2, 5., vP.y);
  rock *= mix(1., .55, wet);
  float moss = smoothstep(.40, .62, cloud(vP.xz * 1.1 + vP.y * .6) + n.y * .28 - .12);
  vec3 green = mix(vec3(.15, .22, .09), vec3(.33, .41, .18), cloud(vP.xz * 7. + vP.y * 5.) * .7 + fine * .4);
  vec3 floor_ = mix(vec3(.20, .17, .115), green, smoothstep(.35, .6, cloud(vP.xz * .9)));
  vec3 skin = mix(mix(rock, green, moss * .72), floor_, flat_ * smoothstep(5.8, 6.6, vP.y));
  gl_FragColor = done(lit(skin, n, vP, .75), vP);
}
`;

/** The falling water: long threads that speed up as they drop, white where they break on a ledge. */
export const WATER_VERT = /* glsl */ `
varying vec3 vP, vN;
varying vec2 vUv;
void main() {
  vP = position; vN = normal; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const WATER_FRAG = /* glsl */ `
${FALLS}
uniform float uHalf;
varying vec3 vP, vN;
varying vec2 vUv;
void main() {
  float x = vP.x - uFoot.x, v = vUv.y;
  // seconds since this water left the lip, so it stretches the way falling water does
  float t = sqrt(max(1. - v, 0.) + .015);
  float run = t * 5.2 - uTime * 1.55;
  float pull = noise(vec2(x * 1.1, 2.)) * 1.7;
  float thread = noise(vec2(x * 8.5 + noise(vec2(x * 2., run * .4)) * .7, run * .9 + pull)) * .55
    + noise(vec2(x * 21., run * 1.9 + pull * 2.)) * .30 + noise(vec2(x * 47., run * 3.2)) * .15;
  float veil = noise(vec2(x * 1.35 + 4., t * .7)) * .62 + noise(vec2(x * 3.6, t * 1.6 + 9.)) * .38;
  float ledge = smoothstep(.25, .75, normalize(vN).y);
  float chute = smoothstep(.34, .60, noise(vec2(x * .85 + 1.7, 3.)) + (veil - .5) * .5);
  float white = (thread - .5) * 1.15 + chute * .52 + ledge * .16 + smoothstep(.42, 0., v) * .34;
  // smooth and dark as tea where it bends over the lip
  white *= smoothstep(1.03, .93, v + thread * .09) * .8 + .2;
  white += smoothstep(.985, 1., v) * thread * .35;
  float side = smoothstep(uHalf + .1, uHalf - .55, abs(x) + (noise(vec2(x * 4., t * 3.)) - .5) * .8);
  float a = side * smoothstep(.20, .44, thread * .50 + chute * .42 + smoothstep(.80, 1., v) * .5 + smoothstep(.25, 0., v) * .3);
  vec3 c = tea(clamp(white, 0., 1.));
  c *= mix(vec3(.93), vec3(1.05), smoothstep(-.5, .8, dot(normalize(vN), SUN)));
  vec4 o = done(c, vP);
  gl_FragColor = o * a;
}
`;

/** The pool under the falls and the river above them. uLevel is how high the water stands. */
export const POOL_FRAG = /* glsl */ `
${FALLS}
uniform float uLevel, uHalf;
varying vec3 vP;
void main() {
  vec3 d = normalize(vP - uCam);
  float far = length(vP - uCam), low = 1. - step(3., uLevel);
  vec2 q = vP.xz - uFoot.xz;
  float near = exp(-dot(q * vec2(.21, .36), q * vec2(.21, .36))) * low;
  // rings that leave the foot of the falls, and the river's own run toward the lip
  float ring = sin(length(q * vec2(.8, 1.)) * 5. - uTime * 2.4 + noise(q * 1.4) * 3.) * near;
  float run = mix(uTime * .22, uTime * .8, 1. - low);
  float r = noise(vec2(vP.x * 1.7, vP.z * 3.1 - run)) + noise(vec2(vP.x * 4.4 + uTime * .1, vP.z * 7. - run * 1.6)) * .5 - .75;
  r += ring * .35 + (noise(vec2(vP.x * 9., vP.z * 17. - run * 3.)) - .5) * .5 * exp(-far * .12);
  vec3 up = normalize(vec3(d.x + r * .10, max(-d.y, .03) + r * .08, d.z));
  // what stands in the water: sky, dark trees below it, and the falls
  vec3 trees = mix(vec3(.026, .040, .062), vec3(.33, .41, .34), uDay);
  vec3 c = mix(trees, air(up), smoothstep(mix(.10, .16, low), mix(.26, .48, low), up.y + r * .10));
  float reach = (uFoot.z - vP.z) / min(up.z, -.05);
  vec3 hit = vP + up * reach;
  float inFalls = smoothstep(uHalf + 1.6, uHalf - 1.4, abs(hit.x - uFoot.x) + r * .5) * smoothstep(7.2, 5.6, hit.y) * low;
  c = mix(c, tea(.58 + r * .3), inFalls * .72);
  float graze = pow(1. - min(1., abs(d.y)), 2.2);
  vec3 deep = mix(vec3(.018, .016, .026), vec3(.33, .165, .060), uDay);
  c = mix(deep, c, mix(.46, .94, graze));
  float foam = smoothstep(.56, .80, cloud(q * vec2(1.5, 2.2) + vec2(uTime * .06, -uTime * .16)) + near * .50);
  foam = max(foam * smoothstep(.05, .5, near), smoothstep(.72, .80, cloud(vP.xz * vec2(1.1, 2.) + uTime * vec2(.02, .05))) * .35 * low);
  c = mix(c, mix(vec3(.36, .43, .55), vec3(.95, .93, .87), uDay), foam * .85);
  gl_FragColor = done(c, vP);
}
`;

/** Spruces, stones and rhododendron. tint.x says what a piece is made of (shapes.ts), tint.y how light it is. */
export const PLANT_VERT = /* glsl */ `
${FALLS}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vTint;
void main() {
  float c = cos(own.x), s = sin(own.x);
  vec3 p = position * at.w;
  p.xz += vec2(sin(uTime * .8 + own.y * 6. + p.y * .6), cos(uTime * .63 + own.y * 9.)) * own.z * p.y * .008;
  p.y += sin(uTime * 1.3 + own.y * 5. + p.x * 2.) * own.z * length(p.xz) * .008;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = vec3(tint.xy, own.y);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const PLANT_FRAG = /* glsl */ `
${FALLS}
varying vec3 vP, vN, vTint;
void main() {
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  float kind = vTint.x, light = vTint.y, seed = fract(vTint.z * 7.3);
  if (kind > -.5 && dot(n, look) < 0.) n = -n;
  vec3 skin;
  float open = 1.;
  if (kind < -.5) {
    float moss = smoothstep(.36, .60, cloud(vP.xz * 2.1 + vP.y * 1.3) * .8 + n.y * .30 - .10);
    skin = mix(vec3(.25, .22, .195), vec3(.56, .505, .44), cloud(vec2(vP.x * 2. + vP.z, vP.y * 5.) + seed * 9.) * 1.1);
    skin = mix(skin, mix(vec3(.15, .21, .08), vec3(.42, .49, .19), noise(vP.xz * 14.)), moss * .85);
    skin *= mix(.5, 1., smoothstep(.0, .35, vP.y));
  } else if (kind < .5) skin = vec3(.25, .205, .165);
  else if (kind < 1.5) {
    skin = mix(vec3(.050, .098, .070), vec3(.21, .315, .175), light * .8 + seed * .2);
    open = .75;
  } else if (kind < 2.5) skin = mix(vec3(.060, .135, .062), vec3(.245, .375, .165), light);
  else skin = mix(vec3(.90, .55, .66), vec3(.99, .93, .945), smoothstep(.2, .9, light)) * 1.02;
  vec3 c = lit(skin, n, vP, open);
  if (kind > 1.5 && kind < 2.5) c += mix(vec3(.03, .04, .06), vec3(.18, .20, .19), uDay) * pow(max(dot(reflect(-look, n), SUN), 0.), 12.);
  if (kind > 2.5) c = mix(c * vec3(1.45, 1.3, 1.12), min(c * .80 + .06, vec3(1.)), uDay);
  gl_FragColor = done(c, vP);
}
`;

/** The cardinal. uAt is where it sits and which way it looks; uFluff puffs it up, the way it sleeps. */
export const BIRD_VERT = /* glsl */ `
uniform vec4 uAt;
uniform float uFluff, uTurn, uSize, uTail;
attribute vec2 part;
varying vec3 vP, vN, vOwn;
varying float vPart;
void main() {
  vec3 p = position, n = normal;
  vOwn = position;
  vPart = part.x;
  // asleep: rounder, its head drawn down
  p += n * uFluff * .014 * step(part.x, .5);
  p.y -= uFluff * .040 * part.y;
  p.y += uTail * max(-p.x - .12, 0.) * step(.5, part.x) * step(part.x, 1.5);
  float a = uTurn * part.y, ca = cos(a), sa = sin(a);
  p.x -= .10; p.xz = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca); p.x += .10;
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
${FALLS}
uniform float uFluff;
varying vec3 vP, vN, vOwn;
varying float vPart;
void main() {
  vec3 n = normalize(vN), o = vOwn;
  float down = noise(vec2(o.x * 90. + o.z * 60., o.y * 34.));
  vec3 red = mix(vec3(.66, .075, .055), vec3(.88, .17, .10), down * .6 + smoothstep(.1, .4, o.y) * .4);
  vec3 skin = red;
  if (vPart > .5 && vPart < 1.5) {
    float barb = smoothstep(.25, .6, noise(vec2(o.x * 7. + o.y * 6., o.z * 105. + (o.y - o.x * .8) * 44.)));
    skin = mix(vec3(.34, .055, .055), vec3(.66, .105, .085), barb);
  } else if (vPart > 1.5 && vPart < 2.5) skin = mix(vec3(.80, .27, .10), vec3(.96, .44, .18), smoothstep(.385, .43, o.y));
  else if (vPart > 2.5) skin = vec3(.27, .16, .14);
  else {
    // the black face round the bill, and the eye
    float mask = smoothstep(.068, .056, length((o - vec3(.178, .395, 0.)) * vec3(1., .95, .92)));
    skin = mix(skin, vec3(.035, .03, .035), mask);
    float eye = length(vec2(o.x - .148, (o.y - .425) * mix(1., 3.4, uFluff)));
    skin = mix(skin, vec3(.02), smoothstep(.0135, .0105, eye) * step(.02, abs(o.z)));
    float spark = length(vec2(o.x - .152, o.y - .430));
    skin = mix(skin, vec3(1.), smoothstep(.0045, .0025, spark) * step(.02, abs(o.z)) * (1. - uFluff));
  }
  vec3 c = lit(skin, n, vP, 1.);
  c = mix(c * 1.7, c * .92, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** All round: morning cloud, or the stars; and spruce ridges, each paler than the one before it. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${FALLS}
uniform float uPx;
varying vec3 vP;
vec3 stars(vec3 d) {
  // turned, so the pole of the grid is out of sight
  vec3 e = normalize(vec3(d.x * .8 + d.y * .6, d.y * .8 - d.x * .6, d.z));
  vec2 g = vec2(atan(e.x, -e.z), asin(e.y));
  vec3 c = vec3(0.);
  float band = exp(-pow((e.y + e.x * .35 - .52) * 3.4, 2.));
  float dust = cloud(g * vec2(3.2, 5.) + 3.);
  c += vec3(.30, .34, .48) * band * (smoothstep(.22, .75, dust) * .52 + .10) * (1. - smoothstep(.42, .66, cloud(g * vec2(5., 9.) + 31.)) * .55);
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? 46. : 105.;
    vec2 cell = floor(g * k), f = fract(g * k) - .5;
    float h = hash(cell + float(i) * 17.);
    vec2 off = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - .5) * .6;
    float size = (i == 0 ? .075 : .10) * (.6 + h);
    float on = step(i == 0 ? .86 : .80 - band * .28, h);
    float wink = .78 + .22 * sin(uTime * (1. + h * 2.) + h * 50.);
    c += mix(vec3(.75, .84, 1.), vec3(1., .92, .80), hash(cell + 1.3)) * on * smoothstep(size, size * .2, length(f - off)) * wink * (i == 0 ? .95 : .55);
  }
  return c;
}
void main() {
  vec3 d = normalize(vP - uCam);
  vec3 c = air(d);
  float turn = atan(d.x, -d.z);
  float puff = smoothstep(.34, .70, cloud(vec2(turn * 2.2 + uTime * .004, d.y * 5.5) + 13.)) * smoothstep(.0, .25, d.y);
  c = mix(c, vec3(.965, .972, .965), puff * .62 * uDay);
  c += stars(d) * (1. - uDay) * smoothstep(.02, .30, d.y);
  float rise_ = -uCam.y * .012;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float ridge = .19 - k * .052 + rise_ + noise(vec2(turn * (2.4 + k) + k * 9., k)) * .11;
    ridge += max(0., noise(vec2(turn * (95. + k * 40.), k * 3.)) - .25) * (.020 + k * .006);
    vec3 hill = mix(mix(vec3(.070, .100, .175), vec3(.040, .058, .100), k * .5), mix(vec3(.66, .755, .79), vec3(.42, .54, .53), k * .5), uDay);
    c = mix(c, mix(hill, air(vec3(d.x, 0., d.z)), smoothstep(.10, -.05, d.y) * .5), smoothstep(.003, -.003, d.y - ridge));
  }
  float a = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

/** Spray, rising from where the water lands and drifting off. */
export const SPRAY_VERT = /* glsl */ `
${FALLS}
uniform float uPx;
attribute vec4 own;
varying float vA;
varying vec3 vP;
void main() {
  float age = fract(own.x + uTime * (.030 + own.y * .030));
  vec3 p = position + vec3((own.z - .5) * 2.6 * age, age * (1.4 + own.w * 2.4), age * (1.2 + own.y * 2.2));
  vP = p;
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  vA = smoothstep(0., .22, age) * smoothstep(1., .45, age) * smoothstep(1., 4., far);
  gl_PointSize = min(uPx * (.9 + age * 1.9) / far, uPx * .34);
  gl_Position = projectionMatrix * v;
}
`;
export const SPRAY_FRAG = /* glsl */ `
${FALLS}
varying float vA;
varying vec3 vP;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = pow(max(1. - r, 0.), 1.7) * vA * mix(.085, .15, uDay) * (1. - uOpen);
  if (a < .003) discard;
  vec3 c = mix(vec3(.44, .53, .70), vec3(.975, .975, .955), uDay);
  gl_FragColor = vec4(c * a, a);
}
`;

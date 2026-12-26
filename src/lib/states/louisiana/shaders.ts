/*
 * How the marsh is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * uDay goes from 0 (night, dark mode) to 1 (morning, light mode). `air` is the sky's color looking a given way, and
 * `done` puts a length of it in front of a thing. `marsh` says where the grass stands and where the water winds
 * through it: the ground and the tufts both ask it, so they agree. uOpen clears the far air at the page's end, so
 * Karman's valley stands past the marsh, and uGone takes away what is left.
 */
import { STARS } from "../stars";

export const MARSH = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(.46, .25, -.86));
const vec3 MOON = normalize(vec3(.27, .32, -1.));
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
/** The channel the visitor follows. */
float bayou(float z) { return sin(z * .062) * 5.2 + sin(z * .023 + 1.3) * 4.5; }
/** How far from the nearest water, about: under 0 is water, over 0 is grass. */
float marsh(vec2 p) {
  vec2 w = p * .034 + (vec2(noise(p * .06 + 3.), noise(p * .06 + 19.)) - .5) * .9;
  float side = (abs(noise(w * 1.25 + 5.) - .5) - .055) * 2.6;
  float creek = (abs(noise(w * 3.3 + 11.) - .5) - .035) * 1.5;
  float pond = (.575 - cloud(w * 2.4 + 31.)) * 2.2;
  float main_ = (abs(p.x - bayou(p.y)) - 3.1 - 1.4 * noise(p * .11 + 40.)) * .16;
  return min(min(main_, side), min(creek, pond)) + (noise(p * .9) - .5) * .05;
}
vec3 air(vec3 d) {
  float up = max(d.y, 0.);
  vec3 day = mix(vec3(.985, .885, .790), vec3(.560, .745, .885), smoothstep(-.02, .46, up));
  day = mix(day, vec3(1., .935, .79), .8 * pow(max(dot(d, SUN), 0.), 7.));
  vec3 night = mix(vec3(.105, .165, .270), vec3(.020, .034, .088), smoothstep(.0, .60, up));
  night += vec3(.15, .18, .23) * pow(max(dot(d, MOON), 0.), 8.);
  return mix(night, day, uDay);
}
float haze(float far) { return 1. - exp(-max(far - 5., 0.) * mix(.019, .0225, uDay)); }
vec4 done(vec3 c, vec3 p) {
  float m = haze(length(p - uCam));
  // the visitor climbs through mist before the valley shows
  c = mix(c, air(normalize(p - uCam) * vec3(1., .4, 1.)), max(m, smoothstep(.0, .36, uOpen)));
  float a = (1. - uOpen * smoothstep(.04, .34, m)) * (1. - uGone);
  return vec4(c * a, a);
}
`;

/** The marsh from the air: water with the sky in it, the wet edge, and the grass, which tufts stand on close by. */
export const LAND_VERT = /* glsl */ `
uniform vec3 uCam;
varying vec3 vP;
void main() {
  vP = vec3(position.x + uCam.x, 0., position.z + uCam.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${MARSH}
varying vec3 vP;
void main() {
  vec3 d = normalize(vP - uCam);
  vec2 p = vP.xz;
  float far = length(vP - uCam), calm = exp(-far * .022);
  float m = marsh(p);
  // water: slow ripples, and the sky, the sun or the moon in them
  float r = noise(vec2(p.x * .8 + uTime * .16, p.y * 2.2 + uTime * .22)) + .5 * noise(vec2(p.x * 2.1 - uTime * .2, p.y * 5.6 + uTime * .3)) - .75;
  float fine_ = noise(vec2(p.x * 5.2 + uTime * .5, p.y * 12. - uTime * .4)) - .5;
  vec3 up = normalize(vec3(d.x + (r * .10 + fine_ * .05) * calm, -d.y + (r * .16 + fine_ * .09) * calm + .015, d.z));
  vec3 sky = air(up);
  float straight = 1. - max(-d.y, 0.);
  vec3 deep = mix(vec3(.018, .040, .066), vec3(.30, .43, .43), uDay);
  vec3 water = mix(deep, sky, mix(.30, .93, pow(straight, 1.7)));
  vec3 light = mix(MOON, SUN, step(.5, uDay));
  float glint = pow(max(dot(normalize(vec3(up.x, up.y * .55, up.z)), normalize(vec3(light.x, light.y * .55, light.z))), 0.), 90.);
  float tiny = noise(vec2(p.x * 11. + uTime * .7, p.y * 27. + uTime * .5)) - .5;
  float spark = smoothstep(.05, .55, r * .35 + fine_ * .8 + tiny * .75 + .12 * calm);
  water += mix(vec3(.80, .84, .80), vec3(1., .80, .48), uDay) * glint * (.24 + spark * 1.25) * mix(.8, .62, uDay);
  // grass: gold where it is dry, green near the water, combed by the wind
  float field = cloud(p * .085 + 9.), rows = noise(vec2(p.x * 2.4 + p.y * .7, p.y * .55)) * .6 + noise(p * 7.) * .4;
  float gust = smoothstep(.45, .75, noise(p * .13 + vec2(uTime * .22, uTime * .10)));
  vec3 grass = mix(vec3(.36, .47, .20), vec3(.72, .64, .33), smoothstep(.28, .62, field));
  grass = mix(grass, vec3(.25, .40, .17), smoothstep(.16, .02, m) * .7);
  grass *= .68 + rows * .42 + gust * .13;
  float bright = .5 + .5 * smoothstep(-.4, .9, dot(normalize(d.xz), SUN.xz));
  vec3 land = grass * mix(vec3(.165, .225, .315), vec3(1.10, 1.0, .82) * (.72 + .34 * bright), uDay);
  // the wet edge
  vec3 mud = mix(vec3(.022, .032, .045), vec3(.31, .27, .20), uDay);
  land = mix(mud, land, smoothstep(-.004, .018, m));
  float soft = clamp(fwidth(m) * 1.2, .004, .2);
  water *= 1. - .20 * smoothstep(-.022, 0., m) * calm;
  gl_FragColor = done(mix(water, land, smoothstep(-soft, soft, m)), vP);
}
`;

/** Cordgrass close by, wherever `marsh` has land, leaning with the wind. */
export const GRASS_VERT = /* glsl */ `
${MARSH}
uniform float uBox;
attribute vec4 at;
attribute vec2 tip;
varying vec3 vP;
varying vec4 vTip;
void main() {
  vec2 low = uCam.xz + vec2(-uBox * .5, -uBox * .96);
  vec2 g = low + mod(at.xy * uBox - low, uBox);
  float m = marsh(g), far = length(vec3(g.x, 0., g.y) - uCam);
  // smaller at the end of the square, so none of it appears at once
  float size = smoothstep(.004, .055, m) * smoothstep(uBox * .95, uBox * .62, far) * (.75 + at.z * .65);
  float a = at.w * 6.283, c = cos(a), s = sin(a);
  vec3 p = position * size;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  float gust = noise(g * .13 + vec2(uTime * .22, uTime * .10));
  p.xz += vec2(-.8, -.35) * tip.x * tip.x * size * (.12 + gust * .42 + .05 * sin(uTime * 1.7 + at.w * 40.));
  p += vec3(g.x, 0., g.y);
  vP = p;
  vTip = vec4(tip, at.z, m);
  gl_Position = size < .02 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const GRASS_FRAG = /* glsl */ `
${MARSH}
varying vec3 vP;
varying vec4 vTip;
void main() {
  float field = cloud(vP.xz * .085 + 9.);
  vec3 skin = mix(vec3(.36, .47, .20), vec3(.74, .66, .34), smoothstep(.28, .62, field) * .85 + vTip.y * .15);
  skin = mix(skin, vec3(.25, .40, .17), smoothstep(.16, .02, vTip.w) * .6);
  skin *= .50 + vTip.x * .62 + vTip.y * .16;
  vec3 d = normalize(vP - uCam);
  // the sun is low and ahead: it comes through the tips
  float back = pow(max(dot(d, SUN), 0.), 3.) * vTip.x, moon = pow(max(dot(d, MOON), 0.), 3.) * vTip.x;
  vec3 day = vec3(1.06, .97, .80) + vec3(.62, .46, .20) * back;
  vec3 night = vec3(.17, .23, .32) + vec3(.26, .32, .38) * moon;
  gl_FragColor = done(skin * mix(night, day, uDay), vP);
}
`;

/** The pelicans. at: where, and which way it leans. own: its size, its place in the line, its own slow drift. */
export const BIRD_VERT = /* glsl */ `
${MARSH}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vOwn, vTint;
void main() {
  vec3 p = position, n = normal;
  vOwn = p; vTint = tint;
  // three or four slow beats, then a long glide; each bird takes it up from the one in front
  float t = uTime * .115 - own.y * .055, beat = fract(t);
  float on = smoothstep(0., .05, beat) * smoothstep(.36, .27, beat);
  float ph = beat * 6.2832 / .092;
  if (tint.x > 2.5 && tint.x < 4.5 && abs(p.z) > .055) {
    float side = sign(p.z), z = abs(p.z);
    float arm = .17 + on * (.10 + .50 * sin(ph)) + .015 * sin(uTime * .8 + own.y * 2.);
    float hand = -.24 + on * .52 * sin(ph - 1.05);
    float z1 = min(z, .52) , z2 = max(z - .52, 0.), a = arm * smoothstep(.05, .16, z) , b = arm + hand;
    // the hand bends smoothly from the wrist, and the tips lift
    float bend = b + z2 * .30;
    vec2 q = vec2(z1 * cos(a), z1 * sin(a)) + vec2(z2 * cos(bend), z2 * sin(bend));
    float tilt = mix(a, bend, smoothstep(.40, .64, z));
    p = vec3(p.x - z2 * .10 * on * cos(ph), q.y + p.y * cos(tilt), side * (q.x - p.y * sin(tilt)));
    n = vec3(n.x, n.y * cos(tilt) + n.z * side * sin(tilt), side * (n.z * side * cos(tilt) - n.y * sin(tilt)));
  }
  p.y -= on * .035 * sin(ph);
  // it leans, and points where it goes
  float r = own.z, c = cos(r), s = sin(r);
  p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c);
  n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
  c = cos(at.w); s = sin(at.w);
  p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) * own.x + at.xyz;
  vN = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const BIRD_FRAG = /* glsl */ `
${MARSH}
varying vec3 vP, vN, vOwn, vTint;
void main() {
  float kind = vTint.x;
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  float under = 0.;
  if (kind > 2.5 && kind < 4.5 && dot(n, look) < 0.) { n = -n; under = 1.; }
  vec3 skin, silver = vec3(.60, .575, .545), dark = vec3(.155, .125, .11);
  float thin = 0.;
  if (kind < .5) {
    // a silvery back with dark streaks, and a brown-black belly
    float streak = smoothstep(.42, .62, noise(vec2(vOwn.x * 22., atan(vOwn.z, vOwn.y) * 11.)));
    skin = mix(dark, mix(silver, dark * 1.6, streak * .5), smoothstep(-.03, .07, vOwn.y));
    skin = mix(skin, silver * .8, smoothstep(-.36, -.48, vOwn.x) * .7);
  } else if (kind < 1.5) {
    // white down the front of the neck and the face, straw yellow on the crown, chestnut behind
    float t = vTint.y, round_ = abs(vTint.z - .5) * 2.;
    vec3 white = vec3(.95, .93, .87), straw = vec3(.93, .76, .38), chestnut = vec3(.36, .185, .11);
    float behind = smoothstep(.40, .62, t < .62 ? 1. - round_ : 0.);
    skin = mix(white, chestnut, behind * smoothstep(.10, .22, t));
    skin = mix(skin, mix(dark, chestnut, .4), smoothstep(.20, .06, t));
    skin = mix(skin, straw, smoothstep(.60, .82, t) * smoothstep(.25, .75, round_) * smoothstep(1., .9, t));
    skin *= .94 + .1 * noise(vOwn.xy * 90.);
  } else if (kind < 2.5) {
    // gray, warm along the top, with a dark pouch
    skin = mix(vec3(.37, .345, .31), vec3(.80, .74, .62), smoothstep(-.012, .012, vOwn.y - (.232 - (vOwn.x - .49) * .335) + .012));
    skin = mix(skin, vec3(.70, .42, .24), smoothstep(.80, .93, vOwn.x) * .6);
    thin = .2;
  } else if (kind < 3.5) {
    // rows of small feathers, each with a pale edge and a dark middle
    float back_ = vTint.y, out_ = vTint.z;
    float row = back_ * 7., k = floor(row), f = fract(row);
    float across = out_ * 34. + mod(k, 2.) * .5, g = abs(fract(across) - .5) * 2.;
    float edge = smoothstep(.55, 1., f + g * g * .35);
    skin = mix(mix(silver, dark, .34 + .16 * hash(vec2(k, floor(across)))), silver * 1.08, edge * .8);
    skin = mix(skin, dark * 1.5, smoothstep(.62, .92, out_) * .62);
    skin = mix(skin, mix(vec3(.50, .46, .42), vec3(.30, .265, .24), back_), under * .85);
    thin = .25;
  } else if (kind < 4.5) {
    float one = floor(vTint.y / 1.), u = abs(fract(vTint.y) / .9 - .5) * 2.;
    float finger = step(14.5, one) * step(one, 39.);
    skin = mix(mix(silver, dark, .30 + .12 * hash(vec2(one, 3.))), dark * .75, max(finger, smoothstep(.55, 1., vTint.z) * .6));
    skin = mix(skin, skin * 1.55, smoothstep(.16, .04, u) * .5);
    skin *= 1. - .22 * smoothstep(.72, 1., u);
    skin = mix(skin, skin * 1.25 + .05, under * .5);
    thin = .5;
  } else skin = vec3(.05, .045, .04);
  float sun = max(dot(n, SUN), 0.), back = max(dot(-n, SUN), 0.) * thin, sky = n.y * .5 + .5;
  float moon = max(dot(n, MOON), 0.) + max(dot(-n, MOON), 0.) * thin;
  float edge = pow(1. - abs(dot(n, look)), 3.);
  vec3 day = mix(vec3(.58, .55, .46), vec3(.78, .84, .92), sky) + vec3(1.0, .80, .52) * (sun + back * .8);
  vec3 night = mix(vec3(.13, .165, .22), vec3(.27, .34, .48), sky) + vec3(.52, .60, .74) * moon;
  vec3 c = skin * (mix(night, day, uDay) + edge * mix(vec3(.34, .42, .52), vec3(.50, .38, .24), uDay));
  if (kind > 4.5) c += smoothstep(.93, .99, dot(reflect(-look, n), normalize(vec3(.2, .8, -.3)))) * .8;
  // they fly on into the valley's air for a moment, clear of the mist, and are gone
  c = mix(c, air(normalize(vP - uCam) * vec3(1., .4, 1.)), haze(length(vP - uCam)));
  float a = 1. - smoothstep(.45, .95, uOpen);
  gl_FragColor = vec4(c * a, a);
}
`;

/** All round: the sky at sunrise over the Gulf, or the moon and stars. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${MARSH}
varying vec3 vP;
${STARS}
void main() {
  vec3 d = normalize(vP - uCam);
  vec3 c = air(d);
  float turn = atan(d.x, -d.z), up = max(d.y, 0.);
  // long flat clouds, lit from below
  vec2 q = vec2(turn * 1.5 + uTime * .002, up * 9.);
  vec2 k = q * vec2(2.1, 1.7) + vec2(cloud(q * 1.3 + 40.) * 1.6, 0.);
  float torn = cloud(q * vec2(6., 14.) + 5.) - .47;
  float bank = smoothstep(.43, .74, cloud(k + 13.) + torn * .30) * smoothstep(.02, .10, up) * smoothstep(.60, .20, up);
  float belly = smoothstep(.40, .80, cloud(k + vec2(13., 12.7)));
  vec3 dayCloud = mix(vec3(1., .975, .945), vec3(.93, .74, .66), belly * .75);
  dayCloud = mix(dayCloud, vec3(1., .90, .70), pow(max(dot(d, SUN), 0.), 9.) * .8);
  c = mix(c, mix(vec3(.135, .180, .285), dayCloud, uDay), bank * mix(.42, .85, uDay));
  c += stars(d) * (1. - uDay) * smoothstep(.05, .28, up) * (1. - bank * .8);
  float sunOff = length(d - SUN);
  c = mix(c, vec3(1., .975, .88), smoothstep(.052, .040, sunOff) * uDay * .95);
  c += vec3(.22, .15, .05) * exp(-sunOff * 6.) * uDay;
  float off = length(d - MOON), face = smoothstep(.0525, .0500, off);
  vec3 moon = vec3(.97, .95, .885) * (.90 + .12 * smoothstep(.35, .65, cloud((d.xy - MOON.xy) * 34. + 5.)));
  c = mix(c, moon, face * (1. - uDay));
  c += vec3(.30, .35, .42) * exp(-off * 8.) * (1. - uDay) * (1. - face);
  float a = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

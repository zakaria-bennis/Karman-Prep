/*
 * How the marsh behind Grand Isle is painted, in the graphics card's own language (scene.ts puts it on the shapes;
 * the things that stand in it are painted in things.ts).
 *
 * The air is the Gulf's: warm and hazy, with the sun low on the left late in the day, or the moon on the right.
 * `sky` is its color looking a given way, `air` the same with its clouds and the far shore, and `done` puts a
 * length of haze in front of a thing. The water is shallow, brown and nearly still, so it shows the sky; every
 * shape is drawn twice, the second time upside down with uFlip at -1, and `pool` gives that one the water's color.
 *
 * uDay goes from 0 (night, dark mode) to 1 (late afternoon, light mode). uOpen clears the far air at the page's
 * end, so Karman's valley stands over the Gulf, and uGone takes away what is left.
 */
import { STARS } from "../stars";

export const MARSH = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(-.62, .27, -.72));
const vec3 MOON = normalize(vec3(.40, .30, -.88));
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
/** The open sky, with no cloud in it: warm and pale at the horizon, blue overhead. */
vec3 sky(vec3 d) {
  float up = max(d.y, 0.);
  float sun = max(dot(d, SUN), 0.), moon = max(dot(d, MOON), 0.);
  vec3 day = mix(vec3(.995, .905, .775), vec3(.80, .865, .905), smoothstep(.0, .16, up));
  day = mix(day, vec3(.40, .615, .86), smoothstep(.10, .62, up));
  day = mix(day, vec3(1., .93, .74), pow(sun, 3.) * .62);
  vec3 night = mix(vec3(.135, .165, .305), vec3(.020, .030, .085), smoothstep(.0, .55, up));
  night = mix(night, vec3(.30, .26, .34), exp(-up * 16.) * .30);
  night += vec3(.15, .17, .25) * pow(moon, 7.);
  return mix(night, day, uDay);
}
/** A length of haze in front of a thing; at the page's end the far haze clears first. */
float haze(vec3 p) {
  return 1. - exp(-max(length(p - uCam) - 3., 0.) * mix(.015, .013, uDay));
}
vec4 done(vec3 c, vec3 p) {
  float m = haze(p);
  vec3 d = normalize(p - uCam);
  c = mix(c, sky(vec3(d.x, abs(d.y) * .35, d.z)), m);
  float a = (1. - uOpen * smoothstep(.22, .50, m)) * (1. - uGone);
  return vec4(c * a, a);
}
/** A thing seen in the water: darker, browner, and less of it the more steeply it is looked at. */
vec3 pool(vec3 c, vec3 d) {
  float graze = pow(1. - min(1., abs(d.y)), 3.);
  vec3 tea = mix(vec3(.014, .022, .034), vec3(.33, .30, .21), uDay);
  return mix(tea, c * mix(vec3(.62, .70, .82), vec3(.80, .78, .70), uDay), mix(.42, .90, graze));
}
/** \`thin\` is how much light comes through from behind, as it does through a blade of grass. */
vec3 lit(vec3 skin, vec3 n, vec3 p, float open, float thin) {
  vec3 look = normalize(uCam - p);
  float sun = max(dot(n, SUN), 0.) * open, moon = max(dot(n, MOON), 0.) * open;
  float back = max(dot(-n, SUN), 0.) * thin, moonBack = max(dot(-n, MOON), 0.) * thin;
  float up = n.y * .5 + .5;
  vec3 day = mix(vec3(.47, .43, .37), vec3(.70, .78, .90), up) + vec3(1.16, .93, .62) * (sun + back * .8);
  vec3 night = mix(vec3(.065, .075, .13), vec3(.14, .18, .32), up) + vec3(.44, .52, .74) * (moon + moonBack * .8);
  // the low light catches every edge that is turned toward it
  float edge = pow(1. - abs(dot(n, look)), 3.);
  vec3 rim = mix(vec3(.16, .20, .34) * (.4 + max(dot(n, MOON) + .4, 0.)), vec3(.42, .32, .18) * (.3 + max(dot(n, SUN) + .4, 0.)), uDay);
  return skin * (mix(night, day, uDay) + edge * rim);
}
`;

/** Clouds and the far shore, which the water shows too. */
const AIR = /* glsl */ `
${STARS}
vec3 air(vec3 d, float fine) {
  vec3 c = sky(d);
  float up = max(d.y, 0.), turn = atan(d.x, -d.z);
  float sun = max(dot(d, SUN), 0.), moon = max(dot(d, MOON), 0.);
  // high streaks, far up
  float streak = smoothstep(.50, .78, cloud(vec2(turn * 2.1 + up * 2.5, up * 13.) + vec2(uTime * .0016, 4.))) * smoothstep(.16, .42, up) * (1. - smoothstep(.62, .95, up));
  vec3 high = mix(vec3(.15, .17, .29), mix(vec3(.97, .96, .95), vec3(1., .93, .80), pow(sun, 2.)), uDay);
  c = mix(c, high, streak * mix(.30, .55, uDay));
  // heaped cloud low over the Gulf: flat underneath, piled on top, and lit from the side the light is on
  vec2 q = vec2(turn * 4.2 + uTime * .0022, up * 15.);
  float room = smoothstep(.012, .045, up) * (1. - smoothstep(.085, .25, up));
  float heap = cloud(q + 11.) + (fine > .5 ? (1. - abs(noise(q * 3.7 + 2.) * 2. - 1.)) * .15 + (noise(q * 9. + 5.) - .5) * .06 : .075);
  float thick = heap * (.50 + .50 * room) + room * .075 - (1. - room) * .20;
  float body = smoothstep(.485, .535, thick);
  // toward the light the cloud is thinner than here: this side is the lit one
  vec2 toLight = normalize(vec2(mix(.36, -.55, uDay), .45));
  float lee = cloud(q + toLight * .32 + 11.) * (.50 + .50 * room) + room * .075 - (1. - room) * .20;
  float shadow = clamp((lee - thick) * 5.5 + .42 + (.10 - up) * 2.2, 0., 1.);
  vec3 lightSide = mix(vec3(1., .985, .955), vec3(1., .90, .70), pow(sun, 2.) * .8);
  vec3 shade = mix(vec3(.63, .65, .77), vec3(.84, .74, .68), pow(sun, 2.) * .7);
  vec3 dayCloud = mix(lightSide, shade, shadow);
  vec3 nightCloud = mix(vec3(.30, .34, .50), vec3(.075, .09, .175), shadow) + vec3(.20, .22, .30) * pow(moon, 4.);
  c = mix(c, mix(nightCloud, dayCloud, uDay), body * mix(.84, .95, uDay));
  // the far shore: marsh, and here and there a ridge of live oak. None ahead, where the Gulf is open
  float land = smoothstep(.50, 1.05, abs(turn));
  float ridge = (.0052 + .0075 * smoothstep(.52, .72, noise(vec2(turn * 9., 3.))) + noise(vec2(turn * 70., 7.)) * .0022) * land;
  vec3 shore = mix(mix(vec3(.060, .075, .125), vec3(.36, .43, .33), uDay), sky(vec3(d.x, 0., d.z)), .42);
  c = mix(c, shore, smoothstep(.0012, -.0004, d.y - ridge) * step(.001, land));
  return c;
}
vec3 lights(vec3 d) {
  vec3 c = stars(d) * smoothstep(.03, .26, d.y);
  float off = length(d - MOON);
  float face = smoothstep(.0300, .0282, off);
  vec3 moon = vec3(.93, .915, .86) * (.74 + .26 * smoothstep(.30, .62, cloud((d.xy - MOON.xy) * 46. + 5.)));
  c = mix(c, moon, face) + vec3(.30, .33, .44) * exp(-off * 9.) * (1. - face);
  return c * (1. - uDay);
}
`;

/** All round: the sky above, and below it the water with that sky in it. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${MARSH}${AIR}
uniform vec4 uBoat;
uniform vec3 uLamp;
varying vec3 vP;
/** A lamp's light on the water: a road from under it toward the eye, broken by the ripples. */
float lampRoad(vec3 p, vec2 from) {
  vec2 toMe = normalize(uCam.xz - from);
  float along = dot(p.xz - from, toMe), across = dot(p.xz - from, vec2(-toMe.y, toMe.x));
  float reach = max(along, 0.);
  float lamp = exp(-across * across / (1.2 + reach * .10)) * smoothstep(-1., 3., along) * exp(-reach * .05);
  return lamp * (.30 + 1.2 * smoothstep(.42, .72, noise(vec2(across * 2.6, along * 7. - uTime * .9))));
}
void main() {
  vec3 d = normalize(vP - uCam);
  if (d.y >= 0.) {
    vec3 c = air(d, 1.);
    // the sun itself, where the screen is wide enough to hold it
    float disc = smoothstep(.0345, .0300, length(d - SUN));
    c = mix(c, vec3(1., .975, .90), disc * uDay);
    c += lights(d) * (1. - .8 * smoothstep(.02, .25, length(c - sky(d))));
    float a = (1. - uOpen) * (1. - uGone);
    gl_FragColor = vec4(c * a, a);
    return;
  }
  vec3 p = uCam + d * (uCam.y / max(-d.y, .0015));
  float far = length(p - uCam);
  // wind comes over the water in patches: glass between them, cat's-paws where it touches
  float gust = smoothstep(.36, .64, cloud(p.xz * vec2(.045, .09) + vec2(uTime * .012, 3.)));
  float calm = exp(-far * .022);
  vec2 w = p.xz + vec2(uTime * .22, uTime * .10);
  float e = .05;
  float h0 = noise(w * vec2(.55, 1.5)) + noise(w * vec2(1.7, 4.1) + 9.) * .45;
  float hx = noise((w + vec2(e, 0.)) * vec2(.55, 1.5)) + noise((w + vec2(e, 0.)) * vec2(1.7, 4.1) + 9.) * .45;
  float hz = noise((w + vec2(0., e)) * vec2(.55, 1.5)) + noise((w + vec2(0., e)) * vec2(1.7, 4.1) + 9.) * .45;
  vec2 slope = vec2(hx - h0, hz - h0) / e * (.020 + .060 * gust) * (.25 + .75 * calm);
  // small quick ripples close by
  float near = smoothstep(26., 3., far);
  vec2 f = p.xz * 7. + vec2(uTime * .9, -uTime * .5);
  slope += (vec2(noise(f), noise(f + 31.)) - .5) * .060 * near * (.35 + .65 * gust);
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
  vec3 r = reflect(d, n);
  r.y = abs(r.y) + .004;
  r = normalize(r);
  vec3 seen = air(r, 0.) + vec3(.30, .33, .44) * exp(-length(r - MOON) * 9.) * (1. - uDay);
  // the sun's road, and the moon's: broken into sparks by every ripple
  float road = pow(max(dot(r, SUN), 0.), 240.) * uDay * 2.2 + pow(max(dot(r, MOON), 0.), 300.) * (1. - uDay) * 2.4;
  seen += mix(vec3(.80, .86, 1.), vec3(1., .93, .74), uDay) * road;
  float graze = pow(1. - max(dot(-d, n), 0.), 4.);
  vec3 deep = mix(vec3(.012, .020, .032), vec3(.355, .325, .225), uDay);
  // silt drifting in the shallows
  deep *= .86 + .28 * cloud(p.xz * .35 + 5.);
  vec3 c = mix(deep, seen, mix(.30, .96, graze));
  // the shrimp boat's lamps, and the pier's, lie on the water toward whoever looks
  c += vec3(1., .80, .46) * (lampRoad(p, uBoat.xy) * uBoat.w * .55 + lampRoad(p, uLamp.xz) * .5) * (1. - uDay);
  float m = haze(p);
  c = mix(c, sky(vec3(d.x, 0., d.z)), m * .55);
  float a = (1. - uOpen * smoothstep(.22, .50, m)) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

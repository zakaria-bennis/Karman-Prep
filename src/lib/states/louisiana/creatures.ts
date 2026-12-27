/*
 * How the pelican, the shrimp boat, the skiff and the lamps are painted (their shapes: pelican.ts and boat.ts).
 * Like everything in the marsh, each is drawn twice, the second time in the water.
 */
import { MARSH } from "./shaders";
import { MIRROR, REFLECT } from "./things";

/** The pelican: uAt is where it stands and which way it faces, uTurn how far its head is turned. */
export const BIRD_VERT = /* glsl */ `
${MARSH}${MIRROR}
uniform vec4 uAt;
uniform float uTurn;
attribute vec3 part;
attribute float follow;
varying vec3 vP, vN, vPart, vOwn;
varying float vY;
void main() {
  vec3 p = position, n = normal;
  // the head looks round, and the neck goes with it less and less
  float a = uTurn * follow, ca = cos(a), sa = sin(a);
  p.x -= .06;
  p.xz = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca);
  p.x += .06;
  n.xz = vec2(n.x * ca - n.z * sa, n.x * sa + n.z * ca);
  // it breathes
  p.xz *= 1. + sin(uTime * 1.1) * .012 * step(part.x, .5);
  vOwn = position;
  float c = cos(uAt.w), s = sin(uAt.w);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) * 1.08 + uAt.xyz;
  vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  vPart = part;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const BIRD_FRAG = /* glsl */ `
${MARSH}${REFLECT}
varying vec3 vP, vN, vPart, vOwn;
varying float vY;
void main() {
  float kind = vPart.x, t = vPart.y, round = vPart.z;
  vec3 n = normalize(vN), at = vec3(vP.x, vY, vP.z);
  // 1 along the top or back of a part, -1 along its underside
  float top = cos(round * 6.2832);
  float fine = noise(vec2(vOwn.x * 130. + vOwn.z * 70., vOwn.y * 55.)), soft = cloud(vOwn.xy * 14. + vOwn.z * 9.);
  vec3 skin;
  if (kind < .5) {
    // silver-gray above, each feather edged pale; dark brown below
    vec3 back = mix(vec3(.40, .37, .35), vec3(.66, .64, .61), fine * .6 + soft * .4);
    vec3 belly = mix(vec3(.17, .125, .10), vec3(.29, .22, .17), soft);
    skin = mix(belly, back, smoothstep(-.35, .35, n.y + (soft - .5) * .5));
  } else if (kind < 1.5) {
    // white head with a wash of yellow on the crown, and chestnut down the back of the neck
    vec3 white = vec3(.95, .93, .87) * (.92 + .08 * fine);
    vec3 chestnut = mix(vec3(.30, .145, .075), vec3(.44, .23, .12), soft);
    float nape = smoothstep(-.05, .40, top + (soft - .5) * .3) * smoothstep(.04, .14, t) * (1. - smoothstep(.50, .62, t));
    skin = mix(white, chestnut, nape);
    skin = mix(skin, vec3(.96, .84, .50), smoothstep(.55, .70, t) * smoothstep(.0, .6, top) * .75);
    // the bare skin round the eye, and the eye
    vec2 e = vec2((t - .775) * 7.5, (abs(round - .5) - .315) * 9.);
    float eye = length(e);
    skin = mix(skin, vec3(.62, .52, .50), smoothstep(.75, .45, eye));
    skin = mix(skin, vec3(.93, .88, .70), smoothstep(.34, .28, eye));
    skin = mix(skin, vec3(.03, .03, .03), smoothstep(.20, .15, eye));
    skin = mix(skin, vec3(.20, .17, .13), smoothstep(.08, .0, t));
  } else if (kind < 2.5) {
    // horn-gray, flushed with red toward the tip, and a yellow hook
    skin = mix(vec3(.66, .62, .56), vec3(.80, .52, .40), smoothstep(.25, .85, t) * (.5 + .5 * soft));
    skin = mix(skin, vec3(.92, .70, .28), smoothstep(.84, .95, t));
    skin *= .86 + .14 * smoothstep(.15, .0, abs(top));
  } else if (kind < 3.5) {
    skin = mix(vec3(.16, .17, .14), vec3(.30, .30, .23), soft) * (.85 + .3 * sin(t * 50.) * .3);
  } else if (kind < 4.5) {
    // the folded wing: rows of gray feathers, each with a dark shaft and a pale edge; dark at the tips
    float row = fract(t * 11. + sin(round * 30.) * .12), col = fract(round * 22. + floor(t * 11.) * .5);
    float feather = smoothstep(.0, .25, row) * smoothstep(1., .7, row);
    vec3 gray = mix(vec3(.36, .335, .32), vec3(.66, .645, .62), feather * (.6 + .4 * fine));
    gray *= 1. - .35 * smoothstep(.10, .0, abs(col - .5));
    skin = mix(gray, vec3(.115, .10, .095), smoothstep(.60, .86, t));
    skin = mix(skin, vec3(.25, .19, .15), smoothstep(.2, -.5, top) * .7);
  } else if (kind < 5.5) {
    skin = vec3(.075, .075, .08) * (.8 + .4 * fine);
  } else {
    skin = mix(vec3(.13, .115, .105), vec3(.26, .24, .22), fine);
  }
  vec3 c = lit(skin, n, at, 1., 0.);
  // a pale bird stands out of the dusk a little
  c = mix(c * 1.25 + skin * vec3(.02, .03, .05), c, uDay);
  gl_FragColor = seen(c, vP, vY);
}
`;

/** The shrimp boat and the skiff: uAt is where each floats and which way it heads, uRock how much it rolls. */
export const BOAT_VERT = /* glsl */ `
${MARSH}${MIRROR}
uniform vec4 uAt;
uniform float uRock;
attribute vec3 tint;
attribute vec2 grain;
varying vec3 vP, vN, vTint, vOwn, vFlat;
varying vec2 vGrain;
varying float vY;
vec3 rock(vec3 p) {
  float roll = sin(uTime * .62) * .022 * uRock, pitch = sin(uTime * .47 + 1.) * .008 * uRock;
  p = vec3(p.x, p.y * cos(roll) - p.z * sin(roll), p.y * sin(roll) + p.z * cos(roll));
  return vec3(p.x * cos(pitch) - p.y * sin(pitch), p.x * sin(pitch) + p.y * cos(pitch), p.z);
}
void main() {
  float c = cos(uAt.w), s = sin(uAt.w);
  vec3 p = rock(position), n = rock(normal);
  p.y += sin(uTime * .5) * .03 * uRock;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + uAt.xyz;
  vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  vFlat = normal;
  vTint = tint;
  vGrain = grain;
  vOwn = position;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const BOAT_FRAG = /* glsl */ `
${MARSH}${REFLECT}
varying vec3 vP, vN, vTint, vOwn, vFlat;
varying vec2 vGrain;
varying float vY;
void main() {
  float kind = vTint.x, light = vTint.y;
  vec3 n = normalize(vN), at = vec3(vP.x, vY, vP.z), look = normalize(uCam - at);
  float far = length(vP - uCam);
  vec3 skin, glow = vec3(0.);
  float wear = cloud(vOwn.xy * 1.7 + vOwn.z * 1.3), fine = noise(vOwn.xy * 31. + vOwn.z * 17.);
  if (kind < 10.5) {
    // where the deck's edge is, along the boat: it sweeps up to the bow
    float sheer = 1.08 + 1.05 * pow(max(vOwn.x, 0.) / 6.7, 2.);
    float below = sheer - vOwn.y;
    vec3 white = vec3(.93, .92, .87) * (.90 + .10 * fine);
    // planks, laid fore and aft, and the rust that runs down from every fitting
    white *= 1. - .10 * smoothstep(.75, 1., sin(vOwn.y * 34.) * .5 + .5);
    float drip = smoothstep(.62, .78, noise(vec2(vOwn.x * 5., 2.))) * smoothstep(1.1, .1, below) * smoothstep(.0, .15, below);
    white = mix(white, vec3(.60, .40, .26), drip * .45 * (.5 + .5 * noise(vec2(vOwn.x * 40., vOwn.y * 3.))));
    vec3 green = vec3(.095, .36, .25) * (.85 + .3 * wear);
    skin = mix(white, green, smoothstep(.40, .37, below) * smoothstep(.20, .23, below));
    // the waterline: a dark boot stripe, weed under it
    skin = mix(skin, mix(vec3(.10, .13, .10), vec3(.30, .09, .07), wear), smoothstep(.34, .28, vOwn.y));
    if (vFlat.y > .72) skin = mix(vec3(.40, .43, .40), vec3(.56, .57, .52), wear) * (.9 + .2 * fine);
  } else if (kind < 11.5) {
    skin = vec3(.94, .93, .88) * (.88 + .12 * fine) * mix(.82, 1., light);
    skin *= 1. - .08 * smoothstep(.8, 1., sin(vOwn.x * 26.) * .5 + .5) * step(abs(vFlat.y), .5);
    if (light < .83 && vFlat.y > .5) skin = vec3(.70, .72, .70) * (.9 + .15 * wear);
    if (light > .83 && light < .9) skin = vec3(.095, .36, .25) * (.85 + .3 * wear);
  } else if (kind < 12.5) {
    float graze = pow(1. - max(dot(n, look), 0.), 3.);
    skin = mix(vec3(.07, .10, .13), sky(reflect(-look, n)) * vec3(.80, .88, .96), .45 + .5 * graze);
    glow = vec3(1., .77, .42) * .95 * (1. - uDay) * (.8 + .2 * noise(vOwn.xy * 3.));
    skin *= uDay;
  } else if (kind < 13.5) {
    skin = mix(vec3(.15, .22, .20), vec3(.27, .34, .31), fine);
    skin = mix(skin, vec3(.46, .25, .14), smoothstep(.50, .70, wear) * .8);
    if (light < .7) skin = vec3(.20, .20, .19);
  } else if (kind < 14.5) {
    // the net: green twine in diamonds, close enough to see through
    vec2 m = vec2(vGrain.x * 9. + vGrain.y * 7., vGrain.x * 9. - vGrain.y * 7.);
    float twine = max(smoothstep(.30, .12, abs(fract(m.x) - .5)), smoothstep(.30, .12, abs(fract(m.y) - .5)));
    float open = smoothstep(34., 14., far);
    if (twine < .5 * open && noise(vOwn.xy * 3.) > .3) discard;
    skin = mix(vec3(.05, .21, .16), vec3(.16, .42, .32), light * (.6 + .4 * twine)) * mix(.8, 1., open);
    if (dot(n, look) < 0.) n = -n;
  } else if (kind < 15.5) {
    vec3 wood = mix(vec3(.33, .24, .16), vec3(.60, .48, .34), noise(vec2(vOwn.x * 3., vOwn.y * 40. + vOwn.z * 40.)));
    vec3 iron = mix(vec3(.17, .18, .18), vec3(.44, .26, .15), smoothstep(.40, .68, wear));
    skin = light > 1.02 ? vec3(.66, .69, .70) * (.9 + .1 * fine) : light > .85 ? wood : light > .5 ? iron : light > .2 ? vec3(.06, .065, .07) : vec3(.68, .11, .07);
  } else if (kind > 16.5 && kind < 17.5) {
    // a life ring, orange with white bands, or an old tire
    float band = step(.5, fract(vGrain.x / 6.2832 * 4. + .125));
    skin = light > .5 ? mix(vec3(.93, .36, .10), vec3(.94, .93, .90), band) : vec3(.055, .055, .06) * (.8 + .5 * fine);
  } else if (kind > 17.5) {
    // shrimp baskets: woven, the color of straw
    skin = mix(vec3(.50, .40, .24), vec3(.78, .68, .46), step(.5, fract(vGrain.x * 14.)) * .6 + fine * .4);
    if (vFlat.y > .9) skin = vec3(.80, .52, .44) * (.75 + .5 * noise(vOwn.xz * 60.));
  } else {
    // the skiff: bare aluminum with a green stripe, and its dull inside with a rib every foot
    skin = vec3(.68, .71, .72) * (.84 + .16 * wear) * (.92 + .08 * fine);
    skin = mix(skin, vec3(.095, .36, .25), smoothstep(.29, .31, vOwn.y) * smoothstep(.39, .37, vOwn.y) * step(.95, light));
    if (dot(n, look) < 0.) {
      n = -n;
      skin = vec3(.45, .48, .49) * (.8 + .25 * wear) * (1. - .22 * smoothstep(.7, 1., sin(vOwn.x * 20.) * .5 + .5));
    }
  }
  vec3 c = lit(skin, n, at, 1., kind > 13.5 && kind < 14.5 ? .6 : 0.);
  // by night its deck lamps light whatever is under them
  if (kind < 15.5 || kind > 16.5) {
    float lamp = exp(-length(vOwn - vec3(-1.2, 3.2, 0.)) * .30) * smoothstep(3.9, 2.6, vOwn.y);
    c += skin * vec3(1., .80, .50) * lamp * 2.1 * (1. - uDay);
  }
  gl_FragColor = seen(c + glow, vP, vY);
}
`;

/** Lamps, each a point of light with a soft ring: on the boat, and at the pier's head. \`lamp\` is whose it is. */
export const LAMP_VERT = /* glsl */ `
${MARSH}
uniform vec4 uAt;
uniform float uRock, uFlip, uPx;
attribute float lamp;
varying vec4 vGlow;
void main() {
  float c = cos(uAt.w), s = sin(uAt.w);
  vec3 p = position;
  p.y += sin(uTime * .5) * .03 * uRock;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + uAt.xyz;
  p.y *= uFlip;
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  vec3 tone = lamp < .5 ? vec3(.95, .97, 1.) : lamp < 1.5 ? vec3(1., .80, .46) : lamp < 2.5 ? vec3(1., .16, .10) : lamp < 3.5 ? vec3(.15, 1., .45) : vec3(1., .78, .42);
  float size = lamp < .5 ? 1.5 : lamp < 1.5 ? 3.4 : lamp < 3.5 ? .9 : 3.2;
  float m = haze(p);
  float a = (1. - uOpen * smoothstep(.22, .50, m)) * (1. - uGone) * (1. - uDay);
  vGlow = vec4(tone, a * (uFlip > 0. ? 1. : .42));
  gl_PointSize = clamp(uPx * size * .9 / far, uPx * .014 * size, uPx * .30);
  gl_Position = projectionMatrix * v;
}
`;
export const LAMP_FRAG = /* glsl */ `
precision highp float;
varying vec4 vGlow;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  if (r > 1. || vGlow.a < .004) discard;
  float core = smoothstep(.13, .03, r), halo = pow(1. - r, 3.2);
  gl_FragColor = vec4((mix(vGlow.rgb, vec3(1.), .7) * core + vGlow.rgb * halo * .85) * vGlow.a, 0.);
}
`;

/** Pelicans far off, in a line low over the water: a few slow beats, then a long glide. */
export const FLOCK_VERT = /* glsl */ `
${MARSH}
attribute vec4 at;
attribute vec3 own;
varying vec3 vP;
void main() {
  // each follows the one in front, a little behind and to its side
  float go = uTime * 2.6 - own.z * 3.4;
  vec3 mid = vec3(110. - mod(go, 260.), at.y + sin(uTime * .3 + own.z * .8) * .5, at.z);
  float beat = fract(uTime * .11 - own.z * .035);
  float flap = sin(uTime * 6.5 - own.z * 1.1) * smoothstep(.0, .06, beat) * smoothstep(.42, .30, beat);
  vec3 p = position;
  // the wings go up and down from the shoulder
  float out_ = abs(p.z);
  p.y += out_ * (flap * .42 + .10) - out_ * out_ * .10;
  p = mid + p * at.w;
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const FLOCK_FRAG = /* glsl */ `
${MARSH}
varying vec3 vP;
void main() {
  gl_FragColor = done(mix(vec3(.10, .11, .17), vec3(.33, .30, .28), uDay), vP);
}
`;

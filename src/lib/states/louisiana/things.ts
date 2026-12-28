/*
 * How the things in the marsh are painted: the pier's weathered wood, the cordgrass, the mud, the floats. (The air
 * and the water are in shaders.ts, the pelican and the shrimp boat in creatures.ts.) Each is drawn twice, the
 * second time upside down in the water (uFlip at -1).
 */
import { MARSH } from "./shaders";

/** Turns a point over into the water, where it wavers with the ripples. */
export const MIRROR = /* glsl */ `
uniform float uFlip;
vec3 mirror(vec3 p) {
  if (uFlip > 0.) return p;
  float deep = min(1., p.y * 1.1);
  p.x += (sin(p.y * 5.2 + uTime * .8 + p.z * .7) * .034 + sin(p.y * 13. - uTime * 1.3 + p.x) * .013) * deep;
  p.z += sin(p.y * 7. + uTime * .6 + p.x * 1.3) * .020 * deep;
  p.y = -p.y;
  return p;
}
`;
/** What is seen of a thing: itself, or its picture in the water. Nothing shows from under the water. */
export const REFLECT = /* glsl */ `
uniform float uFlip;
vec4 seen(vec3 c, vec3 p, float y) {
  if (y < 0.) discard;
  if (uFlip < 0.) {
    float m = haze(p);
    vec3 d = normalize(p - uCam);
    // broken by the ripples, more the farther down it lies
    float broken = smoothstep(.25, .75, noise(vec2(p.x * 2.2 + uTime * .25, y * 9. - uTime * .5))) * smoothstep(.2, 2.4, y);
    c = mix(c, sky(vec3(d.x, abs(d.y), d.z)), m);
    c = mix(pool(c, d), sky(vec3(d.x, abs(d.y) + .1, d.z)), broken * .5);
    float a = (1. - uOpen * smoothstep(.22, .50, m)) * (1. - uGone);
    return vec4(c * a, a);
  }
  return done(c, p);
}
`;

/** The pier and the old pilings: boards and posts gone gray in the sun, dark and shelled where the tide reaches. */
export const WOOD_VERT = /* glsl */ `
${MARSH}${MIRROR}
uniform vec4 uAt;
attribute vec3 tint;
attribute vec2 grain;
varying vec3 vP, vN, vTint;
varying vec2 vGrain;
varying float vY;
void main() {
  float c = cos(uAt.w), s = sin(uAt.w);
  vec3 p = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c) + uAt.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = tint;
  vGrain = grain;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const WOOD_FRAG = /* glsl */ `
${MARSH}${REFLECT}
uniform vec3 uLamp;
varying vec3 vP, vN, vTint;
varying vec2 vGrain;
varying float vY;
void main() {
  float kind = vTint.x, light = vTint.y, own = vTint.z;
  vec3 n = normalize(vN), at = vec3(vP.x, vY, vP.z);
  float far = length(vP - uCam), open = 1.;
  vec3 skin, glow = vec3(0.);
  if (kind < 1.5) {
    // the grain runs the length of the wood, and the weather has opened cracks along it
    vec2 g = vec2(vGrain.x * 1.5 + own * 37., vGrain.y * 60. + own * 91.);
    float streak = noise(g) * .5 + noise(g * vec2(2.6, 2.2) + 5.) * .3 + noise(g * vec2(8., 4.5) + 2.) * .2;
    float crack = smoothstep(.33, .22, noise(vec2(vGrain.x * .8 + own * 11., vGrain.y * 150. + own * 7.))) * smoothstep(22., 5., far);
    float knot = smoothstep(.16, .05, length(fract(vec2(vGrain.x * .7 + own * 3., vGrain.y * 5. + own)) - .5) + .32 * step(.3, fract(own * 13.)));
    vec3 gray = mix(vec3(.37, .345, .32), vec3(.76, .725, .66), streak);
    vec3 brown = mix(vec3(.30, .215, .15), vec3(.60, .475, .345), streak);
    skin = mix(brown, gray, .30 + .62 * fract(own * 7.3)) * (.50 + .52 * light);
    skin *= (1. - crack * .5) * (1. - knot * .45);
    if (kind > .5) {
      if (n.y > .9) {
        // a post's sawn top shows its rings
        float ring = sin(length(vGrain) * 190. + noise(vGrain * 40.) * 3.);
        skin = mix(vec3(.62, .56, .47), vec3(.80, .75, .66), ring * .5 + .5) * (.75 + .3 * noise(vGrain * 90. + own));
      }
      // below the tide line: dark, green, and crusted with barnacles and oysters
      float line = .46 + noise(vec2(vGrain.y * 7., own * 5.)) * .16;
      float wet = smoothstep(line + .10, line - .12, vY);
      skin = mix(skin, mix(vec3(.105, .12, .085), vec3(.20, .23, .13), noise(vec2(vGrain.y * 30., vY * 14.))), wet * .86);
      float shell = smoothstep(.55, .68, noise(vec2(vGrain.y * 75., vY * 60. + own))) * smoothstep(.36, .10, vY);
      skin = mix(skin, vec3(.74, .72, .66) * (.7 + .5 * noise(vec2(vGrain.y * 200., vY * 170.))), shell * .8);
      // each board's shade on the post under the deck
      open = 1. - .5 * smoothstep(.15, .0, abs(vY - .86)) * step(vY, .95);
    } else {
      // nail heads at each end, and the worn middle where people walk
      float nail = smoothstep(.014, .008, length(vec2(abs(vGrain.x) - .52, fract(vGrain.y * 9. + .5) - .5) * vec2(1., .11)));
      skin *= 1. - nail * .6 * step(.9, n.y);
    }
  } else if (kind < 2.5) {
    // the tin roof: ridged, and rusting from its edges
    float ridge = sin(vGrain.y * 70.);
    n = normalize(n + vec3(ridge * .35, 0., 0.));
    float rust = smoothstep(.42, .66, cloud(vGrain * vec2(1.4, 3.) + own) + abs(vGrain.x) * .16);
    skin = mix(vec3(.60, .64, .67), vec3(.52, .285, .16), rust) * (.86 + .14 * ridge) * light;
  } else if (kind < 3.5) {
    skin = mix(vec3(.50, .43, .30), vec3(.74, .67, .52), noise(vec2(vGrain.y * 90. + vY * 160., own)));
  } else {
    skin = vec3(.80, .82, .78);
    glow = vec3(1., .80, .46) * 1.25 * (1. - uDay);
  }
  vec3 c = lit(skin, n, at, open, 0.) + glow;
  // by night the lamp at the pier's head lights the wood round it
  vec3 toLamp = uLamp - at;
  c += skin * vec3(1., .76, .42) * 2.4 * exp(-dot(toLamp, toLamp) * .055) * (.25 + .75 * max(dot(n, normalize(toLamp)), 0.)) * (1. - uDay);
  gl_FragColor = seen(c, vP, vY);
}
`;

/** Cordgrass: \`at\` is where a clump stands and how tall, \`own\` its turn, its own number and how much it sways. */
export const GRASS_VERT = /* glsl */ `
${MARSH}${MIRROR}
attribute vec4 at;
attribute vec3 own, tint;
varying vec3 vP, vN, vTint;
varying float vY, vOwn;
void main() {
  float t = tint.x, c = cos(own.x), s = sin(own.x);
  vec3 p = position * vec3(at.w * .85, at.w, at.w * .85);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  // the wind crosses the marsh in slow waves, and every blade answers from its foot
  float wave = sin(uTime * .8 + at.x * .30 + at.z * .21) * .65 + sin(uTime * 1.9 + at.x * 1.1 + own.y * 9. + tint.z * 5.) * .35;
  float bend = t * t * at.w * (.07 + .075 * wave) * own.z;
  p.x += bend;
  p.z += bend * .4;
  p += at.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = tint;
  vOwn = own.y;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const GRASS_FRAG = /* glsl */ `
${MARSH}${REFLECT}
varying vec3 vP, vN, vTint;
varying float vY, vOwn;
void main() {
  float t = vTint.x, light = vTint.y, own = vTint.z;
  vec3 at = vec3(vP.x, vY, vP.z), n = normalize(vN), look = normalize(uCam - at);
  if (dot(n, look) < 0.) n = -n;
  n = normalize(n + vec3(0., .55, 0.));
  // dark and wet at the foot, green up the blade, straw at the tip; a few blades are last year's
  vec3 green = mix(vec3(.25, .36, .12), vec3(.47, .57, .21), light * .7 + vOwn * .3);
  vec3 skin = mix(vec3(.115, .135, .07), green, smoothstep(.0, .38, t));
  skin = mix(skin, mix(vec3(.66, .63, .30), vec3(.86, .77, .44), light), smoothstep(.50, 1., t) * (.35 + .65 * own));
  skin = mix(skin, vec3(.72, .63, .40) * (.55 + .45 * t), step(.80, own) * .85);
  // deep among the blades little light gets in
  float open = mix(.30, 1., smoothstep(.05, .62, t));
  vec3 c = lit(skin, n, at, open, .75) * mix(.62, 1., smoothstep(.0, .5, t));
  gl_FragColor = seen(c, vP, vY);
}
`;

/** The banks: wet mud and oyster shell at the water, and the matted floor of the marsh behind it. */
export const MUD_VERT = /* glsl */ `
${MARSH}${MIRROR}
attribute vec3 tint;
varying vec3 vP, vN;
varying float vY, vIn;
void main() {
  vec3 p = position;
  vN = normal;
  vIn = tint.x;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const MUD_FRAG = /* glsl */ `
${MARSH}${REFLECT}
varying vec3 vP, vN;
varying float vY, vIn;
void main() {
  vec3 at = vec3(vP.x, vY, vP.z), n = normalize(vN), look = normalize(uCam - at);
  float lumps = cloud(at.xz * 3.1) * .7 + noise(at.xz * 23.) * .3;
  vec3 mud = mix(vec3(.10, .088, .07), vec3(.25, .215, .17), lumps);
  float shell = smoothstep(.60, .70, noise(at.xz * 37.)) * smoothstep(.9, .1, vIn) * smoothstep(.45, .65, cloud(at.xz * .8 + 3.));
  mud = mix(mud, vec3(.70, .68, .62), shell * .6);
  vec3 floor_ = mix(vec3(.17, .185, .09), vec3(.36, .34, .17), cloud(at.xz * 2.3 + 9.));
  vec3 skin = mix(mud, floor_, smoothstep(.35, 1.1, vIn + (lumps - .5) * .5));
  vec3 c = lit(skin, n, at, 1., 0.);
  // wet mud shines with the sky
  float wet = smoothstep(.7, .0, vIn) * pow(1. - max(dot(n, look), 0.), 3.);
  c = mix(c, sky(reflect(-look, n)), wet * .55);
  gl_FragColor = seen(c, vP, vY);
}
`;

/** Crab-trap floats, riding the ripples. */
export const FLOAT_VERT = /* glsl */ `
${MARSH}${MIRROR}
attribute vec4 at;
attribute vec3 own;
varying vec3 vP, vN, vOwn;
varying float vY;
void main() {
  float bob = sin(uTime * 1.3 + own.x * 5.), tip = sin(uTime * .9 + own.x * 3.) * .22;
  vec3 p = position, n = normal;
  p = vec3(p.x * cos(tip) - p.y * sin(tip), p.x * sin(tip) + p.y * cos(tip), p.z);
  n = vec3(n.x * cos(tip) - n.y * sin(tip), n.x * sin(tip) + n.y * cos(tip), n.z);
  vOwn = vec3(position.y, own.y, 0.);
  p += at.xyz + vec3(0., .035 + bob * .022, 0.);
  vN = n;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const FLOAT_FRAG = /* glsl */ `
${MARSH}${REFLECT}
varying vec3 vP, vN, vOwn;
varying float vY;
void main() {
  vec3 band = vOwn.y < .5 ? vec3(.92, .40, .12) : vec3(.16, .36, .66);
  vec3 skin = mix(vec3(.93, .92, .87), band, smoothstep(.012, .022, vOwn.x) * smoothstep(.085, .075, vOwn.x));
  vec3 c = lit(skin, normalize(vN), vec3(vP.x, vY, vP.z), 1., 0.);
  gl_FragColor = seen(c, vP, vY);
}
`;

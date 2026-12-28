/*
 * How the pasture is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * uDay goes from 0 (night, dark mode) to 1 (a clear afternoon, light mode). The sun is ahead and to the right, so
 * the fence throws its shadow toward the walker. `air` is the sky's color looking a given way, and `done` puts a
 * length of summer haze in front of a thing. uOpen clears the far country at the page's end, so Karman's valley
 * stands where the fields were, and uGone takes away what is left.
 */
import { STARS } from "../stars";

export const BLUEGRASS = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(.55, .62, -.56));
const vec3 MOON = normalize(vec3(-.50, .42, -.76));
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
  float sun = max(dot(d, SUN), 0.);
  vec3 day = mix(vec3(.80, .885, .93), vec3(.235, .47, .83), pow(smoothstep(-.02, .75, up), .72));
  day += vec3(.20, .16, .08) * pow(sun, 6.) * (1. - up * .6);
  vec3 night = mix(vec3(.085, .125, .235), vec3(.016, .026, .085), smoothstep(.0, .62, up));
  night += vec3(.10, .12, .19) * pow(max(dot(d, MOON), 0.), 6.);
  return mix(night, day, uDay);
}
vec4 done(vec3 c, vec3 p) {
  float far = length(p - uCam);
  float m = 1. - exp(-max(far - 5., 0.) * mix(.0075, .0058, uDay));
  vec3 d = normalize(p - uCam);
  c = mix(c, air(vec3(d.x, .015, d.z)), m);
  float a = (1. - uOpen * smoothstep(.10, .30, m)) * (1. - uGone);
  return vec4(c * a, a);
}
/** \`thin\` is how much light comes through from behind, as it does through a leaf or a blade of grass. */
vec3 lit(vec3 skin, vec3 n, vec3 p, float open, float thin) {
  vec3 look = normalize(uCam - p);
  float sun = max(dot(n, SUN), 0.) * open, moon = max(dot(n, MOON), 0.) * open;
  float back = max(dot(-n, SUN), 0.) * thin * open, moonBack = max(dot(-n, MOON), 0.) * thin * open;
  float sky = n.y * .5 + .5;
  vec3 day = mix(vec3(.30, .36, .30), vec3(.52, .66, .88), sky) * (.78 + .22 * open) + vec3(1.20, 1.08, .86) * (sun + back * .8);
  vec3 night = mix(vec3(.060, .085, .13), vec3(.14, .19, .33), sky) + vec3(.34, .43, .62) * (moon + moonBack * .7);
  float edge = pow(1. - abs(dot(n, look)), 3.);
  return skin * (mix(night, day, uDay) + edge * mix(vec3(.07, .09, .15), vec3(.16, .17, .15), uDay) * open);
}
`;

/** The fence's line, the same as land.ts draws it, and the picture of the poplar's shade. */
const FENCE = /* glsl */ `
float fenceAt(float z) { return sin(z * .06 + .3) * 1.5 + 2.1; }
uniform sampler2D uShade;
uniform vec4 uShadeAt;
float shade(vec2 xz) {
  vec2 q = (xz - uShadeAt.xy) / uShadeAt.zw;
  return texture2D(uShade, q).r * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
}
/** The shadow the long fence throws toward the walker: four planks, and a post every eight feet. */
float fenceShadow(vec2 xz, float far) {
  float d = xz.x - fenceAt(xz.y);
  float h = -d / .887;
  if (h < -.05 || h > 1.5) return 0.;
  float zf = xz.y - .903 * h;
  h = -(xz.x - fenceAt(zf)) / .887;
  float soft = .012 + far * .0016;
  float planks = 0.;
  for (int i = 0; i < 4; i++) {
    float c = .36 + .30 * float(i);
    planks = max(planks, smoothstep(.074 + soft, .074 - soft, abs(h - c)));
  }
  float k = fract((6.2 - zf) / 2.44 + .5) - .5;
  float post = smoothstep(.062 + soft, .062 - soft, abs(k) * 2.44) * step(0., h) * step(h, 1.42);
  return max(planks, post) * smoothstep(60., 14., far);
}
`;

/** The turf: grazed bluegrass, darker and lighter in patches, clover in it, and worn to earth in the gateway. */
export const LAND_VERT = /* glsl */ `
varying vec3 vP, vN;
void main() {
  vP = position;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${BLUEGRASS}${FENCE}
uniform vec3 uGate;
varying vec3 vP, vN;
void main() {
  vec3 n = normalize(vN);
  float far = length(vP - uCam), near = smoothstep(12., 2., far);
  // short blades, lying every way
  float blade = noise(vec2(vP.x * 41. + vP.z * 17., vP.z * 23. - vP.x * 9.)) * .4 + noise(vec2(vP.x * 19. - vP.z * 47., vP.z * 11. + vP.x * 27.)) * .35 + noise(vP.xz * 96.) * .25;
  float patch_ = cloud(vP.xz * .21 + 4.);
  float clump = noise(vP.xz * 2.7) * .6 + noise(vP.xz * 6.9 + 3.) * .4;
  float field = cloud(vP.xz * .035 + 11.);
  vec3 skin = mix(vec3(.070, .165, .060), vec3(.30, .43, .15), patch_ * .62 + .08 + (blade - .5) * .55 * near + (clump - .5) * .55 * (.4 + .6 * near));
  // seed heads and last year's straw, in drifts
  float straw = smoothstep(.50, .78, noise(vP.xz * .9 + 31.) * .6 + noise(vP.xz * 2.3 + 5.) * .4 + (blade - .5) * .3 * near);
  skin = mix(skin, mix(vec3(.40, .40, .19), vec3(.62, .58, .32), blade), straw * .36);
  // bluegrass is a cool green; where it has gone to seed there is a faint blue-violet bloom over it
  skin = mix(skin, skin * vec3(.92, 1.02, 1.12) + vec3(.012, .02, .05), smoothstep(.42, .7, field) * .55);
  // paler where the horses have grazed it close
  skin = mix(skin, vec3(.40, .47, .20), smoothstep(.56, .8, cloud(vP.xz * .12 + 40.)) * .34);
  // white clover, a few heads to a step
  vec2 g = vP.xz * 6.4, cell = floor(g), f = fract(g) - .5;
  float h = hash(cell);
  vec2 off = (vec2(hash(cell + 4.1), hash(cell + 9.2)) - .5) * .7;
  float head = smoothstep(.12, .05, length(f - off)) * step(.74, h) * smoothstep(.40, .62, patch_);
  skin = mix(skin, vec3(.94, .94, .90), head * smoothstep(15., 4., far) * .85);
  // bare earth where every hoof goes through the gateway, and a thin worn line along the fence
  float grit = noise(vP.xz * 4.3) * .45 + noise(vP.xz * 11.) * .25 + noise(vP.xz * 37.) * .3;
  vec3 earth = mix(vec3(.30, .21, .14), vec3(.57, .46, .33), grit);
  float gate = smoothstep(3.4, .6, length((vP.xz - uGate.xy) * vec2(1., .55)) + (noise(vP.xz * 1.9) - .5) * 1.6);
  float walked = smoothstep(.55, .10, abs(vP.x - fenceAt(vP.z) + .55) + (noise(vP.xz * 2.2) - .5) * .5) * .32;
  skin = mix(skin, earth, max(gate * .85, walked * smoothstep(.35, .6, clump)));
  // by night the moon is on the other side, and its shadows are faint
  float dark = max(shade(vP.xz) * .78, fenceShadow(vP.xz, far) * .62) * mix(.22, 1., uDay);
  float open = 1. - dark;
  open *= mix(1., .74 + .26 * smoothstep(.3, .7, blade), near);
  gl_FragColor = done(lit(skin, n, vP, open, .22), vP);
}
`;

/** Everything that is placed and turned as a whole: \`at\` is where and how big, \`own\` its turn and its own number. */
const PLACED = /* glsl */ `
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vOwn, vTint;
varying vec2 vSpot;
vec3 turned(vec3 v) {
  float c = cos(own.x), s = sin(own.x);
  return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}
`;

/** Fence, gate, barn, trunks. tint.x says what a piece is made of (shapes.ts). */
export const SOLID_VERT = /* glsl */ `
${BLUEGRASS}${PLACED}
void main() {
  vec3 p = turned(position * at.w) + at.xyz;
  vOwn = position;
  vSpot = vec2(floor(tint.z + .003) / 200., fract(tint.z + .003) / .99);
  vN = turned(normal);
  vTint = vec3(tint.xy, own.y);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const SOLID_FRAG = /* glsl */ `
${BLUEGRASS}${FENCE}
varying vec3 vP, vN, vOwn, vTint;
varying vec2 vSpot;
void main() {
  float kind = vTint.x, light = vTint.y;
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  float far = length(vP - uCam), open = 1.;
  vec3 skin, glow = vec3(0.);
  if (kind < .5) {
    // white paint over sawn boards: the grain shows through, and the weather has greyed it in streaks
    float along = dot(vP.xz, vec2(.31, .95));
    float grain = noise(vec2(along * 2.2, vP.y * 90.)) * .6 + noise(vec2(along * 9., vP.y * 240.)) * .4;
    float worn = smoothstep(.52, .86, noise(vec2(along * .9 + 7., vP.y * 6.)) * .6 + noise(vP.xz * 3.1 + vP.y * 2.) * .4);
    skin = mix(vec3(.955, .955, .93), vec3(.80, .79, .74), (grain - .5) * .5 * smoothstep(9., 1.5, far) + .12 + worn * .34);
    skin *= .82 + .36 * light;
    open = 1. - shade(vP.xz) * .7;
    // white paint in open shade is still bright: it takes the sky and the lit grass
    glow = skin * mix(vec3(.02, .025, .04), vec3(.26, .27, .25), uDay) * (.6 + .4 * open);
  } else if (kind < 2.5) {
    // the barn's walls: white boards with battens, stall windows down the sides, a wide door in each end
    vec2 q = vSpot;
    bool end = kind > 1.5;
    float board = smoothstep(.06, .0, abs(fract(q.x * (end ? 22. : 50.)) - .5) - .42);
    skin = vec3(.93, .93, .90) * (1. - board * .10) * (.90 + .10 * noise(q * vec2(40., 9.)));
    vec3 trim = vec3(.10, .21, .15);
    float lamp = 0.;
    if (end) {
      float door = step(abs(q.x - .5), .21) * step(q.y, .40);
      float loft = step(abs(q.x - .5), .075) * step(.56, q.y) * step(q.y, .74);
      skin = mix(skin, trim * (.8 + .5 * step(.47, abs(fract((q.x - .29) / .21) - .5))), door);
      skin = mix(skin, trim, loft);
      skin = mix(skin, trim, step(.93, q.y + abs(q.x - .5) * .0));
      lamp = loft * .7 + door * step(abs(q.x - .5), .015);
    } else {
      float cell = fract(q.x * 9.), w = step(abs(cell - .5), .16) * step(.42, q.y) * step(q.y, .66);
      float frame = step(abs(cell - .5), .20) * step(.38, q.y) * step(q.y, .70);
      skin = mix(skin, trim, frame);
      skin = mix(skin, vec3(.08, .10, .13), w);
      lamp = w * step(.45, hash(vec2(floor(q.x * 9.), 3.)));
      skin = mix(skin, trim, step(q.y, .05));
    }
    glow = vec3(1., .70, .32) * lamp * (1. - uDay) * 1.15;
  } else if (kind < 3.5) {
    // a dark green metal roof, seamed
    float seam = smoothstep(.07, .0, abs(fract(vSpot.x * 46.) - .5) - .44);
    skin = vec3(.085, .16, .125) * (1. - seam * .25) * (.9 + .2 * noise(vSpot * vec2(30., 6.)));
    float shine = pow(max(dot(reflect(-SUN, n), look), 0.), 10.);
    skin += vec3(.25, .27, .26) * shine * uDay;
  } else if (kind < 4.5) {
    // tulip poplar bark: grey-brown, in long interlacing furrows
    float turn = vSpot.x * 6.2832;
    vec2 q = vec2(cos(turn) * 2.2 + sin(turn) * 1.1, vOwn.y);
    float furrow = noise(vec2(vSpot.x * 34. + noise(vec2(vOwn.y * 1.4, vSpot.x * 8.)) * 2.4, vOwn.y * 1.1));
    furrow = smoothstep(.25, .75, furrow);
    skin = mix(vec3(.20, .165, .135), vec3(.56, .50, .42), furrow * .8 + noise(q * 9.) * .2);
    // lichen, grey-green, on the weather side
    skin = mix(skin, vec3(.50, .56, .46), smoothstep(.62, .8, noise(q * vec2(1.6, .7) + 9.)) * .35);
    // up in its own crown the trunk is in shade
    open = mix(.5, 1., smoothstep(9., 2., vOwn.y));
  } else {
    // the gate: galvanized pipe, dulled
    skin = vec3(.48, .50, .50) * (.85 + .3 * noise(vP.xy * 30.));
    float shine = pow(max(dot(reflect(-SUN, n), look), 0.), 14.);
    skin += vec3(.5) * shine * uDay;
  }
  vec3 c = lit(skin, n, vP, open, 0.) + glow;
  gl_FragColor = done(c, vP);
}
`;

/** Grass, goldenrod and the trees' leaves. tint.x says what a piece is (shapes.ts), tint.y how light it is. */
export const PLANT_VERT = /* glsl */ `
${BLUEGRASS}${PLACED}
void main() {
  float kind = tint.x;
  vec3 p = turned(position * at.w);
  vOwn = position;
  vSpot = vec2(floor(tint.z + .003) / 200., fract(tint.z + .003) / .99);
  vec3 n = turned(normal);
  // the wind crosses the pasture in slow waves: grass bends with it, the flowers nod, the leaves only turn
  vec2 w = at.xz * .13 + uTime * vec2(.31, .19);
  float gust = sin(w.x + sin(w.y) * 1.3) * .6 + sin(w.x * 2.3 + w.y * 1.7 + own.y * 6.) * .4;
  if (kind < .5) {
    float high = position.y;
    p.xz += vec2(.075, .035) * gust * high * high * at.w + vec2(.018, -.011) * sin(uTime * 2.4 + own.y * 40. + high * 3.) * high * at.w;
  } else if (kind < 3.5) {
    float high = position.y;
    p.xz += vec2(.05, .024) * gust * high * high * at.w + vec2(.010, -.008) * sin(uTime * 1.7 + own.y * 30.) * high * at.w;
  } else {
    float flutter = sin(uTime * 1.9 + position.x * 2.1 + position.z * 1.7 + position.y * 1.3 + own.y * 9.);
    p += n * flutter * .035 * at.w + vec3(.05, 0., .03) * gust * smoothstep(3., 16., position.y) * at.w;
  }
  p += at.xyz;
  vN = n;
  vTint = vec3(tint.xy, own.y);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const PLANT_FRAG = /* glsl */ `
${BLUEGRASS}${FENCE}
varying vec3 vP, vN, vOwn, vTint;
varying vec2 vSpot;
void main() {
  float kind = vTint.x, light = vTint.y, seed = vTint.z;
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  if (dot(n, look) < 0.) n = -n;
  float far = length(vP - uCam), thin = 0., open = 1.;
  vec3 skin;
  if (kind < .5) {
    float high = vSpot.y;
    vec3 base = mix(vec3(.075, .19, .065), vec3(.34, .54, .17), high);
    skin = mix(base, vec3(.62, .62, .34), smoothstep(.6, 1., high) * (.15 + .45 * fract(seed * 13.)));
    skin *= .84 + .32 * light;
    n = normalize(n + vec3(0., .7, 0.));
    open = 1. - max(shade(vP.xz) * .7, fenceShadow(vP.xz, far) * .5) * (1. - high * .5) * mix(.22, 1., uDay);
    thin = .8;
  } else if (kind < 1.5) {
    skin = mix(vec3(.20, .30, .10), vec3(.40, .46, .18), vSpot.y);
    n = normalize(n + vec3(0., .5, 0.));
    thin = .5;
  } else if (kind < 2.5) {
    skin = mix(vec3(.11, .27, .08), vec3(.36, .55, .16), light * .7 + .15);
    n = normalize(n + vec3(0., .5, 0.));
    thin = .6;
  } else if (kind < 3.5) {
    // a plume of goldenrod: hundreds of small flower heads along arching sprays
    vec2 q = vSpot;
    float edge = 1. - abs(q.x - .5) * 2.;
    float heads = noise(vec2(q.x * 7. + seed * 20., q.y * 17. + light * 9.)) * .6 + noise(vec2(q.x * 19., q.y * 43. + seed * 7.)) * .4;
    float keep = heads + edge * .55 - .52 * smoothstep(.0, 1., q.y) - .08;
    if (keep < mix(.36, .18, smoothstep(6., 22., far))) discard;
    float fine_ = noise(vec2(q.x * 46., q.y * 110.) + seed * 30.);
    skin = mix(vec3(.62, .38, .01), vec3(.96, .76, .10), smoothstep(.25, .8, heads) * .6 + fine_ * .3 + light * .1);
    skin = mix(skin, vec3(.36, .44, .10), smoothstep(.5, .2, keep) * .6);
    n = normalize(n + vec3(0., .8, 0.));
    thin = .7;
  } else {
    // a sprig of leaves, cut out of a flat piece: one leaf in the middle and up to six round it, no two alike
    vec2 q = (vSpot - .5) * 2.;
    float turn = seed * 40. + light * 17. + floor(vOwn.y * 3.) + floor(vOwn.x * 2.);
    float r = length(q), a = atan(q.y, q.x) + turn;
    float sector = floor(a / 1.0472);
    float one = hash(vec2(sector, floor(turn * 7.)));
    float fa = a - (sector + .5 + (one - .5) * .35) * 1.0472;
    vec2 l = vec2(r * cos(fa) - (.50 + one * .16), r * sin(fa));
    // a tulip poplar leaf is broad and nearly square, cut off straight at its tip
    float big = .78 + .5 * fract(one * 7.3);
    float outer = pow(abs(l.x) / (.33 * big), 2.6) + pow(abs(l.y) / (.25 * big), 2.6) + step(one, .16) * 9.;
    float c = cos(turn), s = sin(turn);
    vec2 m = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    float inner = pow(abs(m.x) / .30, 2.6) + pow(abs(m.y) / .23, 2.6);
    float leaf = min(outer, inner);
    // far off a crown is its whole shape, not its leaves
    if (leaf > mix(1., 3.2, smoothstep(30., 90., far)) || r > 1.) discard;
    float which = outer < inner ? one : .5;
    float tone = clamp(light + (which - .5) * .30, 0., 1.);
    skin = mix(vec3(.030, .115, .045), vec3(.30, .50, .13), tone * tone * .35 + tone * .65);
    // the midrib, and the leaf's own slight gloss
    float rib = outer < inner ? smoothstep(.022, .0, abs(l.y)) : smoothstep(.022, .0, abs(m.y));
    skin = mix(skin, skin * 1.4 + .03, rib * .5 * smoothstep(14., 4., far));
    n = normalize(n + vec3(0., .25, 0.) + vec3(l.y, 0., l.x) * .2);
    open = .22 + .78 * smoothstep(.0, .62, light);
    thin = .5;
  }
  vec3 c = lit(skin, n, vP, open, thin);
  if (kind > 2.5 && kind < 3.5) c = mix(c * 1.1 + skin * .02, c * .92 + skin * .04, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** The mare, the foal, the horses far off, and the cardinal. part.x says which part of the animal a point is
 *  (animals.ts); \`moves\` how far it goes with the head and with the tail. */
export const ANIMAL_VERT = /* glsl */ `
${BLUEGRASS}
attribute vec4 at;
attribute vec3 own;
attribute vec3 part;
attribute vec2 moves;
uniform float uBird;
varying vec3 vP, vN, vPart, vOwn;
varying float vCoat;
/** A bird looks about in quick turns and holds still between them. */
float glance(float t, float seed) {
  float i = floor(t), f = smoothstep(.82, 1., fract(t));
  return mix(hash(vec2(i, seed)), hash(vec2(i + 1., seed)), f) * 2. - 1.;
}
void main() {
  vec3 p = position, n = normal;
  float t = uTime + own.z * 20.;
  if (uBird > .5) {
    // the head turns on the neck; the tail tips to keep its balance
    float yaw = glance(t / 1.9, own.z) * .9 * moves.x;
    vec2 pivot = vec2(.045, 0.);
    float c = cos(yaw), s = sin(yaw);
    p.xz = pivot + vec2((p.x - pivot.x) * c - p.z * s, (p.x - pivot.x) * s + p.z * c);
    n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
    p.y += moves.y * (glance(t / 1.3 + 4., own.z + 2.) * .008 - .002);
  } else {
    // a grazing horse works along the grass, swinging its head a little; one that stands looks round slowly
    float swing = sin(t * .43) * .6 + sin(t * .97 + 1.) * .4;
    p.z += moves.x * swing * .11;
    p.x += moves.x * sin(t * 1.9) * .012;
    // the tail swishes at the flies, now and then
    float fly = smoothstep(.55, 1., sin(t * .7 + own.z * 9.)) ;
    p.z += moves.y * moves.y * (sin(t * 1.1) * .06 + sin(t * 6.3) * .16 * fly);
  }
  float c = cos(own.x), s = sin(own.x);
  p *= at.w;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
  vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  vPart = part;
  vOwn = position;
  vCoat = own.y;
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const ANIMAL_FRAG = /* glsl */ `
${BLUEGRASS}
uniform float uBird;
varying vec3 vP, vN, vPart, vOwn;
varying float vCoat;
void main() {
  float kind = vPart.x, along = vPart.y, round_ = vPart.z;
  // 0 along the back, 1 along the belly
  float under = 1. - abs(round_ - .5) * 2.;
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  float far = length(vP - uCam);
  vec3 skin;
  float gloss = .0;
  if (uBird > .5) {
    // the cock is red all over; the hen is buff, with red only in her crest, wings and tail
    bool hen = vCoat > .5;
    vec3 red = hen ? vec3(.66, .50, .34) : vec3(.86, .075, .045);
    skin = red;
    if (kind > 6.5 || (kind > 3.5 && kind < 4.5)) {
      // wings and tail: a duskier red, the feathers' edges showing
      float feather = smoothstep(.3, .5, abs(fract(along * 5. + round_ * 2.) - .5));
      skin = mix(vec3(.50, .085, .075), vec3(.74, .09, .06), feather);
      if (hen) skin = mix(vec3(.36, .22, .16), vec3(.70, .26, .16), feather);
    } else if (kind > 5.5) {
      skin = vec3(.96, .36, .10);
    } else if (kind > 4.5) {
      skin = hen ? vec3(.78, .30, .18) : vec3(.92, .10, .05);
    } else if (kind > 2.5) {
      skin = vec3(.42, .26, .20);
    } else if (kind > 1.5) {
      // the black mask round the bill, and the eye in it
      float mask = smoothstep(.50, .62, along) * smoothstep(.10, .22, under);
      skin = mix(red, vec3(.045, .035, .04), mask * (hen ? .55 : 1.));
    } else {
      skin = mix(red, red * vec3(.78, .9, .9), smoothstep(.3, .9, under));
    }
    gloss = .12;
  } else {
    // the coat: bay, chestnut, grey or near black
    vec3 coat = vCoat < .5 ? vec3(.36, .165, .07) : vCoat < 1.5 ? vec3(.56, .29, .12) : vCoat < 2.5 ? vec3(.52, .52, .51) : vec3(.11, .075, .055);
    vec3 points = vCoat < .5 ? vec3(.045, .035, .035) : vCoat < 1.5 ? vec3(.48, .27, .13) : vCoat < 2.5 ? vec3(.30, .30, .31) : vec3(.04, .03, .03);
    skin = coat * (.86 + .28 * noise(vOwn.xy * 6. + vOwn.z * 4.));
    // paler under the belly and inside the legs
    skin = mix(skin, skin * 1.22 + .02, smoothstep(.55, 1., under) * step(kind, .5) * .5);
    if (kind > .5 && kind < 1.5) {
      // the mane lies along the crest of the neck and falls to one side
      float mane = smoothstep(.16, .05, under) + smoothstep(.34, .10, under) * step(.5, round_) * smoothstep(.1, .3, along) * .9;
      skin = mix(skin, points, clamp(mane, 0., 1.));
    } else if (kind > 1.5 && kind < 2.5) {
      skin = mix(skin, points, smoothstep(.10, .03, under) * smoothstep(.45, .1, along));
      // a white blaze down the face, and a darker, softer muzzle
      skin = mix(skin, vec3(.93, .91, .87), smoothstep(.17, .08, under) * smoothstep(.12, .3, along) * smoothstep(.98, .8, along) * step(vCoat, 1.5));
      skin = mix(skin, skin * .45, smoothstep(.80, .98, along) * smoothstep(.1, .3, under));
      // the eye
      float eye = smoothstep(.055, .03, length(vec2((along - .26) * 1.4, under - .33)));
      skin = mix(skin, vec3(.02), eye);
    } else if (kind > 2.5 && kind < 3.5) {
      skin = mix(skin, points, smoothstep(.40, .56, along));
      // a white sock on the chestnut, and every hoof dark
      skin = mix(skin, vec3(.90, .88, .84), smoothstep(.74, .78, along) * step(.5, vCoat) * step(vCoat, 1.5) * .9);
      skin = mix(skin, vec3(.10, .09, .085), smoothstep(.925, .94, along));
    } else if (kind > 3.5 && kind < 4.5) {
      // long hairs: streaked along their length
      float hair = noise(vec2(round_ * 60., along * 3.));
      skin = points * (.7 + .8 * hair) + vec3(.02, .015, .012);
    } else if (kind > 4.5) {
      skin = mix(skin, points, .35);
    }
    gloss = (kind < 3.5 ? .30 : .12) * (vCoat > 1.5 && vCoat < 2.5 ? .3 : 1.);
  }
  // under the belly and between the legs little light arrives
  float form = mix(.42, 1., smoothstep(-.9, .25, n.y));
  vec3 c = lit(skin, n, vP, form, 0.);
  // the side away from the sun is lit by the whole bright field: it still has a round to it
  float fill = max(dot(n, normalize(vec3(-.62, .30, .72))), 0.);
  c += skin * fill * mix(vec3(.10, .13, .20), vec3(.50, .50, .46), uDay) * form;
  // a groomed coat shines where the sun strikes it
  vec3 half_ = normalize(mix(MOON, SUN, uDay) + look);
  c += mix(vec3(.10, .12, .18), vec3(1., .94, .82), uDay) * pow(max(dot(n, half_), 0.), 14.) * gloss * .5 * (.4 + skin * 2.);
  gl_FragColor = done(c, vP);
}
`;

/** All round: the afternoon sky with its fair-weather clouds, or the stars, and the far Bluegrass: field behind
 *  field of pasture, each with its trees along the fence lines, paling toward the sky. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${BLUEGRASS}
varying vec3 vP;
${STARS}
const int FIELDS = 5;
const float LAST = 4.;
/** How high field \`k\`'s far edge stands looking the way \`a\`: 0 is the farthest, a pale line under the sky. */
float crest(float a, float k) {
  float t = k / LAST;
  float f = mix(3.4, 1.3, t);
  float n = noise(vec2(a * f + k * 17.3, k * 3.1)) * .6 + noise(vec2(a * f * 2.7 + k * 7.7, k * 5.3)) * .4;
  return mix(.050, -.012, pow(t, .9)) + (n - .5) * 2. * mix(.010, .022, t);
}
/** Fair-weather clouds, in rows: flat underneath, heaped on top, and bigger the nearer (the higher) they are.
 *  Gives how thick the cloud is that way, and how high in its own heap that part is. */
vec2 cumulus(float a, float e) {
  float thick = 0., light = 0.;
  for (int r = 0; r < 4; r++) {
    float k = float(r);
    float base = .085 + k * .075 + k * k * .012;
    float s = mix(7.5, 2.6, k / 3.);
    float x = a * s + k * 11.3 + uTime * .004 * (1. + k * .5);
    float there = smoothstep(.50, .74, noise(vec2(x * .8, k * 5.)));
    float heap = there * (.30 + .70 * (noise(vec2(x * 2.6, k)) * .6 + noise(vec2(x * 6.1, k + 3.)) * .4));
    float h = (e - base) * s * 1.45;
    float bumps = (noise(vec2(x * 9., h * 9. + k)) - .5) * .16 + (noise(vec2(x * 21., h * 21.)) - .5) * .07;
    float in_ = heap * .62 - h + bumps;
    float t = smoothstep(.0, .07, in_) * smoothstep(-.012, .02, h + bumps * .15);
    float l = clamp(h / max(heap * .62, .05), 0., 1.);
    thick = max(thick, t);
    light = mix(light, .28 + .72 * l + bumps * 1.3, t);
  }
  return vec2(thick, clamp(light, 0., 1.));
}
void main() {
  vec3 d = normalize(vP - uCam);
  float a = atan(d.x, -d.z), e = d.y;
  vec3 c = air(d);
  float sunward = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(SUN.x, 0., SUN.z))), 0.), 2.);
  vec2 cu = cumulus(a, e);
  float cover = cu.x * (1. - smoothstep(.60, .85, e));
  // lit from the sun's side, grey-blue underneath
  vec3 white = mix(vec3(.62, .68, .80), vec3(1., .99, .965), smoothstep(.0, .75, cu.y + sunward * .18));
  white = mix(white, air(vec3(d.x, .02, d.z)), smoothstep(.34, .06, e) * .5);
  vec3 dusk = mix(vec3(.060, .075, .135), vec3(.21, .25, .37), cu.y * (.5 + .5 * pow(max(dot(d, MOON), 0.), 2.)));
  c += stars(d) * (1. - uDay) * smoothstep(.03, .24, e) * (1. - cover);
  c = mix(c, mix(dusk, white, uDay), cover * mix(.85, .96, uDay));
  // the sun itself is high and out of sight; the moon is not
  float off = length(d - MOON);
  float face = smoothstep(.040, .0375, off);
  vec3 moon = vec3(.97, .95, .885) * (.88 + .14 * smoothstep(.35, .65, cloud((d.xy - MOON.xy) * 36. + 5.)));
  c = mix(c, moon, face * (1. - uDay) * (1. - cover * .8));
  c += vec3(.30, .33, .46) * exp(-off * 8.) * (1. - uDay) * (1. - face);

  if (e > .09) {
    float clear = (1. - uOpen) * (1. - uGone);
    gl_FragColor = vec4(c * clear, clear);
    return;
  }
  vec3 haze = air(vec3(d.x, .015, d.z));
  vec3 land = vec3(0.);
  float covered = 0.;
  for (int j = 0; j < FIELDS; j++) {
    int i = FIELDS - 1 - j;
    float k = float(i), t = k / LAST;
    float top = crest(a, k);
    // trees along the far edge of each field: single crowns, clumps, and gaps between
    float f = mix(170., 95., t);
    float crowns = noise(vec2(a * f + k * 31., k * 7.)) * .55 + noise(vec2(a * f * 2.6 + k * 11., k * 3.)) * .45;
    crowns = smoothstep(.15, .85, crowns);
    float stand = smoothstep(.36, .62, noise(vec2(a * mix(15., 6., t) + k * 5., k * 9.)));
    float trees = stand * (.35 + .65 * crowns) * mix(.010, .020, t);
    float under = top + trees - e;
    float in_ = smoothstep(-.0007, .0007, under);
    if (in_ <= 0.) continue;
    float wood = smoothstep(.0, mix(.004, .010, t), top + trees - e) * step(e, top + trees) * step(top - mix(.004, .010, t), e) * stand;
    // the fields themselves: pasture, hay cut pale, a darker one here and there
    float lot = noise(vec2(a * mix(26., 9., t) + k * 13., floor((top - e) * mix(260., 90., t)) + k * 3.));
    vec3 grass = mix(vec3(.26, .46, .18), vec3(.50, .62, .28), lot);
    grass = mix(grass, vec3(.70, .68, .40), smoothstep(.78, .86, lot) * .7);
    vec3 dayc = mix(grass, vec3(.10, .23, .11) * (.75 + .6 * crowns), wood);
    dayc += vec3(.10, .09, .03) * wood * crowns * sunward;
    dayc = mix(dayc, haze, mix(.74, .22, t));
    vec3 nightc = mix(vec3(.050, .085, .105), vec3(.018, .034, .050), wood);
    nightc = mix(nightc, haze, mix(.70, .25, t));
    vec3 field_ = mix(nightc, dayc, uDay);
    land += field_ * in_ * (1. - covered);
    covered += in_ * (1. - covered);
    if (covered > .995) break;
  }
  c = c * (1. - covered) + land;
  float alpha = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * alpha, alpha);
}
`;

/**
 * By night, fireflies low over the grass, each on its own time: a slow rise, a glow, and dark again. By day the
 * same specks are seed fluff and midges in the sun.
 */
export const FLY_VERT = /* glsl */ `
${BLUEGRASS}
uniform float uPx;
attribute vec4 own;
varying float vGlow;
void main() {
  vec3 box = vec3(26., 2.4, 30.);
  vec3 p = position * box;
  p += vec3(sin(uTime * .21 + own.x * 40.), sin(uTime * .29 + own.y * 40.) * .35, cos(uTime * .17 + own.z * 40.)) * (.4 + own.w * .5);
  p.x += uTime * .16 * uDay;
  vec3 low = uCam + vec3(-13., -1.75, -30.);
  p = low + mod(p - low, box);
  // each one lights for a second or so, rising a little as it does
  float beat = fract(uTime * (.11 + own.y * .07) + own.x * 9.);
  float flash = smoothstep(.0, .05, beat) * smoothstep(.26, .10, beat);
  p.y += flash * .18 * (1. - uDay);
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  vGlow = mix(flash * step(.30, own.w), own.w * .34 * step(.55, own.y), uDay);
  vGlow *= exp(-far * .03) * smoothstep(.7, 1.8, far) * (1. - uOpen) * (1. - uGone);
  gl_PointSize = min(uPx * mix(.25, .011 + own.z * .011, uDay) / far * (1. + own.z * .5), uPx * .07);
  gl_Position = projectionMatrix * v;
}
`;
export const FLY_FRAG = /* glsl */ `
precision highp float;
uniform float uDay;
varying float vGlow;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  if (r > 1. || vGlow < .004) discard;
  float core = smoothstep(.16, .03, r), halo = pow(1. - r, 3.);
  vec3 night = vec3(.98, 1., .52) * core + vec3(.66, .82, .14) * halo * .55;
  vec3 day = vec3(1., .97, .82) * halo;
  gl_FragColor = vec4(mix(night, day, uDay) * vGlow, 0.);
}
`;

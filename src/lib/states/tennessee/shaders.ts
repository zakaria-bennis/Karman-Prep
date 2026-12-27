/*
 * How the bald is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * uDay goes from 0 (night, dark mode) to 1 (early morning, light mode). The sun is low on the right, so every
 * flower and blade is lit from behind. `air` is the sky's color looking a given way, and `done` puts a length of
 * the mountains' haze in front of a thing. uOpen clears the far air at the page's end, so Karman's valley stands
 * where the ridges were, and uGone takes away what is left. uPulse is the fireflies' light on the grass.
 */
import { STARS } from "../stars";

export const SMOKY = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone, uPulse;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(.62, .30, -.55));
const vec3 MOON = normalize(vec3(.40, .235, -1.));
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
  float sun = max(dot(normalize(vec3(d.x, up * .5, d.z)), normalize(vec3(SUN.x, .04, SUN.z))), 0.);
  vec3 day = mix(vec3(.955, .915, .86), vec3(.36, .585, .86), smoothstep(-.02, .52, up));
  day = mix(day, vec3(1., .88, .66), .62 * pow(sun, 4.) * (1. - smoothstep(.0, .55, up)));
  vec3 night = mix(vec3(.115, .150, .285), vec3(.020, .028, .090), smoothstep(.0, .62, up));
  night += vec3(.13, .15, .23) * pow(max(dot(d, MOON), 0.), 8.);
  return mix(night, day, uDay);
}
vec4 done(vec3 c, vec3 p) {
  float far = length(p - uCam);
  // the haze is thicker below the bald than on it
  float low = smoothstep(-1., -7., p.y - uCam.y);
  float m = 1. - exp(-max(far - 2.5, 0.) * mix(.021, .023, uDay) * (1. + low * 1.6));
  vec3 d = normalize(p - uCam);
  c = mix(c, air(vec3(d.x, .03, d.z)), m);
  float a = (1. - uOpen * smoothstep(.30, .62, m)) * (1. - uGone);
  return vec4(c * a, a);
}
/** \`thin\` is how much light comes through from behind, as it does through a petal or a blade of grass. */
vec3 lit(vec3 skin, vec3 n, vec3 p, float open, float thin) {
  vec3 look = normalize(uCam - p);
  float sun = max(dot(n, SUN), 0.) * open, moon = max(dot(n, MOON), 0.) * open;
  float back = max(dot(-n, SUN), 0.) * thin * open, moonBack = max(dot(-n, MOON), 0.) * thin * open;
  float sky = n.y * .5 + .5;
  vec3 day = mix(vec3(.40, .40, .46), vec3(.66, .76, .92), sky) * (.72 + .28 * open) + vec3(1.18, .93, .62) * (sun + back * .9);
  vec3 night = mix(vec3(.085, .10, .17), vec3(.17, .21, .36), sky) + vec3(.36, .44, .64) * (moon + moonBack * .8)
    + vec3(.62, .80, .22) * uPulse * .22 * smoothstep(9., 1., length(p - uCam));
  float edge = pow(1. - abs(dot(n, look)), 3.);
  return skin * (mix(night, day, uDay) + edge * mix(vec3(.09, .11, .18), vec3(.30, .23, .15), uDay) * open);
}
`;

/** The trail's line, the same as land.ts draws it. */
const TRAIL = /* glsl */ `
float trail(float z) { return sin(z * .13 + .4) * .9 + sin(z * .31) * .2; }
uniform sampler2D uShade;
uniform vec4 uShadeAt;
float shade(vec2 xz) {
  vec2 q = (xz - uShadeAt.xy) / uShadeAt.zw;
  return texture2D(uShade, q).r * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
}
`;

/** The turf: oat grass, green below and straw-gold where it has gone to seed, and the worn trail through it. */
export const LAND_VERT = /* glsl */ `
varying vec3 vP, vN;
void main() {
  vP = position;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${SMOKY}${TRAIL}
varying vec3 vP, vN;
void main() {
  vec3 n = normalize(vN);
  float far = length(vP - uCam), near = smoothstep(11., 2., far);
  // blades close by, combed by the wind; a soft pile farther off
  float blade = noise(vec2(vP.x * 52. + vP.z * 9., vP.z * 12.)) * .55 + noise(vec2(vP.x * 120. - vP.z * 14., vP.z * 34.)) * .45;
  float patch_ = cloud(vP.xz * .32 + 4.);
  float clump = noise(vP.xz * 3.1) * .6 + noise(vP.xz * 7.3 + 3.) * .4;
  vec3 green = mix(vec3(.10, .20, .07), vec3(.38, .50, .17), patch_ * .6 + .05 + (blade - .5) * .5 * near + (clump - .5) * .55);
  float seed = smoothstep(.40, .72, noise(vP.xz * .85 + 31.) * .65 + noise(vP.xz * 2.1 + 5.) * .35 + (blade - .5) * .3 * near);
  vec3 skin = mix(green, mix(vec3(.52, .46, .22), vec3(.78, .71, .42), blade), seed * .42);
  // small white flowers low in the grass, a few to a step
  vec2 g = vP.xz * 5.2, cell = floor(g), f = fract(g) - .5;
  float h = hash(cell);
  vec2 off = (vec2(hash(cell + 4.1), hash(cell + 9.2)) - .5) * .7;
  float dot_ = smoothstep(.11, .05, length(f - off)) * step(.80, h) * smoothstep(.35, .6, patch_);
  skin = mix(skin, vec3(.93, .93, .88), dot_ * smoothstep(16., 5., far) * .85);
  // the trail: packed earth with small stones, ragged where the grass comes back
  float d = abs(vP.x - trail(vP.z)) + (noise(vP.xz * 2.6) - .5) * .30 + (blade - .5) * .12 * near;
  float bare = smoothstep(.46, .20, d);
  float grit = noise(vP.xz * 4.3) * .45 + noise(vP.xz * 11.) * .25 + noise(vP.xz * 37.) * .3;
  vec3 earth = mix(vec3(.27, .185, .125), vec3(.56, .44, .31), grit);
  earth = mix(earth, vec3(.56, .52, .47), smoothstep(.74, .80, noise(vP.xz * 13.) * .7 + noise(vP.xz * 31.) * .3) * .6);
  skin = mix(skin, earth, bare * .9);
  float open = 1. - shade(vP.xz) * .78;
  // each blade throws its own small shadow where the light is low
  open *= mix(1., .72 + .28 * smoothstep(.3, .7, blade), near * (1. - bare));
  gl_FragColor = done(lit(skin, n, vP, open, .25 * (1. - bare)), vP);
}
`;

/** Azaleas and grass. tint.x says what a piece is made of (shapes.ts), tint.y how light it is; own.y is the one
 *  shrub's own number, which sets the color of its flowers. */
export const PLANT_VERT = /* glsl */ `
${SMOKY}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vOwn;
varying vec3 vTint;
varying vec2 vSpot;
void main() {
  float kind = tint.x;
  float c = cos(own.x), s = sin(own.x);
  vec3 p = position * at.w;
  vOwn = position;
  vSpot = vec2(floor(tint.z + .003) / 200., fract(tint.z + .003) / .99);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  vec3 n = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  // the wind comes over the bald in slow waves; grass bends with it, the shrubs only stir
  vec2 w = at.xz * .16 + uTime * vec2(.34, .21);
  float gust = sin(w.x + sin(w.y) * 1.3) * .6 + sin(w.x * 2.3 + w.y * 1.7 + own.y * 6.) * .4;
  if (kind > 4.5) {
    float high = position.y;
    p.xz += vec2(.085, .04) * gust * high * high * at.w + vec2(.02, -.012) * sin(uTime * 2.6 + own.y * 40. + high * 3.) * high * at.w;
  } else {
    float out_ = length(position.xz) + position.y * .5;
    p += vec3(.016, .006, .010) * gust * out_ * at.w;
    if (kind > .5) p.y += sin(uTime * 2.1 + position.x * 31. + position.z * 17. + own.y * 9.) * .0035 * at.w;
  }
  p += at.xyz;
  vN = n;
  vTint = vec3(tint.xy, own.y);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const PLANT_FRAG = /* glsl */ `
${SMOKY}${TRAIL}
varying vec3 vP, vN, vOwn;
varying vec3 vTint;
varying vec2 vSpot;
/** A shrub's own color: most are orange, some gold, some nearly red. */
vec3 flame(float seed, float light) {
  float h = fract(seed * 7.31);
  vec3 deep = mix(vec3(.96, .34, .05), vec3(.99, .60, .08), smoothstep(.30, .62, h));
  deep = mix(deep, vec3(.86, .13, .07), smoothstep(.22, .04, h));
  deep = mix(deep, vec3(1., .74, .16), smoothstep(.86, .98, h));
  vec3 pale = mix(deep, vec3(1., .80, .40), .5);
  return mix(deep * vec3(.92, .80, .78), pale, smoothstep(.1, 1., light));
}
void main() {
  float kind = vTint.x, light = vTint.y, seed = vTint.z;
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  if (kind > .5 && dot(n, look) < 0.) n = -n;
  float far = length(vP - uCam), thin = 0., open = 1.;
  vec3 skin;
  if (kind < .5) {
    // smooth grey-brown bark, lighter in flecks
    float turn = vSpot.x * 6.2832;
    float fleck = noise(vec2(cos(turn) * 3. + vSpot.y * 40., sin(turn) * 3. + seed * 9.));
    skin = mix(vec3(.33, .27, .23), vec3(.58, .50, .43), fleck);
  } else if (kind < 1.5) {
    float k = vSpot.x, half_ = abs(vSpot.y - .5) * 2.;
    float edge = pow(sin(3.1416 * pow(clamp(k * .96 + .04, 0., 1.), .78)), .62);
    if (half_ > max(edge, smoothstep(14., 34., far) * .85)) discard;
    skin = mix(vec3(.13, .30, .09), vec3(.42, .60, .17), light * .7 + .15);
    float vein = smoothstep(.10, .03, half_) + .4 * smoothstep(.18, .05, abs(fract(k * 7. - half_ * 1.3) - .5)) * smoothstep(.95, .3, half_);
    skin = mix(skin, skin * 1.45 + .04, vein * .5 * smoothstep(6., 2., far));
    n = normalize(n + vec3(0., .3, 0.));
    thin = .6;
  } else if (kind < 2.5) {
    // vSpot.x runs from the tube out to the lobe's tip, vSpot.y across the lobe
    float out_ = vSpot.x, mid = 1. - abs(vSpot.y - .5) * 2.;
    skin = flame(seed, .08 + .80 * smoothstep(.25, 1., out_) + (light - .5) * .25);
    // the tube is darker and redder than the mouth
    skin = mix(skin, skin * vec3(.78, .46, .40), smoothstep(.45, .1, out_));
    // a crease down each lobe, and the uppermost one marked with deeper orange freckles
    skin *= 1. - .16 * smoothstep(.25, 1., mid) * smoothstep(.3, .6, out_) * smoothstep(1., .7, out_);
    float freckle = smoothstep(.55, .75, noise(vOwn.xz * 900. + vOwn.y * 700.)) * smoothstep(.2, .7, mid) * smoothstep(.45, .6, out_) * smoothstep(1., .8, out_);
    skin = mix(skin, vec3(.90, .26, .02), step(.97, light) * (.35 + .45 * freckle) * smoothstep(8., 3., far));
    thin = .75;
  } else if (kind < 3.5) {
    skin = mix(flame(seed, .3) * vec3(1., .78, .7), vec3(.36, .16, .08), step(.9, light));
    thin = .4;
  } else if (kind < 4.5) {
    vec2 q = vSpot * 2. - 1.;
    float r = length(q), a = atan(q.y, q.x) + light * 6.28, lobe = abs(cos(a * 2.5));
    if (r > mix(.34 + .64 * pow(lobe, .7), .86, smoothstep(12., 30., far))) discard;
    skin = flame(seed, .25 + .6 * smoothstep(.15, .9, r) + (light - .5) * .3);
    skin = mix(skin, skin * vec3(.72, .42, .36), smoothstep(.26, .06, r));
    // the creases between its lobes
    skin *= 1. - .25 * smoothstep(.45, .05, lobe) * smoothstep(.2, .6, r);
    n = normalize(n + vec3(q.x, 0., q.y) * .45 + vec3(0., .35, 0.));
    thin = .75;
  } else if (kind < 5.5) {
    float high = vSpot.y;
    vec3 base = mix(vec3(.10, .21, .07), vec3(.36, .52, .16), high);
    skin = mix(base, vec3(.70, .66, .34), smoothstep(.55, 1., high) * (.25 + .5 * fract(seed * 13.)));
    skin *= .86 + .28 * step(.5, vSpot.x);
    n = normalize(n + vec3(0., .6, 0.));
    open = 1. - shade(vP.xz) * .7 * (1. - high * .6);
    thin = .8;
  } else {
    skin = mix(vec3(.66, .56, .28), vec3(.90, .82, .50), light);
    open = 1. - shade(vP.xz) * .3;
    thin = .9;
  }
  vec3 c = lit(skin, n, vP, open, thin);
  // flowers keep their color in the half-dark, and glow a little where the low sun comes through them
  if ((kind > 1.5 && kind < 2.5) || (kind > 3.5 && kind < 4.5)) {
    float through = pow(max(dot(-look, SUN), 0.), 3.);
    c = mix(c * vec3(1.18, 1.05, 1.) + skin * .015, c * (.92 + .5 * through) + skin * .10, uDay);
  }
  gl_FragColor = done(c, vP);
}
`;

/** All round: the morning sky or the stars, and the Smokies ridge behind ridge, each one bluer and paler than the
 *  one before it, with mist lying in every valley between them. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${SMOKY}
varying vec3 vP;
${STARS}
const int RIDGES = 8;
const float LAST = 7.;
/** How high ridge \`k\` stands looking the way \`a\`: 0 is the farthest, a pale line at the sky's edge. */
float crest(float a, float k) {
  float t = k / LAST;
  float f = mix(5.8, 1.5, t);
  float n = noise(vec2(a * f + k * 17.3, k * 3.1)) * .52 + noise(vec2(a * f * 2.4 + k * 7.7, k * 5.3)) * .28 + noise(vec2(a * f * 6.1 + k * 2.9, k)) * .14 + noise(vec2(a * f * 15. + k * 4.1, k * 2.)) * .06;
  return mix(.112, -.215, pow(t, 1.15)) + (n - .5) * 2. * mix(.030, .070, t);
}
void main() {
  vec3 d = normalize(vP - uCam);
  float a = atan(d.x, -d.z), e = d.y;
  vec3 c = air(d);
  // thin high cloud, lit from below by the low sun
  float streak = smoothstep(.46, .70, cloud(vec2(a * 1.5 + uTime * .0025, e * 8.5) + 21.)) * smoothstep(.05, .22, e) * (1. - smoothstep(.45, .8, e));
  float sunward = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(SUN.x, 0., SUN.z))), 0.), 2.);
  c = mix(c, mix(vec3(.17, .19, .33), mix(vec3(.99, .955, .93), vec3(1., .86, .70), sunward * .8), uDay), streak * mix(.30, .70, uDay));
  c += stars(d) * (1. - uDay) * smoothstep(.03, .26, e) * (1. - streak * .7);
  float off = length(d - MOON);
  float face = smoothstep(.046, .0435, off);
  vec3 moon = vec3(.97, .95, .885) * (.90 + .12 * smoothstep(.35, .65, cloud((d.xy - MOON.xy) * 34. + 5.)));
  c = mix(c, moon, face * (1. - uDay));
  c += vec3(.36, .38, .50) * exp(-off * 9.) * (1. - uDay) * (1. - face);

  // above the highest ridge there is only sky
  if (e > .23) {
    float clear = (1. - uOpen) * (1. - uGone);
    gl_FragColor = vec4(c * clear, clear);
    return;
  }
  float tops[RIDGES];
  for (int i = 0; i < RIDGES; i++) tops[i] = crest(a, float(i));
  vec3 haze = air(vec3(d.x, .02, d.z));
  vec3 mistDay = mix(vec3(.93, .95, .98), vec3(1., .93, .82), sunward * .6);
  vec3 mist = mix(vec3(.20, .25, .40) + vec3(.10, .11, .13) * pow(max(dot(normalize(vec3(d.x, .3, d.z)), MOON), 0.), 3.), mistDay, uDay);
  // the nearest ridge that stands in the way is the one seen; its edge lets the one behind it through
  vec3 land = vec3(0.);
  float covered = 0.;
  for (int j = 0; j < RIDGES; j++) {
    int i = RIDGES - 1 - j;
    float k = float(i), t = k / LAST;
    float under = tops[i] - e;
    // the trees along a near ridge's top give it a fine broken edge
    float teeth = (noise(vec2(a * mix(260., 90., t), k * 9.)) - .5) * mix(.0012, .006, t);
    float in_ = smoothstep(-.0008, .0008, under + teeth);
    if (in_ <= 0.) continue;
    // spurs run down from the crest, one flank of each toward the sun
    float f = mix(5.8, 1.5, t);
    vec2 q = vec2(a * f * 6. + k * 9., under * mix(70., 24., t) + k * 4.);
    float slope = (noise(q) * .55 + noise(q * 2.3 + 5.) * .30 + noise(q * 5.1 + 9.) * .15 - .5) * 2.2;
    float canopy = noise(vec2(a * 420., e * 420.) + k * 13.) * .6 + noise(vec2(a * 900., e * 900.)) * .4;
    vec3 day = mix(vec3(.50, .645, .87), vec3(.075, .225, .29), pow(t, 1.1));
    day *= 1. + slope * mix(.09, .40, t) + (canopy - .5) * mix(0., .30, t * t);
    day = mix(day, day * vec3(.78, 1.10, .74), t * t * t * .6);
    // the sun reaches the tops first
    day += vec3(.36, .26, .10) * smoothstep(.045, .0, under) * (.30 + .70 * sunward) * mix(.30, 1., t) * (.65 + .35 * slope);
    day = mix(day, haze, mix(.36, .0, t) * uDay);
    vec3 night = mix(vec3(.105, .135, .255), vec3(.022, .034, .075), pow(t, .9));
    night *= 1. + slope * .2 * t;
    night += vec3(.07, .085, .13) * smoothstep(.05, .0, under) * t;
    vec3 ridge = mix(night, day, uDay);
    // mist fills the valley in front of this ridge, up to a little over the next one's top
    float next = i < RIDGES - 1 ? tops[i + 1] : -.52;
    float lid = next + mix(.008, .024, t) + (cloud(vec2(a * mix(7., 2.6, t) + uTime * .004 + k * 5., k * 2.)) - .5) * mix(.025, .075, t);
    float wisp = .62 + .38 * cloud(vec2(a * mix(22., 7., t) - uTime * .006 + k * 3., e * 40. + k));
    float fog = smoothstep(lid + .010, lid - mix(.018, .05, t), e) * wisp;
    ridge = mix(ridge, mist, fog * mix(.86, .72, t));
    land += ridge * in_ * (1. - covered);
    covered += in_ * (1. - covered);
    if (covered > .995) break;
  }
  c = c * (1. - covered) + land;
  float alpha = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * alpha, alpha);
}
`;

/**
 * By night, the fireflies. The Smokies' own kind light together: a run of quick flashes, then all of them dark for
 * about eight seconds, then again. By day the same specks are seeds and dust in the low sun.
 */
export const FLY_VERT = /* glsl */ `
${SMOKY}
uniform float uPx;
attribute vec4 own;
varying float vGlow;
void main() {
  // a box of air that goes with the visitor, low over the grass
  vec3 box = vec3(22., 2.6, 26.);
  vec3 p = position * box;
  p += vec3(sin(uTime * .23 + own.x * 40.), sin(uTime * .31 + own.y * 40.) * .35, cos(uTime * .19 + own.z * 40.)) * (.35 + own.w * .5);
  p.x += uTime * .22 * uDay;
  vec3 low = uCam + vec3(-11., -2.1, -27.);
  p = low + mod(p - low, box);
  // six flashes half a second apart, then the dark; each one is a hair early or late
  float beat = mod(uTime + 5.1 + (own.x - .5) * .16, 11.);
  float n = floor(beat / .52), in_ = fract(beat / .52);
  float flash = step(n, 4.5 + floor(own.z * 3.)) * smoothstep(0., .12, in_) * exp(-max(in_ - .12, 0.) * 7.);
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  vGlow = mix(flash * step(.12, own.w), own.w * .38 * step(.5, own.y), uDay);
  vGlow *= exp(-far * .028) * smoothstep(.7, 1.8, far) * (1. - uOpen) * (1. - uGone);
  gl_PointSize = min(uPx * mix(.27, .012 + own.z * .012, uDay) / far * (1. + own.z * .5), uPx * .075);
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
  vec3 night = vec3(1., .98, .58) * core + vec3(.80, .78, .16) * halo * .55;
  vec3 day = vec3(1., .95, .76) * halo;
  gl_FragColor = vec4(mix(night, day, uDay) * vGlow, 0.);
}
`;

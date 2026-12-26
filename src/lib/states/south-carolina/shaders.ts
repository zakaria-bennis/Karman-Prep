/*
 * How South Carolina's flooded forest is painted, in the graphics card's own language (scene.ts puts it on the
 * shapes).
 *
 * Everything stands in the same mist: `air` is its color looking a given way, and `done` puts a length of it in
 * front of a thing. The water is as dark as tea and as still as a mirror, so every shape is drawn twice, the
 * second time upside down with uFlip at -1, and `pool` gives that one the water's color.
 *
 * uDay goes from 0 (night, dark mode) to 1 (a misty morning, light mode). uOpen clears the far mist at the page's
 * end, so Karman's valley stands past the last trees, and uGone takes away what is left.
 */
export const FOREST = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone, uPulse;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(-.40, .50, -.77));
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
  float up = abs(d.y);
  float sun = max(dot(vec3(d.x, up, d.z), SUN), 0.);
  vec3 day = mix(vec3(.835, .885, .795), vec3(.63, .755, .585), smoothstep(.02, .55, up));
  day = mix(day, vec3(.985, .965, .855), pow(sun, 5.) * .75);
  vec3 night = mix(vec3(.080, .185, .215), vec3(.022, .062, .098), smoothstep(.0, .5, up));
  night += vec3(.20, .34, .38) * pow(sun, 7.) * .55;
  return mix(night, day, uDay);
}
float mist(vec3 p) {
  float low = exp(-abs(p.y) * .9);
  return 1. - exp(-length(p - uCam) * mix(.052, .064, uDay) * (1. + low * .5));
}
vec4 done(vec3 c, vec3 p) {
  float m = mist(p);
  c = mix(c, air(normalize(p - uCam)), m);
  float a = (1. - uOpen * smoothstep(.12, .62, m)) * (1. - uGone);
  return vec4(c * a, a);
}
vec3 pool(vec3 c, vec3 d) {
  float graze = pow(1. - min(1., abs(d.y)), 2.6);
  vec3 tea = mix(vec3(.010, .026, .034), vec3(.36, .39, .29), uDay);
  return mix(tea, c * mix(vec3(.72, .82, .86), vec3(.90, .92, .84), uDay), mix(.34, .93, graze));
}
vec3 lit(vec3 skin, vec3 n, vec3 p, float open) {
  vec3 look = normalize(uCam - p);
  float sun = max(dot(n, SUN), 0.);
  float edge = pow(1. - abs(dot(n, look)), 2.5) * max(dot(n, vec3(SUN.x, .2, SUN.z)) + .35, 0.);
  float leaf = smoothstep(.40, .62, cloud(p.xz * .8 + p.y * vec2(.35, .5) + uTime * .02));
  vec3 day = mix(vec3(.44, .50, .34), vec3(.92, .98, .78), n.y * .5 + .5) * .95
    + vec3(1.25, 1.12, .84) * (sun * leaf * open + edge * .8);
  vec3 night = mix(vec3(.05, .10, .13), vec3(.13, .23, .28), n.y * .5 + .5)
    + vec3(.34, .52, .60) * (sun * leaf * .35 * open + edge * .55)
    + vec3(.50, .66, .20) * uPulse * .34 * exp(-abs(abs(p.y) - 1.) * .5);
  return skin * mix(night, day, uDay);
}
`;

/** Turns a point over into the water, where it wavers a little. */
const MIRROR = /* glsl */ `
uniform float uFlip;
vec3 mirror(vec3 p) {
  if (uFlip > 0.) return p;
  float deep = min(1., p.y * 1.6);
  p.x += (sin(p.y * 6.5 + uTime * .9 + p.z) * .030 + sin(p.y * 15. - uTime * 1.4) * .012) * deep;
  p.y = -p.y;
  return p;
}
`;
const REFLECT = /* glsl */ `
uniform float uFlip;
vec4 seen(vec3 c, vec3 p) {
  if (uFlip < 0.) {
    float m = mist(p);
    vec3 d = normalize(p - uCam);
    float a = (1. - uOpen * smoothstep(.12, .62, m)) * (1. - uGone);
    return vec4(pool(mix(c, air(d), m), d) * a, a);
  }
  return done(c, p);
}
`;

/** A cypress or tupelo: fluted, and wide at the foot, where it stands in the water. Knees are the same wood. */
export const TRUNK_VERT = /* glsl */ `
${FOREST}${MIRROR}
attribute vec4 at;
attribute vec2 own;
varying vec3 vP, vN;
varying vec3 vBark;
vec3 wood(float th, float h) {
  float R = at.z, y = h * at.w, s = own.x;
  float ribs = sin(th * 5. + s * 7.) * .55 + sin(th * 8. + s * 3.) * .45;
  float foot = exp(-y / (R * 2.0));
  float r = R * (mix(1., .4, h) + 1.05 * foot) * (1. + ribs * .17 * (foot + .10));
  float knee = R * pow(max(1. - h, 0.), .5) * (1. + ribs * .06) * (.78 + .45 * exp(-y * 6.));
  r = mix(r, knee, own.y);
  vec2 bend = vec2(sin(s * 9.) * .028 * y + sin(y * .32 + s * 5.) * .16, sin(y * .27 + s * 8.) * .14) * (1. - own.y);
  return vec3(at.x + cos(th) * r + bend.x, y, at.y + sin(th) * r + bend.y);
}
void main() {
  float th = position.x * 6.28318, h = position.y;
  vec3 p = wood(th, h), q = wood(th + .03, h), r = wood(th, h + .004);
  vN = normalize(cross(r - p, q - p));
  vBark = vec3(position.x, p.y, own.x);
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const TRUNK_FRAG = /* glsl */ `
${FOREST}${REFLECT}
varying vec3 vP, vN;
varying vec3 vBark;
void main() {
  float s = vBark.z, y = vBark.y;
  // round the trunk without a seam
  vec2 ring = vec2(cos(vBark.x * 6.28318), sin(vBark.x * 6.28318));
  float strand = noise(vec2(ring.x * 7. + s * 9., y * .8) + ring.y * 9.) * .6 + noise(vec2(ring.x * 17., y * 1.7 + s) + ring.y * 21.) * .4;
  float crack = smoothstep(.52, .30, strand);
  vec3 skin = mix(vec3(.31, .265, .205), vec3(.66, .60, .49), strand);
  skin *= 1. - crack * .45;
  float patch_ = cloud(vec2(ring.x * 2.2 + s, y * .7) + ring.y * 1.7);
  skin = mix(skin, vec3(.34, .43, .20), smoothstep(.44, .60, patch_) * smoothstep(3.4, .4, y) * .75);
  // the flood leaves its line on every tree
  float line = .62 + noise(ring * 3. + s) * .08;
  skin *= mix(.50, 1., smoothstep(line - .22, line + .04, y));
  vec3 n = normalize(vN);
  gl_FragColor = seen(lit(skin, n, vec3(vP.x, y, vP.z), 1. - crack * .5), vP);
}
`;

/** Boughs of cypress needles, the palmettos' fans, and the mounds they stand on. `tint` is how green, how light. */
export const LEAF_VERT = /* glsl */ `
${FOREST}${MIRROR}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vTint;
varying float vY;
void main() {
  float c = cos(own.x), s = sin(own.x);
  vec3 p = position * at.w;
  float sway = sin(uTime * .55 + own.y * 6. + p.x * .7) * own.z * length(p.xz) * .035;
  p.y += sway;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = vec3(tint.xy, own.y);
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const LEAF_FRAG = /* glsl */ `
${FOREST}${REFLECT}
varying vec3 vP, vN, vTint;
varying float vY;
void main() {
  vec3 n = normalize(vN);
  vec3 look = normalize(uCam - vP);
  if (dot(n, look) < 0.) n = -n;
  vec3 green = mix(vec3(.27, .40, .19), vec3(.54, .68, .34), vTint.y * .75 + vTint.z * .25);
  vec3 skin = mix(vec3(.33, .28, .21), green, vTint.x);
  // moss and roots, where it is neither leaf nor wood
  float moss = step(.71, vTint.x) * step(vTint.x, .73);
  skin *= 1. - moss * (.62 - .62 * cloud(vec2(vP.x, vP.z) * 5. + vY * 9.) * 1.5);
  vec3 c = lit(skin, n, vec3(vP.x, vY, vP.z), 1.);
  // sun through the leaf
  c += green * vTint.x * mix(vec3(.02, .05, .05), vec3(.30, .31, .15), uDay) * pow(max(dot(-look, SUN), 0.), 2.);
  gl_FragColor = seen(c, vP);
}
`;

/** The egret. uTuck draws its neck in, the way it sleeps. */
export const BIRD_VERT = /* glsl */ `
${FOREST}${MIRROR}
uniform vec4 uAt;
uniform float uTuck, uTurn;
attribute vec3 tucked, tuckedN;
attribute vec2 part;
varying vec3 vP, vN;
varying vec2 vPart;
varying float vY;
void main() {
  float quiet = smoothstep(0., 1., uTuck);
  vec3 p = mix(position, tucked, quiet), n = normalize(mix(normal, tuckedN, quiet));
  // the head looks about, and the neck follows it less and less
  float a = uTurn * part.y, ca = cos(a), sa = sin(a);
  p.xz -= vec2(.17, 0.);
  p.xz = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca);
  p.xz += vec2(.17, 0.);
  n.xz = vec2(n.x * ca - n.z * sa, n.x * sa + n.z * ca);
  float c = cos(uAt.w), s = sin(uAt.w);
  p *= 1.3;
  p = vec3(p.x * c - p.z * s + uAt.x, p.y + uAt.y, p.x * s + p.z * c + uAt.z);
  vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  vPart = part;
  vY = p.y;
  p = mirror(p);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const BIRD_FRAG = /* glsl */ `
${FOREST}${REFLECT}
varying vec3 vP, vN;
varying vec2 vPart;
varying float vY;
void main() {
  vec3 n = normalize(vN);
  vec3 feather = vec3(.97, .97, .93) * (.93 + .07 * noise(vec2(vP.x * 60. + vP.z * 40., vY * 22.)));
  vec3 bill = vec3(.93, .62, .16), leg = vec3(.10, .10, .09);
  vec3 skin = vPart.x < .5 ? feather : vPart.x < 1.5 ? bill : leg;
  vec3 c = lit(skin, n, vec3(vP.x, vY, vP.z), 1.);
  c = mix(c * 1.5 + skin * vec3(.035, .06, .075), min(c * .92, vec3(1.)), uDay);
  gl_FragColor = seen(c, vP);
}
`;

/** All round: the mist with leaves in it above, and below, the water with that sky in it. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${FOREST}
varying vec3 vP;
vec3 canopy(vec3 d) {
  vec3 c = air(d);
  float up = abs(d.y);
  vec2 q = vec2(atan(d.x, -d.z) * 5., up * 7.);
  float far = smoothstep(.46, .62, cloud(q * 1.7 + 3.)) * smoothstep(.10, .34, up);
  float near = smoothstep(.47, .58, cloud(q * .9 + 11.)) * smoothstep(.26, .60, up);
  vec3 leaf = mix(vec3(.020, .055, .070), vec3(.52, .68, .36), uDay);
  c = mix(c, leaf, far * .32);
  c = mix(c, leaf * mix(vec3(.75), vec3(.84, .88, .72), uDay), near * .5);
  // far trunks, only shadows in the mist
  float bole = smoothstep(.63, .74, noise(vec2(q.x * 3.4, 4.))) + smoothstep(.70, .78, noise(vec2(q.x * 7.6, 9.))) * .6;
  return mix(c, leaf, min(1., bole) * .17 * smoothstep(.5, .0, up));
}
void main() {
  vec3 d = normalize(vP - uCam);
  if (d.y >= 0.) {
    float a = (1. - uOpen) * (1. - uGone);
    gl_FragColor = vec4(canopy(d) * a, a);
    return;
  }
  vec3 p = uCam + d * (uCam.y / max(-d.y, .004));
  float far = length(p - uCam);
  // long, slow ripples, flatter with distance
  float r = noise(vec2(p.x * .9 + uTime * .10, p.z * 3.2 - uTime * .16)) + noise(vec2(p.x * 2.3 - uTime * .13, p.z * 7. + uTime * .2)) * .5 - .75;
  float calm = exp(-far * .07);
  vec3 up = normalize(vec3(d.x + r * .05 * calm, -d.y + r * .10 * calm, d.z));
  vec3 c = pool(canopy(up), d);
  float glint = smoothstep(.34, .62, r) * calm;
  c += mix(vec3(.05, .09, .10), vec3(.20, .20, .12), uDay) * glint * .7;
  // green dust of duckweed, gathered where the water does not move
  float weed = smoothstep(.56, .66, cloud(p.xz * vec2(.55, .4) + 20.)) * smoothstep(.45, .75, noise(p.xz * 34.)) * smoothstep(17., 5., far);
  c = mix(c, mix(vec3(.05, .11, .08), vec3(.56, .68, .28), uDay), weed * .55);
  float m = mist(p);
  c = mix(c, air(vec3(d.x, 0., d.z)), m * .75);
  float a = (1. - uOpen * smoothstep(.12, .62, m)) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

export const FULL_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy; gl_Position = vec4(position.xy, 0., 1.); }
`;
/** Shafts of sun, or of the moon, let down through the leaves. */
export const BEAM_FRAG = /* glsl */ `
${FOREST}
uniform vec2 uSunAt;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec2 q = (vUv - uSunAt) * vec2(uAspect, 1.);
  float a = atan(q.x, -q.y), far = length(q);
  float ray = smoothstep(.42, .85, noise(vec2(a * 9. + 2., uTime * .05))) * .7 + smoothstep(.45, .9, noise(vec2(a * 23., 5. - uTime * .07))) * .4;
  ray *= smoothstep(.15, .7, far) * exp(-far * .62);
  vec3 c = mix(vec3(.13, .23, .25) * .55, vec3(.80, .74, .55) * .30, uDay) * ray;
  gl_FragColor = vec4(c * (1. - uOpen) * (1. - uGone), 0.);
}
`;

/** By night fireflies, all lit at once; by day the same few hundred specks are dust in the sun. */
export const FLY_VERT = /* glsl */ `
${FOREST}
uniform float uPx, uFlip;
attribute vec4 own;
varying float vGlow;
void main() {
  vec3 p = position;
  p += vec3(sin(uTime * .31 + own.x * 40.), sin(uTime * .43 + own.y * 40.) * .6, cos(uTime * .27 + own.z * 40.)) * (.18 + own.w * .25);
  p.y = max(p.y, .12) * uFlip;
  // a wave of light, a moment later the farther away it is
  float beat = fract((uTime - length(p - uCam) * .012 - own.x * .10) / 2.7);
  float flash = smoothstep(0., .09, beat) * exp(-max(beat - .09, 0.) * 5.5) * step(.16, fract(own.y * 7. + floor((uTime - own.x) / 2.7) * .37));
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1);
  vGlow = mix(flash * (uFlip > 0. ? 1. : .45), own.w * .30 * step(0., uFlip), uDay);
  vGlow *= exp(-far * .040) * smoothstep(.6, 1.6, far) * (1. - uOpen);
  gl_PointSize = min(uPx * mix(.21, .020 + own.z * .02, uDay) / far * (1. + own.z * .5), uPx * .075);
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
  float core = smoothstep(.15, .03, r), halo = pow(1. - r, 3.);
  vec3 night = vec3(.97, 1., .62) * core + vec3(.62, .80, .20) * halo * .55;
  vec3 day = vec3(1., .96, .74) * halo;
  gl_FragColor = vec4(mix(night, day, uDay) * vGlow, 0.);
}
`;

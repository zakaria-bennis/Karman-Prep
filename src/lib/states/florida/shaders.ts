/*
 * How Florida's spring is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * Everything stands in the same water: `sea` is the color of the water looking a given way, and `through` puts a
 * length of that water in front of a thing, red going first, as it does. The bright net on the sand and on the
 * animals (`net`) is the sun, or the moon, bent by the ripples overhead.
 *
 * uDay goes from 0 (moonlight, dark mode) to 1 (a clear morning, light mode). The page's words sit on this, so
 * its brightness is part of the design: by day the water stays pale enough for dark letters, by night dark
 * enough for light ones.
 */
export const WATER = /* glsl */ `
precision highp float;
uniform float uTime, uDay;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(-.30, .86, .36));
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
float lace(vec2 p) {
  vec2 w = vec2(noise(p * .7 + uTime * .11), noise(p * .7 + 19. - uTime * .09)) * 1.5;
  float a = abs(noise(p + w + uTime * .16) * 2. - 1.);
  float b = abs(noise(p * 1.35 - w - uTime * .13 + 31.) * 2. - 1.);
  return pow(1. - min(1., min(a, b) * 1.55), 5.);
}
float net(vec3 p) {
  vec2 q = p.xz - SUN.xz / SUN.y * p.y;
  float deep = clamp(-p.y / 6., 0., 1.);
  return (lace(q * 1.9) + lace(q * 3.3 + 5.) * .45) * mix(1.15, .62, deep);
}
vec3 sea(vec3 d) {
  float up = d.y;
  vec3 day = mix(vec3(.34, .77, .79), vec3(.55, .90, .90), smoothstep(-.35, .55, up));
  day = mix(day, vec3(.93, 1., .93), pow(max(dot(d, SUN), 0.), 4.) * .85);
  day = mix(day, vec3(.52, .82, .76), smoothstep(-.1, -.7, up) * .6);
  vec3 night = mix(vec3(.030, .095, .185), vec3(.055, .215, .330), smoothstep(-.35, .6, up));
  night += vec3(.30, .52, .58) * pow(max(dot(d, SUN), 0.), 5.) * .70;
  float top = smoothstep(-6., 0., uCam.y);
  return mix(night, day, uDay) * mix(.93, 1.07, top);
}
vec3 through(vec3 c, vec3 p) {
  vec3 d = p - uCam;
  float far = length(d);
  vec3 keep = exp(-far * mix(vec3(.128, .080, .070), vec3(.108, .050, .046), uDay));
  return mix(sea(d / far), c, keep);
}
vec3 lit(vec3 skin, vec3 n, vec3 p, float shade) {
  float sun = max(dot(n, SUN), 0.);
  float sky = n.y * .5 + .5;
  vec3 dayLight = mix(vec3(.17, .36, .37), vec3(.62, .92, .92), sky) * .82 + vec3(1.10, 1.02, .82) * sun * (.40 + net(p) * .95) * shade;
  vec3 nightLight = mix(vec3(.035, .085, .140), vec3(.125, .270, .360), sky) + vec3(.48, .70, .78) * sun * (.30 + net(p) * .95) * shade;
  return skin * mix(nightLight, dayLight, uDay);
}
vec4 done(vec3 c, float a) {
  c = min(c, .74) + (1. - exp(-max(c - .74, 0.) * 2.6)) * .24;
  return vec4(pow(clamp(c, 0., 1.), vec3(1. / 1.12)) * a, a);
}
`;

/** Everything that stands in the water: its place in the world, and its normal. */
export const PLAIN_VERT = /* glsl */ `
varying vec3 vP, vN, vO;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vO = position;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** The animal's spine: an arch, and a slow beat that grows toward the tail. x runs from nose to tail. */
export const SPINE = /* glsl */ `
uniform float uBeat, uArch, uTurn;
vec2 spine(float x) {
  float back = max(-x - .1, 0.), front = max(x - .35, 0.);
  float y = -uArch * (back * back * .20 + front * front * .30);
  y += sin(uBeat - back * 1.55) * back * back * .115;
  float z = uTurn * (front * front * .22 - back * back * .10);
  return vec2(y, z);
}
vec3 bend(vec3 p, inout vec3 n) {
  vec2 a = spine(p.x), b = spine(p.x + .01);
  vec3 along = normalize(vec3(.01, b - a));
  vec3 up = normalize(vec3(-along.y, along.x, 0.));
  vec3 side = cross(along, up);
  n = normalize(along * n.x + up * n.y + side * n.z);
  return vec3(p.x, a.x, a.y) + up * p.y + side * p.z + vec3(-along.y * 0., 0., 0.);
}
`;

export const SKIN_VERT =
  SPINE +
  /* glsl */ `
uniform mat4 uLimb;
uniform mat4 uWhole;
varying vec3 vP, vN, vO;
varying float vLimb;
uniform float uIsLimb;
void main() {
  vec4 q = uLimb * vec4(position, 1.);
  vec3 n = normalize(mat3(uLimb) * normal);
  vO = mix(q.xyz, position + vec3(9., 0., 0.), uIsLimb);
  vLimb = uIsLimb;
  vec3 p = bend(q.xyz, n);
  vec4 w = uWhole * vec4(p, 1.);
  vP = w.xyz;
  vN = normalize(mat3(uWhole) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const SKIN_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN, vO;
varying float vLimb;
uniform float uEye;
float hide(vec3 p) {
  // folds run round the body, finer toward the face; a pebbled grain lies over them
  float a = atan(p.z, p.y);
  float folds = cloud(vec2(p.x * 13., a * 1.6)) * .9 + cloud(vec2(p.x * 34., a * 3.1)) * .5;
  float grain = noise(p.xy * 85. + p.z * 41.) * .35 + noise(vec2(p.x * 150., a * 46.)) * .2;
  float muzzle = smoothstep(1.24, 1.42, p.x) * (1. - vLimb);
  float pits = noise(p.yz * 120.) * .9;
  return folds + grain + pits * muzzle;
}
void main() {
  vec3 n = normalize(vN);
  if (uEye > .5) {
    vec3 v = normalize(uCam - vP);
    vec3 c = vec3(.022, .020, .022) * mix(.4, 1., uDay) + pow(max(dot(reflect(-v, n), SUN), 0.), 18.) * mix(vec3(.35, .5, .55), vec3(1.), uDay) * .9;
    c += pow(1. - max(dot(n, v), 0.), 2.5) * sea(n) * .22;
    gl_FragColor = done(through(c, vP), 1.);
    return;
  }
  float e = .006;
  float h = hide(vO);
  vec3 g = vec3(hide(vO + vec3(e, 0., 0.)) - h, hide(vO + vec3(0., e, 0.)) - h, hide(vO + vec3(0., 0., e)) - h) / e;
  g -= n * dot(g, n);
  float close = exp(-length(vP - uCam) * .12);
  n = normalize(n - g * .013 * close);
  float mottle = cloud(vO.xy * 4.2 + vO.z * 2.7);
  vec3 skin = mix(vec3(.335, .325, .305), vec3(.500, .475, .430), smoothstep(.25, .72, mottle));
  skin *= .80 + .34 * smoothstep(.35, 1.25, h);
  // green algae settles along the back
  float back = smoothstep(.1, .85, vN.y) * smoothstep(.40, .66, cloud(vO.xz * 5.1 + 3.));
  skin = mix(skin, vec3(.31, .37, .235), back * .5 * (1. - vLimb));
  float lips = smoothstep(1.27, 1.45, vO.x) * (1. - vLimb);
  skin = mix(skin, vec3(.52, .475, .435), lips * .42);
  float nail = vLimb * smoothstep(9.635, 9.67, vO.x);
  skin = mix(skin, vec3(.60, .57, .50), nail * .5);
  // the crease of the mouth, the nostrils and the ring round the eye hold the dark
  float hollow = 0.;
  if (vLimb < .5) {
    float line = abs(vO.y + .316 - (1.37 - vO.x) * .3 + .014);
    hollow = smoothstep(.024, .0, line) * smoothstep(1.18, 1.28, vO.x) * .62;
    vec3 q = vec3(vO.x, vO.y, abs(vO.z));
    hollow = max(hollow, smoothstep(.030, .010, length((q - vec3(1.474, -.072, .056)) * vec3(1., .6, 1.5))) * .85);
    float r = length((q - vec3(1.20, -.055, .186)).xy);
    hollow = max(hollow, smoothstep(.050, .017, r) * .62 * step(.08, q.z));
  }
  skin *= 1. - hollow;
  float under = smoothstep(-.9, .35, vN.y);
  vec3 c = lit(skin * 1.12, n, vP, 1.) * mix(.52, 1.10, under);
  c += skin * net(vP * 1.35 + 2.) * smoothstep(.0, .8, vN.y) * mix(vec3(.16, .25, .28), vec3(.42, .39, .30), uDay);
  vec3 v = normalize(uCam - vP);
  c += pow(1. - max(dot(normalize(vN), v), 0.), 3.4) * sea(reflect(-v, normalize(vN))) * mix(.30, .24, uDay);
  gl_FragColor = done(through(c, vP), 1.);
}
`;

export const SAND_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN, vO;
uniform vec4 uUnder;
void main() {
  vec2 q = vP.xz;
  float ripple = sin(q.y * 9. + cloud(q * 1.3) * 7. + q.x * 1.8);
  float far = length(vP - uCam);
  vec3 n = normalize(vN + vec3(cloud(q * 7.) - .47, 0., cos(q.y * 9. + cloud(q * 1.3) * 7. + q.x * 1.8) * .16) * exp(-far * .16));
  vec3 sand = mix(vec3(.74, .72, .62), vec3(.93, .90, .80), cloud(q * 2.2)) * (.96 + ripple * .035);
  float weed = smoothstep(.50, .68, cloud(q * .42 + 4.));
  sand = mix(sand, vec3(.52, .58, .44), weed * .55);
  sand *= .97 + .05 * noise(q * 60.) * exp(-far * .2);
  // the animal's shadow, soft with depth
  vec2 s = (q - uUnder.xy) * mat2(cos(uUnder.z), sin(uUnder.z), -sin(uUnder.z), cos(uUnder.z));
  float dark = exp(-dot(s * vec2(.62, 1.75), s * vec2(.62, 1.75))) * uUnder.w;
  gl_FragColor = done(through(lit(sand, n, vP, 1. - dark * .92) * (1. - dark * .34), vP), 1.);
}
`;

export const ROCK_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN, vO;
vec3 face_;
float flat3(vec3 p) {
  return cloud(p.zy) * face_.x + cloud(p.xz) * face_.y + cloud(p.xy) * face_.z;
}
float stone(vec3 p) {
  float big = flat3(p * 1.5 + 3.), mid = flat3(p * 4.6), fine = flat3(p * 15.);
  // limestone dissolves: pits and small hollows all over it
  float pits = smoothstep(.36, .20, mid) * .32;
  return big * .55 + mid * .45 + fine * .28 - pits;
}
void main() {
  vec3 n = normalize(vN);
  face_ = pow(abs(n), vec3(4.));
  face_ /= face_.x + face_.y + face_.z;
  float e = .02, h = stone(vP);
  vec3 g = vec3(stone(vP + vec3(e, 0., 0.)) - h, stone(vP + vec3(0., e, 0.)) - h, stone(vP + vec3(0., 0., e)) - h) / e;
  n = normalize(n - (g - n * dot(g, n)) * .16);
  vec3 c = mix(vec3(.30, .31, .25), vec3(.74, .71, .59), smoothstep(.10, .80, h));
  c = mix(c, vec3(.27, .36, .19), smoothstep(.05, .75, n.y) * smoothstep(.30, .60, cloud(vP.xz * 1.9)) * .9);
  c *= mix(.42, 1., smoothstep(-5.3, -4.2, vP.y));
  gl_FragColor = done(through(lit(c, n, vP, 1.), vP), 1.);
}
`;

/** Eelgrass: long ribbons rooted in the sand, all leaning with the spring's own current. */
export const GRASS_VERT = /* glsl */ `
uniform float uTime;
attribute vec4 root;
attribute vec3 look;
varying vec3 vP, vN;
varying float vUp, vTone;
void main() {
  float t = position.y, tall = root.w;
  float sway = sin(uTime * .55 + root.x * .8 + root.z * .5 - t * 1.7) * .5 + sin(uTime * .93 + root.x * 2.3 - t * 2.4) * .22;
  float lean = (.55 + look.y * .45 + sway * .34) * t * t;
  vec2 way = vec2(cos(look.x), sin(look.x));
  vec3 p = root.xyz + vec3(way.x, 0., way.y) * position.x * (.020 + look.z * .012) * (1. - t * t * .75);
  p += vec3(.92, 0., .22) * lean * tall * .62 + vec3(0., 0., sway * .06 * t);
  p.y += tall * (t - lean * .26 * t);
  vP = p;
  vN = normalize(vec3(-way.y, .55, way.x));
  vUp = t;
  vTone = look.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const GRASS_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN;
varying float vUp, vTone;
void main() {
  vec3 c = mix(vec3(.10, .20, .085), vec3(.42, .62, .25), vUp) * mix(.72, 1.2, vTone);
  c = mix(c, vec3(.55, .52, .30), smoothstep(.82, 1., vUp) * step(.6, vTone) * .7);
  vec3 n = normalize(gl_FrontFacing ? vN : vec3(-vN.x, vN.y, -vN.z));
  gl_FragColor = done(through(lit(c, n, vP, 1.) * mix(.55, 1.15, vUp), vP), 1.);
}
`;

/** Small fish, each at its own place in the school. */
export const FISH_VERT = /* glsl */ `
uniform float uTime;
attribute vec4 spot;
attribute vec2 own;
varying vec3 vP, vN, vO;
void main() {
  float size = own.x, t = uTime * (1. + own.y * .25) + own.y * 40.;
  vec3 p = position * size;
  float back = max(.35 - position.x, 0.);
  p.z += sin(t * 5.2 + position.x * 4.2) * back * back * .085 * size;
  float a = spot.w + sin(t * .21) * .22;
  float c = cos(a), s = sin(a);
  mat3 turn = mat3(c, 0., s, 0., 1., 0., -s, 0., c);
  vec3 at = spot.xyz + vec3(sin(t * .13) * .7, sin(t * .31) * .13, cos(t * .17) * .4);
  vP = turn * p + at;
  vN = turn * normal;
  vO = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const FISH_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN, vO;
void main() {
  vec3 n = normalize(gl_FrontFacing ? vN : -vN);
  float high = smoothstep(-.10, .13, vO.y);
  vec3 c = mix(vec3(.80, .83, .78), vec3(.27, .33, .28), high);
  c *= 1. - .22 * smoothstep(.2, .8, sin(vO.x * 34.)) * smoothstep(-.35, 0., vO.x) * high;
  float r = length(vec2(vO.x - .385, vO.y - .028));
  c = mix(c, vec3(.03), smoothstep(.026, .020, r));
  vec3 v = normalize(uCam - vP);
  vec3 l = lit(c, n, vP, 1.) + pow(max(dot(reflect(-v, n), SUN), 0.), 10.) * mix(vec3(.05, .09, .10), vec3(.42), uDay);
  gl_FragColor = done(through(l, vP), 1.);
}
`;

/** The water all round, wherever nothing stands in it. */
export const SEA_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN, vO;
void main() {
  gl_FragColor = done(sea(normalize(vP - uCam)), 1.);
}
`;

/** The top of the water from below. Straight up the world outside shows, squeezed into a bright round window
 *  with the trees leaning in at its rim; lower than that, the surface is a mirror for the spring. */
export const TOP_FRAG =
  WATER +
  /* glsl */ `
varying vec3 vP, vN, vO;
float swell(vec2 p) {
  return noise(p * .8 + uTime * .22) * .62 + noise(p * 1.9 - uTime * .30 + 9.) * .27 + noise(p * 4.6 + uTime * .5) * .10;
}
void main() {
  vec2 q = vP.xz;
  float far = length(vP - uCam), e = .05;
  float h = swell(q);
  vec2 g = vec2(swell(q + vec2(e, 0.)) - h, swell(q + vec2(0., e)) - h) / e;
  vec3 n = normalize(vec3(-g.x * .34, 1., -g.y * .34) );
  vec3 d = normalize(vP - uCam);
  vec3 out_ = refract(d, -n, 1.333);
  vec3 back = reflect(d, -n);
  vec3 mirror = mix(sea(back), sea(vec3(back.x, -.25, back.z)), .5) * mix(.80, .90, uDay);
  mirror += (net(vec3(q.x * 1.5, -1., q.y * 1.5))) * mix(vec3(.075, .150, .175), vec3(.20, .19, .14), uDay);
  vec3 c = mirror;
  if (dot(out_, out_) > .01) {
    float a = atan(out_.x, -out_.z), high = asin(clamp(out_.y, 0., 1.));
    vec3 day = mix(vec3(.93, .985, .97), vec3(.55, .82, .96), smoothstep(.2, 1.3, high));
    day += vec3(1., .95, .8) * pow(max(dot(out_, SUN), 0.), 42.) * 1.2;
    vec3 night = mix(vec3(.22, .38, .48), vec3(.10, .20, .33), smoothstep(.2, 1.3, high));
    night += vec3(.75, .88, .92) * (smoothstep(.9925, .9950, dot(out_, SUN)) + pow(max(dot(out_, SUN), 0.), 30.) * .30);
    vec3 sky = mix(night, day, uDay);
    float line = .34 + cloud(vec2(a * 5., 2.)) * .55 + noise(vec2(a * 34., high * 13.)) * .10;
    float leaf = smoothstep(line + .05, line - .05, high) * (.72 + .28 * step(.38, noise(vec2(a * 60., high * 44.))));
    sky = mix(sky, mix(vec3(.022, .060, .080), vec3(.17, .36, .20), uDay), leaf * mix(.86, .42, uDay));
    float let_ = smoothstep(.02, .34, out_.y);
    c = mix(mirror, sky, let_);
  }
  // it melts into the open water long before its own edge
  vec3 keep = exp(-far * mix(vec3(.115, .075, .068), vec3(.085, .045, .042), uDay)) * smoothstep(46., 12., far);
  gl_FragColor = done(mix(sea(d), c, keep), 1.);
}
`;

/** Beams from the ripples overhead, drawn over everything as light. */
export const FULL_VERT = /* glsl */ `
varying vec2 vS;
void main() {
  vS = position.xy;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;
export const BEAM_FRAG =
  WATER +
  /* glsl */ `
varying vec2 vS;
uniform vec2 uSunAt;
uniform float uAspect;
void main() {
  vec2 q = (vS - uSunAt) * vec2(uAspect, 1.);
  float a = atan(q.x, -q.y), r = length(q);
  float b = noise(vec2(a * 7. + uTime * .045, uTime * .06)) * .6 + noise(vec2(a * 17. - uTime * .07, uTime * .09 + 4.)) * .4;
  b = smoothstep(.42, .84, b) * smoothstep(3.6, .3, r) * smoothstep(1.4, .1, abs(a));
  float deep = smoothstep(-6.5, -.4, uCam.y);
  vec3 c = mix(vec3(.13, .27, .32), vec3(.34, .36, .26), uDay) * b * mix(.7, 1., deep);
  c *= smoothstep(.25, -.15, uCam.y);
  gl_FragColor = vec4(c, 0.);
}
`;

/** Specks hanging in the water. */
export const MOTE_VERT = /* glsl */ `
uniform float uTime, uPx;
uniform vec3 uCam;
attribute float own;
varying float vA;
void main() {
  vec3 box = vec3(9., 6., 8.);
  vec3 p = position * box + vec3(uTime * .035, sin(uTime * .2 + own * 30.) * .12, 0.);
  p = mod(p - uCam + box * .5, box) - box * .5 + uCam;
  p.z -= 2.;
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = -v.z;
  vA = smoothstep(.5, 1.5, far) * smoothstep(7., 3., far) * (.35 + own * .65) * step(p.y, -.05);
  gl_PointSize = uPx * (.0016 + own * .0022) * 3.2 / max(far, .6);
  gl_Position = projectionMatrix * v;
}
`;
export const MOTE_FRAG = /* glsl */ `
precision highp float;
uniform float uDay;
varying float vA;
void main() {
  float r = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .1, r) * vA;
  gl_FragColor = vec4(mix(vec3(.22, .42, .47), vec3(.55, .60, .52), uDay) * a * .55, 0.);
}
`;

/** The lens, half in and half out as the page ends: what is above the water line lets the page's own valley
 *  through, and the line itself is a bead of bright water. */
export const LENS_FRAG = /* glsl */ `
precision highp float;
uniform float uLine, uTime, uAspect, uDay;
varying vec2 vS;
void main() {
  float x = vS.x * uAspect;
  float w = sin(x * 1.7 + uTime * .8) * .020 + sin(x * 3.9 - uTime * 1.15) * .009 + sin(x * 9.1 + uTime * 1.7) * .003;
  float over = vS.y - uLine - w;
  float wet = smoothstep(.004, -.004, over);
  float bead = exp(-pow(over * 125., 2.)) * .8 + exp(-pow((over + .030) * 34., 2.)) * .16;
  vec3 c = mix(vec3(.45, .66, .72), vec3(.97, 1., .98), uDay) * bead * step(uLine, 1.2);
  gl_FragColor = vec4(c, 1. - wet + 0.);
}
`;

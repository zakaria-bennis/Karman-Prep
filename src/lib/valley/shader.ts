/*
 * How the valley is painted, in the graphics card's own language (scene.ts puts it on the land and the sky).
 *
 * The land's slopes, where the sun reaches and how open each place is come from pictures worked out
 * beforehand (scripts/dev/valley-bake.py). Drawn live on top: snow that lies where it is flat enough, rock in
 * layers, a grain that catches the light, the shadows of clouds passing over, the air between here and there,
 * and the mist on the valley floor, which each line of sight is walked through.
 *
 * uDay goes from 0 (the last light of dusk, dark mode) to 1 (a bright winter day, light mode).
 * The page's words sit on this, so its brightness is part of the design: after a change here, measure the
 * words again (scripts/dev/public-contrast-check.mjs).
 */

/** How high the lake's water stands (lake/): the footer's lake, on every page that has one. */
export const LEVEL = -0.3;

/** Where a place on the land is in its pictures, which have more dots near the valley's middle and near its start
 *  (scripts/dev/valley-bake.py, WARP_X and WARP_Y). */
const PLACE = /* glsl */ `
vec2 place(vec3 p) {
  float s = (p.x - .9 * sin(.4 - p.z * .16)) / 17.9, q = clamp((4. - p.z) / 68., 0., 1.);
  return vec2(.5 + 1.3 * s / (1. + 1.6 * abs(s)), 2. * q / (1. + q));
}
`;

/** The land the pictures cover, in the valley's own units: across, and along. */
export const LAND = { x0: -17, x1: 17, y0: -4, y1: 64 } as const;

export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uBreath, uDesk;
uniform vec3 uCam;
uniform sampler2D uNoise;
const vec3 SUN = normalize(vec3(-.86, .26, -.50));
vec3 skyBase(vec3 d) {
  float side = smoothstep(-.6, .6, d.x);
  float g = max(dot(d, SUN), 0.);
  vec3 low = mix(vec3(.80, .33, .14), vec3(.46, .17, .20), side);
  vec3 high = mix(vec3(.115, .062, .165), vec3(.062, .040, .125), side);
  vec3 dusk = mix(low, high, smoothstep(.0, .42, d.y));
  dusk += vec3(1., .42, .14) * (pow(g, 9.) * .10 + pow(g, 60.) * .28) * uBreath;
  vec3 day = mix(mix(vec3(.90, .78, .62), vec3(.70, .76, .82), side), vec3(.13, .31, .62), smoothstep(-.05, .50, d.y));
  day += vec3(1., .66, .34) * (pow(g, 4.) * .34 + pow(g, 60.) * .5);
  return mix(dusk, day, uDay);
}
vec3 finish(vec3 c) {
  c *= mix(.74, .78, uDay);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .38 * (1. - uDay * .5));
  return clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1. + uDay * .28), 0., 1.);
}
// the tutor plan's welcome page (uDesk 1, 0 everywhere else) has a full night outside its window, not the last light
vec3 hour(vec3 c) {
  return mix(c, min(dot(c, vec3(.3, .59, .11)), .8) * vec3(.035, .065, .17) + c * .06, uDesk * (1. - uDay));
}
float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}
`;

export const LAND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

/** What lies on the land in place of its own snow and rock, in the same light and the same air: the lake's ice
 *  (lake/paint.ts). Each part is a piece of the land's own shader; one left out stays the land's. */
export interface Cover {
  /** It stands on the land and is no ground itself. */
  solid?: boolean;
  /** Before main. */
  head?: string;
  /** The first lines of main. */
  start?: string;
  /** Sets `vec3 N`. */
  normal?: string;
  /** Sets `open`, how much sky a place sees, from the land's own `open`. */
  open?: string;
  /** Sets `float snow`. */
  snow?: string;
  /** After `sun`, the share of sunlight, is known. */
  sun?: string;
  /** The color under the snow. */
  body?: string;
  /** Adds light of its own to `col`, before the air between here and there. */
  light?: string;
  /** Sets gl_FragColor from `col`. */
  end?: string;
}

const LAND_NORMAL = "vec3 N = normalize(vec3(-g.x, sqrt(max(.02, 1. - dot(g, g))), g.y));";

/** What the land is made of: broken rock in tilted layers, dry grass where a slope eases, and snow that gathers in the
 *  beds of the gullies, on ledges and at the foot of a wall (valley-bake.py, `gathers`). */
const ground = (on: Cover) => /* glsl */ `
  vec3 a = texture2D(uNoise, vP.xz * .33).rgb, b = texture2D(uNoise, vP.xz * 1.25).rgb, f = texture2D(uNoise, vP.xz * 5.1).rgb;
  // snow fills the small hollows, so it lies softer than the rock
  vec2 gw = (texture2D(uLand, uv, 2.4).xy - .5) * 2.;
  vec3 Nw = ${on.normal ? "N" : "normalize(vec3(-gw.x, sqrt(max(.02, 1. - dot(gw, gw))), gw.y))"};
  vec2 w = abs(N.xz) + .02;
  w *= w;
  w /= w.x + w.y;
  // blocks as large as a house, and the same rock again close to
  vec4 rockFar = rockAt(vP + (a.xyz - .5) * .25, w, .40), rockNear = vec4(0., 0., 0., .5);
  if (uPlain < .5) rockNear = rockAt(vP, w, 1.9);
  vec3 Nr = normalize(N - rockFar.xyz * .85 - rockNear.xyz * (.25 + .45 * near));
  float shade = rockFar.w * (.45 + 1.1 * rockNear.w);

  // whole faces are swept bare by the wind, and others hold their snow
  float broad = texture2D(uNoise, vP.xz * .085 + vP.y * .05).g;
  // snow lies where the ground is flat enough, a little lower on a fresh winter day
  // the lie of the whole slope says where; its ledges only fray the edge
  vec2 gb = (texture2D(uLand, uv, 4.6).xy - .5) * 2.;
  float lies = ${on.normal ? "N.y" : "sqrt(max(.02, 1. - dot(gb, gb)))"}, bare = smoothstep(.88, .62, lies);
  float lie = mix(mix(N.y, Nw.y, .70), lies, .62 - .30 * bare) + bare * ((Nr.y - N.y) * .34 + (O.g - .5) * .40)
    + (broad - .5) * .30 + ((a.g - .5) * .13 + (b.g - .5) * .16 + (f.b - .5) * .12) * (.30 + .70 * smoothstep(.97, .84, lies)) + vP.y * .018 + uDay * .025;
  // steep faces are rock and gentle slopes are whole fields of snow, with little in between
  lie += (lies - .845) * .80;
  // the evening's great walls are bare
  lie -= (1. - uDay) * (.03 + .11 * smoothstep(.94, .70, lies));
  lie += uLake * .66 * (1. - smoothstep(.03, .10 + .55 * a.r * a.r + .20 * (b.g - .3), vP.y - (${LEVEL})));
  // a drift ends softly, and never in steps finer than the picture's dots
  float edge = .035 + fwidth(lie) * .7;

  float layer = clamp(O.b + (a.r - .5) * .5, 0., 1.);
  vec3 rock = mix(mix(vec3(.022, .019, .030), vec3(.082, .074, .098), layer), vec3(.108, .080, .074), smoothstep(.55, .9, layer) * .7);
  rock = mix(rock, mix(vec3(.130, .125, .128), vec3(.270, .243, .218), layer), uDay) * (.30 + 1.75 * shade) * (1. + .3 * uLake * uDay);
  // dry grass, flattened by winter, round the edges of the snow
  float turf = smoothstep(.46, .64, N.y + (b.r - .5) * .3) * smoothstep(1.3, .2, vP.y + a.b * .8);
  rock = mix(rock, mix(vec3(.052, .037, .030), vec3(.245, .205, .145), uDay) * (.55 + .9 * f.g), turf * .8);
`;

/** Walls and roofs, trees: what stands on the land (village/paint.ts). */
const SOLID = /* glsl */ `
  vec3 w = pow(abs(N), vec3(4.));
  w /= w.x + w.y + w.z;
  vec3 a = around(vP, w, .33), b = around(vP * vec3(1., 2.6, 1.), w, 1.25), f = around(vP, w, 5.1);
  vec3 Nr = normalize(N + ((f - .5) * .55 * near + (b - .5) * .55) * (.45 + .55 * near));
  vec3 rock = vec3(.04), Nw = N;
`;

/** `steps`: how many times each line of sight stops in the mist, see below(). */
export const landFrag = (steps: number, on: Cover = {}) =>
  COMMON +
  PLACE +
  /* glsl */ `
varying vec3 vP;
uniform sampler2D uLand, uOpen, uRock;
// 0 everywhere on the site; 1 over the footer's lake, where the mist has lifted and snow lies to the water
uniform float uLake;
// 1 on a device that is too slow for all of it (plain.ts)
uniform float uPlain;
// the footer's lit letters: the middle of the word (x, z), half its width, how brightly they shine (0 elsewhere)
uniform vec4 uWord;
// the village (village/): where our cabin stands (x, z), and how far the mist has lifted round it, 0 on most pages
uniform vec3 uVillage;
vec3 around(vec3 p, vec3 w, float s) {
  return texture2D(uNoise, p.zy * s).rgb * w.x + texture2D(uNoise, p.xz * s).rgb * w.y
    + texture2D(uNoise, p.xy * s).rgb * w.z;
}
// how high the mist stands over a place, and how thick it is there
vec2 misty(vec2 p) {
  vec2 w = vec2(uTime * .006, uTime * .0035), q = p * .047;
  float a = texture2D(uNoise, q + w).r;
  float b = texture2D(uNoise, q * 2.7 - w * 1.7 + a * .09).g;
  float d = a * .66 + b * .34;
  float lifted = uVillage.z * smoothstep(3.4, 1.1, length((p - uVillage.xy) * vec2(.55, .24)));
  return vec2(-.62 + (d - .5) * 1.75 + uDay * -.20,
    (1. - .9 * uLake) * (1. - .985 * lifted) * smoothstep(.22, .62, d + .16));
}
// all the mist under a height, for a top that thins out over .55
float below(float x) {
  float u = clamp(x / .55, 0., 1.);
  return .55 * u * u * u * (1. - .5 * u) + max(x - .55, 0.);
}
// broken rock on the faces of the land: how it leans, and its own shade
vec4 rockAt(vec3 p, vec2 w, float s) {
  vec3 u = texture2D(uRock, p.zy * s).rgb, v = texture2D(uRock, p.xy * s + .37).rgb;
  u.xy = u.xy * 2. - 1.;
  v.xy = v.xy * 2. - 1.;
  return vec4(v.x * w.y, u.y * w.x + v.y * w.y, u.x * w.x, u.z * w.x + v.z * w.y);
}
${on.head ?? ""}
void main() {
  ${on.start ?? ""}
  vec2 uv = place(vP);
  vec3 L = texture2D(uLand, uv).rgb, O = texture2D(uOpen, uv).rgb;
  float open = O.r;
  ${on.open ?? ""}
  vec2 g = (L.xy - .5) * 2.;
  ${on.normal ?? LAND_NORMAL}
  vec3 V = vP - uCam;
  float dist = length(V);
  V /= dist;
  float near = exp(-dist * .10);
  ${on.solid ? SOLID : ground(on)}
  ${on.snow ?? "float snow = smoothstep(-edge, edge, lie - .765);"}
  vec3 white = mix(vec3(.72, .74, .90) * (.86 + .22 * a.g), vec3(.92, .90, .87), uDay);
  vec3 body = mix(${on.body ?? "rock"}, white, snow);
  vec3 Ns = normalize(mix(Nr, Nw + (a - .5) * .18, snow));

  // clouds nobody sees pass over, and their shadows cross the slopes
  float cloud = smoothstep(.36, .62, texture2D(uNoise, vP.xz * .013 + vec2(uTime * .0045, -uTime * .002)).r);
  // a shadow's edge follows the ground it falls on
  float falls = smoothstep(.22, .78, L.z + (${on.solid ? "0." : "(f.g - .5) * .55 + (b.b - .5) * .35"}) * near);
  float sun = max(dot(Ns, SUN), 0.) * falls * mix(.35, 1., cloud);
  ${on.sun ?? ""}
  vec3 sunC = mix(vec3(5.6, 2.05, .70) * uBreath, vec3(4.0, 2.75, 1.60), uDay);
  vec3 skyC = mix(vec3(.205, .205, .43), vec3(.52, .58, .73), uDay);
  vec3 back = mix(vec3(.20, .10, .11), vec3(.32, .29, .28), uDay);
  // a wall in the shade is still shaped: by the sky over it, and by light thrown back from the snow across the valley
  vec3 across = vec3(-sign(vP.x - uCam.x) * .8, .1, .55);
  float thrown = max(dot(Ns, across), 0.);
  // the last light lies softly on the snow, so it never glares behind the words
  vec3 col = body * (sunC * sun * (1. - .58 * snow * (1. - uDay)) + skyC * open * (.42 + .50 * Ns.y)
    + mix(vec3(.17, .105, .135), vec3(.50, .385, .255), uDay) * open * thrown * mix(thrown, 1., .45 * uDay)
    + back * open * max(dot(Ns, normalize(vec3(-.3, .1, -1.))), 0.));
  col += snow * sun * sunC * .10 * pow(max(dot(V, SUN), 0.), 3.);
  float glint = texture2D(uNoise, vP.xz * 23. + V.xy * .4).b * texture2D(uNoise, vP.zx * 31. - V.zy * .4).b;
  col += snow * near * near * smoothstep(.62, .70, glint) * (sunC * sun * 1.4 + skyC * .5);

  // the lit letters shine on the snow and rock beside them
  if (uWord.w > 0.) {
    vec3 to = vec3(clamp(vP.x, uWord.x - uWord.z, uWord.x + uWord.z), (${LEVEL}) + .22, uWord.y) - vP;
    float r2 = dot(to, to);
    col += body * vec3(1., .56, .17) * uWord.w * mix(1.9, .9, uDay) * (.35 + .65 * max(dot(Ns, to / sqrt(r2 + .001)), 0.))
      * exp(-r2 * 1.1) / (1. + r2 * 2.);
  }

  ${on.light ?? ""}

  // the air: far places take the colour of the sky behind them
  vec3 sky = skyBase(normalize(vec3(V.x, max(V.y, .015), V.z)));
  float air = 1. - exp(-max(dist - 2., 0.) * mix(.026, .028, uDay));
  vec3 haze = mix(mix(vec3(.17, .13, .25), vec3(.69, .665, .635), uDay), sky, smoothstep(3., 24., dist));
  col = mix(col, haze, air * .95);

  // the mist lies low: only the part of the line of sight inside it is walked
  // (misty() is never higher than where the walk begins)
  float brim = -.02 - .20 * uDay, t0 = uCam.y > brim ? (uCam.y - brim) / max(-V.y, .0005) : 0., t1 = dist;
  if (vP.y < brim && t1 > t0) {
    t0 = max(t0, t1 - 9.);
    // over the lake only a tenth of it is left, and a few steps give the same picture
    float stops = floor(mix(${steps}., ${Math.ceil(steps / 3)}., uLake) * (1. - .5 * uPlain) + .5);
    float st = (t1 - t0) / stops, j = .5 + (grain(gl_FragCoord.xy) - .5) * .35, T = 1.;
    // between two stops the top of the mist is worked out whole, so it has no steps however few they are
    float rise = V.y * st;
    if (abs(rise) < .002) rise = rise < 0. ? -.002 : .002;
    for (int i = 0; i < ${steps}; i++) {
      if (float(i) >= stops) break;
      float t = t0 + st * (float(i) + j), from = uCam.y + V.y * (t0 + st * float(i));
      vec2 m = misty(uCam.xz + V.xz * t);
      T *= exp(-m.y * (below(m.x - from) - below(m.x - from - rise)) / rise * st * 1.35 * smoothstep(.5, 2.6, t));
    }
    vec3 m = mix(vec3(.165, .145, .29), vec3(.825, .765, .69), uDay);
    m += sunC * mix(.022, .050, uDay) * (.5 + 1.8 * pow(max(dot(V, SUN), 0.), 2.));
    col = mix(mix(m, haze, air * .8), col, T);
  }
  col = hour(col);
  ${on.end ?? "gl_FragColor = vec4(finish(col) + (grain(gl_FragCoord.xy + 3.) - .5) / 255., 1.);"}
}
`;

export const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

export const SKY_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vD;
void main() {
  vec3 d = normalize(vD), c = skyBase(d);
  vec2 q = d.xz / (max(d.y, .02) + .22);
  float a = texture2D(uNoise, q * vec2(.05, .11) + vec2(uTime * .0012, 0.)).r;
  float b = texture2D(uNoise, q * vec2(.16, .40) + vec2(uTime * .0026, a * .2)).g;
  float wisp = smoothstep(.46, .82, a * .62 + b * .5) * smoothstep(.045, .14, d.y) * (1. - smoothstep(.25, .62, d.y));
  vec3 lit = mix(mix(vec3(.90, .44, .28), vec3(.68, .31, .35), smoothstep(-.5, .6, d.x)), vec3(1.), uDay);
  c = mix(c, lit, wisp * mix(.36, .62, uDay));
  vec2 s = vec2(atan(d.x, -d.z), d.y) * 95., id = floor(s), f = fract(s) - .5;
  float r = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5);
  vec2 o = vec2(fract(r * 57.), fract(r * 131.)) - .5;
  float star = smoothstep(.10, .0, length(f - o * .7)) * step(.86, r) * smoothstep(.12, .5, d.y)
    * (.45 + .55 * sin(uTime * (.7 + r * 2.) + r * 90.));
  c += star * vec3(.8, .74, .70) * (1. - uDay) * (1. - wisp);
  gl_FragColor = vec4(finish(hour(c)) + (grain(gl_FragCoord.xy) - .5) / 255., 1.);
}
`;

/** Snow on the wind, close to the eye: each flake wraps around in a box that travels with the camera. */
export const FLAKE_VERT = /* glsl */ `
attribute float r;
uniform float uTime, uPx;
uniform vec3 uCam, uVillage;
varying float vA;
void main() {
  vec3 b = vec3(7., 4., 7.), p = position * b;
  p += vec3(uTime * (.16 + r * .16), -uTime * (.07 + r * .07) + sin(uTime * .7 + r * 40.) * .06, uTime * .05);
  p = uCam + mod(p - uCam, b) - b * .5;
  vec4 m = modelViewMatrix * vec4(p, 1.);
  float d = -m.z;
  gl_Position = projectionMatrix * m;
  gl_PointSize = uPx * (.007 + r * .009) / max(d, .2);
  vA = smoothstep(.25, .9, d) * smoothstep(3.6, 1.6, d) * (.25 + .5 * r);
  // none falls inside our cabin
  vec3 q = (p - vec3(uVillage.x, -.98535, uVillage.y)) * 40.;
  if (uVillage.z > 0. && abs(q.x) < 3.4 && q.z < .2 && q.z > -5.6 && q.y < 4.6) vA = 0.;
}
`;

export const FLAKE_FRAG = /* glsl */ `
precision mediump float;
varying float vA;
uniform float uDay;
void main() {
  float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * vA;
  gl_FragColor = vec4(mix(vec3(.95, .84, .86), vec3(1.), uDay), a * .8);
}
`;

/*
 * How Enchanted Rock is painted, in the graphics card's own language (scene.ts puts it on the shapes).
 *
 * The dome is pink granite: pale and speckled, with dark streaks where rain runs down it, gray lichen, and the
 * curved edges of the sheets it sheds. Round it lies oak country, and bluebonnets at its foot. `air` is the sky's
 * color looking a given way, and `done` puts a length of it in front of a thing: it is dry air, and the view is
 * long.
 *
 * uDay goes from 0 (night, dark mode) to 1 (morning, light mode). The park is a dark-sky park, so the night has no
 * moon: only stars, and what light they give. uOpen clears the far air at the page's end, so Karman's valley stands
 * past the top of the rock, and uGone takes away what is left.
 */
import { STARS } from "../stars";

export const HILL = /* glsl */ `
precision highp float;
uniform float uTime, uDay, uOpen, uGone;
uniform vec3 uCam;
const vec3 SUN = normalize(vec3(-.52, .58, .34));
// where the Milky Way stands: what little light the night has comes from there
const vec3 GLOW = normalize(vec3(.30, .62, -.55));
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
  vec3 day = mix(vec3(.875, .915, .935), vec3(.33, .575, .86), smoothstep(-.02, .62, up));
  day = mix(day, vec3(1., .96, .86), .40 * pow(max(dot(d, normalize(vec3(-.52, .22, .34))), 0.), 4.));
  vec3 night = mix(vec3(.078, .100, .190), vec3(.012, .020, .062), smoothstep(.0, .55, up));
  return mix(night, day, uDay);
}
/** The far country's own color, where it meets the sky: blue with distance, not white. */
vec3 haze(vec3 d) {
  return mix(air(vec3(d.x, 0., d.z)), mix(vec3(.030, .040, .080), vec3(.50, .60, .66), uDay), .55);
}
/** The sky with its clouds: fair-weather ones, far apart, flat underneath, smaller toward the horizon. */
vec3 sky(vec3 d) {
  vec3 c = air(d);
  vec2 q = d.xz / (max(d.y, 0.) + .20) * .95 + vec2(uTime * .006, 3.);
  float body = cloud(q) + (noise(q * 5.) - .5) * .06;
  float puff = smoothstep(.555, .625, body) * smoothstep(.015, .11, d.y);
  float top = smoothstep(.52, .72, cloud(q + vec2(.09, -.07)));
  vec3 white = mix(vec3(.105, .125, .22), mix(vec3(.70, .76, .86), vec3(1., .99, .965), top), uDay);
  return mix(c, white, puff * mix(.34, .92, uDay));
}
vec4 done(vec3 c, vec3 p) {
  float far = length(p - uCam);
  float m = 1. - exp(-max(far - 4., 0.) * mix(.011, .0085, uDay));
  c = mix(c, haze(normalize(p - uCam)), m);
  float a = (1. - uOpen * smoothstep(.12, .40, m)) * (1. - uGone);
  return vec4(c * a, a);
}
/** The shade of the clouds, going slowly over the land. */
float shade(vec3 p) {
  return 1. - .30 * uDay * smoothstep(.50, .68, cloud(p.xz * .017 + vec2(uTime * .0035, 11.)));
}
vec3 lit(vec3 skin, vec3 n, vec3 p, float open) {
  vec3 look = normalize(uCam - p);
  float sun = max(dot(n, SUN), 0.) * open * shade(p), glow = max(dot(n, GLOW), 0.) * open;
  float dome = n.y * .5 + .5;
  vec3 day = mix(vec3(.34, .32, .37), vec3(.56, .64, .78), dome) + vec3(.92, .80, .62) * sun;
  vec3 night = mix(vec3(.060, .068, .115), vec3(.150, .180, .300), dome) + vec3(.20, .23, .34) * glow;
  float edge = pow(1. - abs(dot(n, look)), 3.);
  return skin * (mix(night, day, uDay) + edge * mix(vec3(.05, .06, .11), vec3(.20, .19, .17), uDay));
}
/** The country's own colors at a place: grass, green or dry, and oak and cedar in motts where it is far off. */
vec3 country(vec3 p, float far) {
  float patch_ = cloud(p.xz * .085 + 4.);
  vec3 grass = mix(vec3(.47, .43, .25), vec3(.25, .33, .16), smoothstep(.30, .70, patch_));
  float wood = smoothstep(.55, .66, cloud(p.xz * .06 + 23.) + noise(p.xz * .9) * .10) * smoothstep(20., 46., far);
  return mix(grass, vec3(.10, .17, .09), wood * .85);
}
/** Granite: pink feldspar, pale quartz and dark flecks. */
vec3 granite(vec3 p, float far) {
  float tone = cloud(p.xz * .11 + p.y * .07);
  vec3 c = mix(vec3(.575, .405, .37), vec3(.80, .635, .565), tone * 1.1);
  c *= mix(.84, 1.08, cloud(p.xz * .034 + 9.));
  float near = smoothstep(30., 3., far);
  vec2 g = p.xz * 55. + vec2(p.y * 37., p.y * 23.);
  float fleck = noise(g) * .6 + noise(g * 2.7 + 3.) * .4;
  c *= 1. + (fleck - .5) * .15 * near;
  c = mix(c, vec3(.27, .23, .23), smoothstep(.76, .86, noise(g * 2.3 + 9.)) * .22 * near);
  // gray lichen in patches
  float lichen = smoothstep(.50, .70, cloud(p.xz * .5 + 17.) * .8 + noise(p.xz * 2.6) * .3);
  return mix(c, vec3(.50, .52, .47), lichen * .38);
}
`;

/** The ground. \`place\` says how bare the granite is there (x) and whether rain stands on it (y). */
export const LAND_VERT = /* glsl */ `
attribute vec2 place;
varying vec3 vP, vN;
varying vec2 vPlace;
void main() {
  vP = position;
  vN = normal;
  vPlace = place;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;
export const LAND_FRAG = /* glsl */ `
${HILL}
uniform vec4 uRock;
varying vec3 vP, vN;
varying vec2 vPlace;
void main() {
  vec3 n = normalize(vN);
  float far = length(vP - uCam), near = smoothstep(22., 3., far);
  float steep = 1. - n.y;

  // ---- the granite ----
  vec3 rock = granite(vP, far);
  // rain runs straight down the dome and leaves it dark, in long stains
  vec2 from = vP.xz - uRock.xy;
  float round_ = atan(from.y, from.x);
  float run = noise(vec2(round_ * 8., 1.)) * .6 + noise(vec2(round_ * 25., vP.y * .07 + 3.)) * .4;
  float streak = smoothstep(.48, .68, run) * smoothstep(.02, .10, steep) * smoothstep(uRock.w * .97, uRock.w * .6, vP.y);
  streak *= .55 + .45 * noise(vec2(round_ * 70., vP.y * .5));
  rock = mix(rock, rock * vec3(.50, .47, .50), streak * .7);
  // the edges of its sheets: each a low curved step, dark under and lit on top, and none runs all the way round
  float sheet = vP.y * .27 + cloud(vP.xz * .03 + 5.) * 3.4;
  float lip = fract(sheet), on = smoothstep(.02, .10, steep);
  on *= smoothstep(.44, .60, cloud(vP.xz * .045 + floor(sheet) * 7.3));
  rock *= 1. - .36 * smoothstep(.07, .0, lip) * on;
  rock *= 1. + .10 * smoothstep(.90, 1., lip) * on;

  // ---- the country round it ----
  vec3 grass = country(vP, far);
  float blade = noise(vec2(vP.x * 38. + noise(vP.xz * 5.) * 3., vP.z * 12.)) * .6 + noise(vec2(vP.x * 95., vP.z * 31.)) * .4;
  grass *= 1. + (blade - .5) * .55 * near;
  // bluebonnets: drifts of them, each flower drawn only where the eye could tell one
  float drift = smoothstep(.34, .66, cloud(vP.xz * .10 + vec2(3., 8.))) * smoothstep(80., 30., length(vP.xz - vec2(-6., -2.)));
  float dots = smoothstep(.56, .68, noise(vP.xz * 8.5) * .55 + noise(vP.xz * 21.) * .45);
  vec3 blue = mix(vec3(.16, .20, .55), vec3(.30, .35, .76), noise(vP.xz * 2.1));
  grass = mix(grass, blue, drift * mix(.50, dots, smoothstep(60., 14., far)) * smoothstep(2.5, 9., far));

  float bare = smoothstep(.34, .62, vPlace.x + (cloud(vP.xz * .32) - .5) * .5);
  // soil gathers in the hollows of the rock, and grass in the soil
  vec3 skin = mix(grass, rock, bare);
  vec3 c = lit(skin, n, vP, 1.);

  // ---- the pools ----
  float wet = smoothstep(.18, .62, vPlace.y);
  c *= 1. - .34 * smoothstep(.05, .5, vPlace.y) * (1. - wet);
  if (wet > .001) {
    vec3 d = normalize(vP - uCam);
    float r = noise(vP.xz * 7. + uTime * vec2(.35, .22)) + noise(vP.xz * 15. - uTime * vec2(.3, .4)) * .5 - .75;
    vec3 up = normalize(vec3(d.x + r * .05, max(-d.y, .04) + r * .03, d.z));
    vec3 above = sky(up);
    // the stars lie in it too
    vec2 g = up.xz / max(up.y, .12) * 30.;
    above += vec3(.60, .68, .85) * (1. - uDay) * step(.90, hash(floor(g))) * smoothstep(.17, .05, length(fract(g) - .5));
    float graze = pow(1. - min(1., abs(d.y)), 3.);
    vec3 bed = mix(vec3(.035, .040, .060), vec3(.42, .34, .29), uDay);
    c = mix(c, mix(bed, above, mix(.52, .96, graze)), wet);
  }
  gl_FragColor = done(c, vP);
}
`;

/** Oaks, bluebonnets, boulders and the branch close by. tint.x says what a piece is made of (shapes.ts), tint.y
 *  how light it is. */
export const PLANT_VERT = /* glsl */ `
${HILL}
attribute vec4 at;
attribute vec3 own;
attribute vec3 tint;
varying vec3 vP, vN, vOwn, vTint;
void main() {
  float c = cos(own.x), s = sin(own.x);
  vec3 p = position * at.w;
  vOwn = position;
  // the wind comes over in long slow waves, and each thing answers by how tall it stands
  float wind = sin(uTime * .9 + (at.x + at.z) * .35 + own.y * 4.) + .5 * sin(uTime * 2.3 + own.y * 11. + p.y * 3.);
  p.xz += vec2(.045, .028) * wind * own.z * p.y * (tint.x > 1.5 ? 1. : .10);
  if (tint.x > .5 && tint.x < 1.5) p.y += sin(uTime * 1.9 + position.x * 9. + position.z * 7. + own.y * 20.) * .012 * own.z * at.w;
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
  vN = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  vTint = vec3(tint.xy, own.y);
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;
export const PLANT_FRAG = /* glsl */ `
${HILL}
varying vec3 vP, vN, vOwn, vTint;
void main() {
  vec3 n = normalize(vN), look = normalize(uCam - vP);
  float kind = vTint.x, light = vTint.y, seed = fract(vTint.z * 7.3), far = length(vP - uCam);
  vec3 skin;
  float open = 1.;
  if (kind < -.5) {
    vec3 o = vOwn * 2.4 + seed * 30.;
    float tone = (noise(o.xy) + noise(o.yz + 3.) + noise(o.zx + 7.)) / 3.;
    skin = mix(vec3(.52, .345, .30), vec3(.76, .575, .50), tone * 1.25);
    float near = smoothstep(26., 3., far);
    float fleck = (noise(o.xy * 21.) + noise(o.yz * 21. + 3.) + noise(o.zx * 21. + 7.)) / 3.;
    skin *= 1. + (fleck - .5) * .5 * near;
    skin = mix(skin, vec3(.47, .50, .44), smoothstep(.50, .72, cloud(o.xz * 1.4) + n.y * .22) * .5);
    skin *= mix(.55, 1., smoothstep(-.25, .22, vOwn.y));
  } else if (kind < .5) {
    // a live oak's bark is dark, and furrowed along the limb
    float furrow = noise(vec2(vOwn.x * 60. + vOwn.z * 60., vOwn.y * 9.)) * .6 + noise(vOwn.xy * 40.) * .4;
    skin = mix(vec3(.13, .115, .11), vec3(.37, .33, .30), furrow);
  } else if (kind < 1.5) {
    // a crown is leaves and the gaps between them
    vec3 o = vOwn * 58.;
    float leaves = (noise(o.xy + seed * 5.) + noise(o.yz + 3.) + noise(o.zx + 7.)) / 3.;
    if (leaves < mix(.47, .30, smoothstep(18., 60., far))) discard;
    if (dot(n, look) < -.35) n = -n;
    skin = mix(vec3(.040, .085, .050), vec3(.24, .33, .13), clamp(light + (leaves - .5) * .9, 0., 1.));
    open = mix(.30, 1., smoothstep(.05, .45, light));
  } else if (kind < 2.5) {
    if (dot(n, look) < 0.) n = -n;
    skin = mix(vec3(.105, .135, .56), vec3(.30, .37, .90), smoothstep(.0, .75, light + (seed - .5) * .3));
    // the top of the spike is white, as it is on the real flower
    skin = mix(skin, vec3(.93, .94, .99), smoothstep(.80, .93, light));
    n = normalize(n + vec3(0., .6, 0.));
  } else if (kind < 3.5) {
    if (dot(n, look) < 0.) n = -n;
    skin = mix(vec3(.16, .27, .12), vec3(.42, .53, .27), light);
    n = normalize(n + vec3(0., .7, 0.));
  } else {
    // one live oak leaf: small, stiff, dark and glossy above
    if (dot(n, look) < 0.) n = -n;
    skin = mix(vec3(.055, .12, .06), vec3(.21, .31, .12), light);
    n = normalize(n + vec3(0., .35, 0.));
  }
  vec3 c = lit(skin, n, vP, open);
  // flowers keep their color in the dark, a little
  if (kind > 1.5 && kind < 2.5) c = mix(c * 1.7 + vec3(.004, .006, .03), c * 1.06, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** The mockingbird. uAt is where it sits and which way it looks; uFluff puffs it up, the way it sleeps. */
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
  p += n * uFluff * .013 * step(part.x, .5);
  p.y -= uFluff * .036 * part.y;
  // it lifts its long tail and lets it down again
  p.y += uTail * max(-p.x - .12, 0.) * step(3.5, part.x);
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
${HILL}
uniform float uFluff;
varying vec3 vP, vN, vOwn;
varying float vPart;
void main() {
  vec3 n = normalize(vN), o = vOwn;
  float down = noise(vec2(o.x * 90. + o.z * 60., o.y * 34.));
  // gray above, pale below
  float under = smoothstep(.02, -.05, n.y + (o.x - .02) * -.25 - .12);
  vec3 gray = mix(vec3(.40, .41, .43), vec3(.56, .57, .58), down * .7);
  vec3 skin = mix(gray, vec3(.90, .89, .85), under);
  if (vPart > .5 && vPart < 1.5) {
    // dark wings with two white bars and a white patch
    float along = o.x;
    skin = mix(vec3(.13, .13, .15), vec3(.27, .27, .29), down);
    float bar = smoothstep(.014, .006, abs(along + .035 - (o.y - .22) * .5)) + smoothstep(.012, .005, abs(along + .085 - (o.y - .19) * .5));
    float patch_ = smoothstep(.022, .010, abs(along + .135)) * smoothstep(.13, .17, o.y);
    skin = mix(skin, vec3(.95, .95, .93), clamp(bar + patch_, 0., 1.) * .9);
  } else if (vPart > 1.5 && vPart < 2.5) skin = vec3(.075, .07, .075);
  else if (vPart > 2.5 && vPart < 3.5) skin = vec3(.16, .14, .14);
  else if (vPart > 3.5) {
    // the outer feathers of the tail are white
    skin = mix(vec3(.15, .15, .17), vec3(.95, .95, .93), smoothstep(.016, .026, abs(o.z)));
  } else {
    // a dark line through the eye, and a pale yellow eye
    float line = smoothstep(.014, .006, abs(o.y - .424 + (o.x - .12) * .12)) * smoothstep(.07, .12, o.x) * step(.02, abs(o.z));
    skin = mix(skin, vec3(.20, .20, .22), line * .8);
    float eye = length(vec2(o.x - .145, (o.y - .428) * mix(1., 3.4, uFluff)));
    skin = mix(skin, vec3(.86, .74, .36), smoothstep(.0150, .0125, eye) * step(.02, abs(o.z)));
    skin = mix(skin, vec3(.02), smoothstep(.0085, .0065, eye) * step(.02, abs(o.z)));
    float spark = length(vec2(o.x - .148, o.y - .432));
    skin = mix(skin, vec3(1.), smoothstep(.0038, .0020, spark) * step(.02, abs(o.z)) * (1. - uFluff));
  }
  vec3 c = lit(skin, n, vP, 1.);
  c = mix(c * 1.25, c * .98, uDay);
  gl_FragColor = done(c, vP);
}
`;

/** All round: the wide sky with its flat-bottomed clouds, or every star there is; and the low ridges of the Hill
 *  Country, each paler than the one before it. */
export const ROUND_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;
export const ROUND_FRAG = /* glsl */ `
${HILL}
varying vec3 vP;
${STARS}
void main() {
  vec3 d = normalize(vP - uCam);
  vec3 c = sky(d);
  float turn = atan(d.x, -d.z);
  // a dark-sky park: more stars than a town ever sees, and the Milky Way plain across them
  vec3 night = stars(d) * 1.3 + stars(d.zyx * vec3(1., 1., -1.)) * .55;
  c += night * (1. - uDay) * smoothstep(.01, .22, d.y);
  // past the edge of the ground the country goes on, as far as the air lets it be seen
  vec3 far = haze(d);
  if (d.y < -.0005) {
    float reach = uCam.y / -d.y;
    vec3 p = uCam + d * reach;
    vec3 land = lit(country(p, reach), vec3(0., 1., 0.), p, 1.);
    float m = 1. - exp(-max(reach - 4., 0.) * mix(.011, .0085, uDay));
    c = mix(land, far, m);
  }
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float ridge = .030 - k * .011 + noise(vec2(turn * (2.6 + k * 1.7) + k * 9., k)) * .024 + noise(vec2(turn * (50. + k * 30.), k * 3.)) * .004;
    vec3 hill = mix(mix(vec3(.050, .062, .125), vec3(.036, .046, .090), k * .5), mix(vec3(.60, .69, .79), vec3(.43, .53, .56), k * .5), uDay);
    c = mix(c, mix(hill, far, .5), smoothstep(.0022, -.0022, d.y - ridge) * smoothstep(-.02, -.002, d.y));
  }
  float a = (1. - uOpen) * (1. - uGone);
  gl_FragColor = vec4(c * a, a);
}
`;

/*
 * How the forest is painted, in the graphics card's own language (scene.ts puts it on the trees, the far
 * hills and the sky).
 *
 * A tree is a picture of a real shape from the side it is seen from, holding light rather than colour: how
 * much sun, moon and open sky reaches each leaf (scripts/dev/forest-trees.py). Its colour, the shadow of its
 * neighbours and of the hills, the wind, the mist and the air are added here. Too far off for single trees,
 * the hills wear the same trees seen from straight above.
 *
 * uDay goes from 0 (a full moon, dark mode) to 1 (an autumn morning, light mode).
 */
import { AHEAD, GRID, RIGHT, SIDE, toward } from "./land";
import { TALL } from "./plant";
import TREES from "./trees.json";

const f = (n: number) => n.toFixed(6);
const [sunR, moonR] = [TREES.sun, TREES.moon].map(([az, el]) => {
  const [a, e] = [(az * Math.PI) / 180, (el * Math.PI) / 180];
  return `vec3(${f(Math.sin(a) * Math.cos(e))}, ${f(Math.sin(e))}, ${f(-Math.cos(a) * Math.cos(e))})`;
});
/** Where the moon hangs in the picture: lower than the light that falls from it, so it can be seen. */
const HANGS = [17, 8.6].map((d) => (d * Math.PI) / 180);
export const MOON_AT = [
  Math.sin(HANGS[0]) * Math.cos(HANGS[1]),
  Math.sin(HANGS[1]),
  -Math.cos(HANGS[0]) * Math.cos(HANGS[1]),
] as const;
const wind = toward(62);

/** The kinds' average light for each way of looking, so that far hills are as bright as near trees. */
const average = (band: number, down: number) =>
  TREES.around.map((_, a) => {
    const at = down * TREES.around.length + a;
    const sum = TREES.kinds.reduce((s, k) => s + k.light[at][band], 0);
    return f(sum / TREES.kinds.length);
  });
const row = (band: number) => `float[5](${average(band, 1).join(", ")})`;

const COMMON = /* glsl */ `
precision highp float;
precision highp int;
uniform float uTime, uDay, uBreath;
uniform vec3 uCam;
uniform vec2 uAnchor;
uniform sampler2D uNoise;
const vec3 SUN = ${sunR};
const vec3 MOON = ${moonR};
const vec3 DISC = vec3(${f(Math.sin(HANGS[0]) * Math.cos(HANGS[1]))}, ${f(Math.sin(HANGS[1]))}, ${f(-Math.cos(HANGS[0]) * Math.cos(HANGS[1]))});
const vec2 WIND = vec2(${f(wind[0])}, ${f(wind[1])});
vec2 onSquare(vec3 p) {
  return uAnchor + vec2(${f(RIGHT[0])}, ${f(RIGHT[1])}) * p.x - vec2(${f(AHEAD[0])}, ${f(AHEAD[1])}) * p.z;
}
vec2 drift(float rate) { return fract(-WIND * uTime * rate); }
vec3 sunC() { return vec3(9.6, 6.1, 3.15) * uBreath * uDay; }
vec3 moonC() { return vec3(.50, .80, .98) * uBreath * (1. - uDay) * 1.15; }
vec3 skyC() { return mix(vec3(.022, .050, .074), vec3(.66, .92, 1.42), uDay); }
vec3 skyBase(vec3 d) {
  float up = max(d.y, 0.);
  float s = max(dot(d, normalize(vec3(SUN.x, .10, SUN.z))), 0.);
  vec3 day = mix(vec3(.60, .71, .82), vec3(.10, .26, .58), smoothstep(-.02, .36, up));
  day = mix(day, vec3(1.18, .82, .48), pow(s, 2.5) * .72 * exp(-up * 3.2));
  float m = max(dot(d, DISC), 0.);
  vec3 night = mix(vec3(.022, .048, .068), vec3(.0045, .011, .025), smoothstep(-.02, .42, up));
  night += vec3(.055, .080, .092) * (pow(m, 14.) * .55 + pow(m, 160.) * 1.0) * uBreath;
  return mix(night, day, uDay);
}
vec3 finish(vec3 c) {
  c *= mix(1.65, .80, uDay);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .22);
  return clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.06), 0., 1.);
}
float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}
`;

/** The air and the mist between the eye and a place: .rgb to add, .a how much of the place comes through. */
const AIR = (steps: number) => /* glsl */ `
const float LID = 170.;
float thick(vec3 p) {
  vec2 q = onSquare(p) / ${f(SIDE)};
  float a = textureLod(uNoise, q * 3. + drift(.00042), 0.).r;
  float b = textureLod(uNoise, q * 8. + drift(.0011) + a * .05, 0.).g;
  float top = 84. + (a - .5) * 110. + (b - .5) * 62. + (1. - uDay) * 12.;
  return smoothstep(0., 72., top - p.y) * (.4 + .9 * b);
}
vec4 through(vec3 p, float jitter) {
  vec3 V = p - uCam;
  float dist = length(V);
  V /= dist;
  vec3 far = skyBase(normalize(vec3(V.x, max(V.y, .012), V.z)));
  float s = max(dot(V, SUN), 0.);
  vec3 near = mix(vec3(.018, .046, .066), vec3(.27, .41, .62), uDay);
  near += mix(vec3(.02, .03, .034) * pow(max(dot(V, DISC), 0.), 5.), vec3(.62, .40, .20) * s * s, uDay);
  vec3 haze = mix(near, far, smoothstep(900., 6200., dist));
  float clear = exp(-max(dist - 130., 0.) * mix(.00036, .00033, uDay));
  float T = 1.;
  float t0 = V.y < 0. ? max(0., (LID - uCam.y) / min(V.y, -.0005)) : 0.;
  if (p.y < LID && dist > t0) {
    t0 = max(t0, dist - 1500.);
    float st = (dist - t0) / ${steps}., deep = 0.;
    for (int i = 0; i < ${steps}; i++) deep += thick(uCam + V * (t0 + st * (float(i) + jitter)));
    T = exp(-deep * st * mix(.0066, .0074, uDay));
  }
  vec3 mist = mix(vec3(.044, .078, .097), vec3(.70, .76, .84), uDay);
  mist += mix(vec3(.10, .135, .15) * pow(max(dot(V, DISC), 0.), 6.), vec3(.62, .40, .20) * pow(s, 2.), uDay);
  mist = mix(mist, haze, 1. - clear);
  return vec4(mix(mist, haze * (1. - clear), T), T * clear);
}
`;

/** Clouds nobody sees pass over, and their shadows cross the hills. */
const CLOUD = /* glsl */ `
float cloud(vec2 t) {
  float c = textureLod(uNoise, t / ${f(SIDE)} * 1. + drift(.0024), 0.).r;
  return mix(.22, 1., smoothstep(.34, .56, c));
}
`;

export const TREE_VERT =
  COMMON +
  AIR(7) +
  CLOUD +
  /* glsl */ `
in vec2 position;
in vec4 spot;
in vec4 tint;
in vec4 more;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uPx;
uniform vec4 uKind[${TREES.kinds.length}];
out vec2 vCell;
flat out vec4 vRow;
flat out vec3 vBlend;
flat out vec3 vTint;
flat out vec4 vShade;
out float vUp;
out vec4 vAir;
void main() {
  int kind = int(more.x + .5);
  vec4 K = uKind[kind];
  float own = more.w / 255., size = spot.w;
  vec3 mid = vec3(spot.x, spot.y + K.y * size, spot.z);
  vec3 V = mid - uCam;
  float dist = length(V);
  V /= dist;
  // the picture taken from nearest this side; between two, each tree changes over at its own moment
  float a = clamp((degrees(atan(V.x, -V.z)) + 46.) / 23., 0., 4.);
  float d = degrees(asin(clamp(-V.y, -1., 1.)));
  float e = clamp(d < 20. ? (d - 3.) / 17. : 1. + (d - 20.) / 20., 0., 2.);
  float sharp = .13, when = .5 + (own - .5) * (1. - 2. * sharp) * .9;
  float a0 = min(floor(a), 3.), e0 = min(floor(e), 1.);
  float wa = smoothstep(when - sharp, when + sharp, a - a0), we = smoothstep(when - sharp, when + sharp, e - e0);
  vRow = vec4(e0 * 5. + a0, float(kind), 0., 0.);
  vBlend = vec3(wa, we, clamp(log2(${f(TREES.cell)} * dist / (uPx * K.x * size)), 0., 4.6));

  vec3 right = normalize(vec3(-V.z, 0., V.x)), up = cross(right, V);
  vec2 q = vec2(position.x * K.z, position.y > 0. ? 1. : -.94);
  vec2 t = onSquare(mid);
  // a breath of wind goes over the crowns in long slow waves
  float gust = textureLod(uNoise, t / ${f(SIDE)} * 7. + drift(.0105), 0.).r;
  float fine = textureLod(uNoise, t / ${f(SIDE)} * 40. + drift(.05), 0.).g;
  float bend = (smoothstep(.45, .8, gust) * .55 + (fine - .5) * .35) * size;
  vec3 P = mid + (right * q.x + up * q.y) * K.x * .5 * size + right * bend * (q.y + .9) * .5;
  vCell = vec2(q.x, -q.y) * .5 + .5;
  vUp = P.y - spot.y;
  vTint = tint.rgb * tint.rgb * (1. + (smoothstep(.45, .8, gust) - .3) * .16);
  float c = cloud(t);
  vShade = vec4(more.y / 255. * ${f(TALL)}, more.z / 255. * ${f(TALL)}, c, K.y * size);
  // the mist changes less up a tree than it would, or a stand of them combs it into upright streaks
  vAir = through(vec3(P.x, mix(P.y, spot.y + 14., .4), P.z), .5);
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
}
`;

/** What light does with a colour: the same for a leaf close by and a whole tree far off. */
const LIT = /* glsl */ `
vec3 lit(vec3 tint, float sun, float moon, float open) {
  vec3 pale = mix(vec3(dot(tint, vec3(.35, .55, .10))) * vec3(.80, 1., 1.02), tint, mix(.2, 1., uDay));
  return pale * 2. * (sunC() * sun + moonC() * moon + skyC() * open);
}
`;

export const treeFrag = (small: boolean) =>
  COMMON +
  LIT +
  /* glsl */ `
uniform sampler2D uTrees;
in vec2 vCell;
flat in vec4 vRow;
flat in vec3 vBlend;
flat in vec3 vTint;
flat in vec4 vShade;
in float vUp;
in vec4 vAir;
out vec4 colour;
const vec2 SHEET = vec2(15., ${f(TREES.kinds.length)});
vec4 side(float k, vec2 c) { return textureLod(uTrees, (vec2(vRow.x + k, vRow.y) + c) / SHEET, vBlend.z); }
void main() {
  float in_ = .5 * exp2(vBlend.z) / ${f(TREES.cell)};
  vec2 c = clamp(vCell, in_, 1. - in_);
  vec4 s = vec4(0.);
  float wa = vBlend.x, we = vBlend.y;
  if (wa < .99 && we < .99) s += side(0., c) * (1. - wa) * (1. - we);
  if (wa > .01 && we < .99) s += side(1., c) * wa * (1. - we);
  if (wa < .99 && we > .01) s += side(5., c) * (1. - wa) * we;
  if (wa > .01 && we > .01) s += side(6., c) * wa * we;
  float alpha = s.a * (1. + .16 * vBlend.z);
  ${small ? "if (alpha < .5) discard;" : "alpha = clamp((alpha - .5) / max(fwidth(alpha), .02) + .5, 0., 1.); if (alpha < .06) discard;"}
  vec3 L = exp2(s.rgb * ${f(TREES.stops)}) * ${f(TREES.faint)} * (1. + .10 * vBlend.z);
  // deeper inside a crown it is darker still, and by moonlight only the edge that faces the moon is bright
  L *= clamp(.30 + L.b * 7.5, .35, 1.25);
  L.g *= mix(clamp(.12 + L.g * 9., .15, 1.6), 1., uDay);
  float ragged = (s.b - .5) * 3.;
  float sun = smoothstep(-2.2, 2.2, vUp - vShade.x + ragged);
  float moon = smoothstep(-2.2, 2.2, vUp - vShade.y + ragged);
  float open = mix(.22, 1., smoothstep(-.62, .30, vUp / vShade.w - 1.));
  vec3 col = lit(vTint, L.r * sun * vShade.z, L.g * moon * mix(.6, 1., vShade.z), L.b * open);
  col = finish(col * vAir.a + vAir.rgb);
  colour = vec4(col + (grain(gl_FragCoord.xy) - .5) / 255., alpha);
}
`;

export const HILL_VERT =
  COMMON +
  /* glsl */ `
in vec3 position;
in vec3 plot;
uniform mat4 projectionMatrix, viewMatrix;
uniform highp sampler2D uGround;
uniform vec2 uFar;
out vec3 vP;
out float vFar;
void main() {
  vec2 at = plot.xy + position.xy * plot.z;
  ivec2 k = ivec2(mod(floor(at * ${f(GRID / SIDE)} + .5), ${f(GRID)}));
  float h = texelFetch(uGround, k, 0).r;
  vec2 q = at - uAnchor;
  vP = vec3(dot(q, vec2(${f(RIGHT[0])}, ${f(RIGHT[1])})), h, -dot(q, vec2(${f(AHEAD[0])}, ${f(AHEAD[1])})));
  float dist = distance(vP, uCam);
  vFar = smoothstep(uFar.x, uFar.y, dist);
  // far off the ground wears its canopy; near by the trees stand on it themselves
  vP.y += mix(2., 12.5, vFar) - position.z * plot.z * .06;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;

export const hillFrag = (steps: number) =>
  COMMON +
  AIR(steps) +
  CLOUD +
  LIT +
  /* glsl */ `
uniform sampler2D uAbove, uAbove2;
in vec3 vP;
in float vFar;
out vec4 colour;
const float BYSUN[5] = ${row(0)};
const float BYMOON[5] = ${row(1)};
const float BYSKY[5] = ${row(2)};
void main() {
  vec2 t = onSquare(vP), uv = t / ${f(SIDE)};
  vec4 A = texture(uAbove, uv), B = texture(uAbove2, uv);
  vec3 V = normalize(vP - uCam);
  float a = clamp((degrees(atan(V.x, -V.z)) + 46.) / 23., 0., 3.999);
  int i = int(a);
  float w = a - float(i), c = cloud(t), top = .45 + .75 * B.g;
  float sun = mix(BYSUN[i], BYSUN[i + 1], w), moon = mix(BYMOON[i], BYMOON[i + 1], w), open = mix(BYSKY[i], BYSKY[i + 1], w);
  vec3 col = lit(A.rgb * A.rgb, sun * A.a * c * top * 1.25, moon * B.r * mix(.6, 1., c) * top * 1.25, open * top);
  // under the near trees: leaf litter in deep shade
  vec3 floor_ = mix(vec3(.05, .032, .018), A.rgb * A.rgb * .35, .5) * skyC() * .10;
  col = mix(floor_, col, vFar);
  vec4 air = through(vP, .5 + (grain(gl_FragCoord.xy) - .5) * .12);
  colour = vec4(finish(col * air.a + air.rgb) + (grain(gl_FragCoord.xy + 3.) - .5) / 255., 1.);
}
`;

export const SKY_VERT = /* glsl */ `
in vec3 position;
uniform mat4 projectionMatrix, modelViewMatrix;
out vec3 vD;
void main() {
  vD = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

export const SKY_FRAG =
  COMMON +
  /* glsl */ `
in vec3 vD;
out vec4 colour;
uniform vec2 uMoon;
uniform float uPx;
void main() {
  vec3 d = normalize(vD), c = skyBase(d);
  vec2 q = d.xz / (max(d.y, 0.) + .16);
  float a = texture(uNoise, q * vec2(.045, .10) + vec2(fract(uTime * .0004), 0.)).r;
  float b = texture(uNoise, q * vec2(.13, .34) + vec2(fract(uTime * .0009), a * .25)).g;
  float streak = texture(uNoise, q * vec2(.34, 1.3) + vec2(fract(uTime * .0013), b * .3)).b;
  float wisp = smoothstep(.44, .80, a * .56 + b * .36 + streak * .16) * smoothstep(.0, .09, d.y);
  float m = max(dot(d, DISC), 0.), s = max(dot(d, SUN), 0.);
  vec3 lit = mix(vec3(.022, .040, .055) + vec3(.16, .19, .20) * (pow(m, 60.) + pow(m, 8.) * .16),
    vec3(.92, .93, .96) + vec3(.35, .20, .05) * s * s, uDay);
  // the moon itself: a pale disc with its own grey seas, drawn flat to the picture so that it stays round
  vec2 at = (gl_FragCoord.xy - uMoon) / (uPx * .0098);
  float r = length(at), disc = (1. - smoothstep(.86, 1.06, r)) * step(0., dot(d, DISC));
  float seas = texture(uNoise, at * .11 + vec2(.12, .44)).r * .7 + texture(uNoise, at * .16).g * .3;
  float face = mix(.56, 1., smoothstep(.36, .60, seas)) * (1. - .22 * r * r);
  float night = 1. - uDay;
  vec2 k = vec2(atan(d.x, -d.z), d.y) * 88., id = floor(k), g = fract(k) - .5;
  float n = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5);
  float star = smoothstep(.085, 0., length(g - (vec2(fract(n * 57.), fract(n * 131.)) - .5) * .7)) * step(.93, n)
    * smoothstep(.05, .35, d.y) * (.75 + .25 * sin(mod(uTime * (.5 + n), 6.28318) + n * 90.)) * (1. - pow(m, 20.));
  c += star * vec3(.20, .24, .30) * night;
  c = mix(c, vec3(1.0, .98, .90) * face * .62, disc * night);
  c = mix(c, lit, wisp * mix(.55 - .25 * disc, .50, uDay));
  colour = vec4(finish(c) + (grain(gl_FragCoord.xy) - .5) / 255., 1.);
}
`;

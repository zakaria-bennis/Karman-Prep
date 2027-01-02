/*
 * How the footer's lake is painted (lake.ts puts it in the valley). The ice and its loose pieces are drawn by the
 * land's own shader (landFrag's Cover), so they take the valley's snow, sun and air (founder, 2026-12-24: drawn
 * apart from the banks, "it looks out of place and not part of the rest of the environment").
 */
import { COMMON, LEVEL, landFrag } from "../shader";

const L = `(${LEVEL})`;

/** How strongly the letters shine, 0 to 1 (founder, 2026-12-30: like molten metal). */
export const SHINE = 0.95;

/** Most touches on the water at once. */
export const TOUCHES = 14;

/** Reads the picture of the ice: the field, its snow, how far the bank is, how high the land is. */
const ICE_AT = /* glsl */ `
uniform sampler2D uIce;
uniform vec4 uIb;
vec4 iceAt(vec2 p) { return texture2D(uIce, vec2((p.x - uIb.x) / uIb.z, (uIb.y - p.y) / uIb.w)); }
`;

/** How high the ice stands: thin at its lip, a blanket of snow on its back, a drift where it meets the bank. */
const ICE_UP = /* glsl */ `
float iceUp(vec2 p) {
  vec4 i = iceAt(p);
  float n = texture2D(uNoise, p * .23).r, m = texture2D(uNoise, p * vec2(.9, 1.3)).g;
  return .003 + .010 * smoothstep(0., .05, i.r) + i.g * (.012 + .026 * n + .012 * m)
    + exp(-i.b * 7.5) * (.055 + .12 * n * n) * smoothstep(.02, .16, i.r);
}
`;

/** Bare ice: dark water under a dull mirror, a few pale cracks. */
const BARE = /* glsl */ `
uniform sampler2D uMirror;
uniform mat4 uProj;
float crack(vec2 p, float s, float w) {
  vec2 q = p * s + vec2(texture2D(uNoise, p * .31).r, texture2D(uNoise, p * .31 + .5).g) * 1.5;
  vec2 i = floor(q), f = fract(q);
  float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5);
    float d = length(g + o - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return 1. - smoothstep(0., w, b - a);
}
vec3 bareIce(vec3 lit, vec2 p, float thin, float lip, vec3 a, vec3 b, vec3 f) {
  vec4 c = uProj * vec4(vP.x, ${L}, vP.z, 1.);
  vec2 uv = c.xy / c.w;
  vec3 r = vec3(0.);
  for (int i = 0; i < 4; i++) {
    float k = float(i) - 1.5;
    r += textureLod(uMirror, clamp(uv + vec2(k * .004 + (f.r - .5) * .012, k * .012 + (f.g - .5) * .02), .002, .998), 2.5).rgb;
  }
  r *= .25;
  vec3 ice = mix(mix(vec3(.235, .225, .440), vec3(.46, .62, .76), uDay),
    r * mix(vec3(.80, .86, 1.12), vec3(1.), uDay), mix(.55, .34, thin));
  ice = mix(ice, lit, .16 * thin);
  ice += mix(vec3(.115, .105, .175), vec3(.13, .13, .12), uDay) * lip;
  float cr = crack(p, 2.1, .030) * .5 + crack(p + 3., 5.3, .035) * .22;
  return mix(ice, mix(vec3(.62, .58, .82), vec3(.90, .96, 1.), uDay),
    cr * (.35 + .6 * b.r) * .75 + .14 * smoothstep(.45, .8, a.g));
}
`;

const SNOW_ON = "smoothstep(.40, .60, cover + (b.g - .5) * .30 + (f.g - .5) * .14)";
const DARK = "mix(vec3(.030, .034, .070), vec3(.10, .16, .24), uDay)";

/** The shelf along the banks. */
export const iceFrag = (steps: number) =>
  landFrag(steps, {
    head: ICE_AT + ICE_UP + BARE,
    start: `vec4 I = iceAt(vP.xz);
  if (I.r < -.01) discard;
  float cover = I.g;`,
    normal: `vec2 near4 = vec2(.024, 0.);
  vec3 N = normalize(vec3(
    (iceUp(vP.xz - near4.xy) - iceUp(vP.xz + near4.xy)) / (2. * near4.x), 1.,
    (iceUp(vP.xz - near4.yx) - iceUp(vP.xz + near4.yx)) / (2. * near4.x)));`,
    open: "open = mix(open, 1.15, .35);",
    snow: `float snow = ${SNOW_ON};`,
    body: DARK,
    /* it ends in a broken line at the water, and in nothing where the bank comes up through it */
    end: `vec3 lit = finish(col);
  vec3 ice = bareIce(lit, vP.xz, smoothstep(.0, .11, I.r), smoothstep(.035, .0, I.r), a, b, f);
  float al = smoothstep(.000, .012, I.r + (b.b - .5) * .035)
    * smoothstep(-.012, .030, (vP.y - ${L}) - I.a + (f.g - .5) * .02);
  gl_FragColor = vec4(mix(ice, lit, snow), al * uLake);`,
  });

export const ICE_VERT = /* glsl */ `
varying vec3 vP;
uniform sampler2D uNoise;
${ICE_AT}${ICE_UP}
void main() {
  vP = vec3(position.x, ${L} + iceUp(position.xz), position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;

/** The loose pieces, all in one mesh (lake.ts, pieceMesh). A plate is thin gray-blue glass with frost lying on it in
 *  patches, and a fine bright rim where it broke. Its side shows the thickness of the sheet: pale where the light comes through
 *  the top of it, dark and wet at the water. Under the water a ledge goes on a little way, green-blue and fading. */
export const pieceFrag = (steps: number) =>
  landFrag(steps, {
    head: BARE + "varying vec4 vQ;",
    start: `if (vQ.w > 1.5) {
    float deep = smoothstep(0., .22, vQ.z);
    gl_FragColor = vec4(mix(vec3(.21, .20, .39), vec3(.47, .64, .76), uDay), .42 * deep * uLake);
    return;
  }
  float patchy = texture2D(uNoise, vQ.xy * 1.3).r - .5, fine = texture2D(uNoise, vQ.xy * 6.).g - .5;
  float cover = smoothstep(.006, .040, vQ.z + patchy * .05 + fine * .014) * smoothstep(-.20, .06, patchy + fine * .5);`,
    normal: `vec2 near4 = vec2(.02, 0.);
  vec3 N = normalize(vec3(
    texture2D(uNoise, (vQ.xy - near4.xy) * 2.1).r - texture2D(uNoise, (vQ.xy + near4.xy) * 2.1).r, .55,
    texture2D(uNoise, (vQ.xy - near4.yx) * 2.1).r - texture2D(uNoise, (vQ.xy + near4.yx) * 2.1).r));`,
    /* out on the water nothing shades a piece from the sky */
    open: "open = 1.15;",
    /* frost thins out toward its edge, as it does on glass */
    snow: "float snow = smoothstep(.12, .92, cover + (b.g - .5) * .30 + (f.g - .5) * .14);",
    sun: "sun = max(sun, .055);",
    body: DARK,
    end: `vec3 lit = finish(col);
  vec3 top = mix(bareIce(lit, vQ.xy, .8, smoothstep(.012, .0, vQ.z) * .8, a, b, f), lit, snow * .88);
  // the frost along a break: a thin bright rim, broken here and there
  top = mix(top, lit * 1.06, smoothstep(.010, .003, vQ.z) * smoothstep(-.22, .10, fine) * .85);
  float high = clamp((vP.y - ${L}) / .02, 0., 1.);
  vec3 side = mix(mix(vec3(.17, .16, .32), vec3(.42, .42, .66), high), mix(vec3(.36, .52, .65), vec3(.72, .85, .93), high), uDay);
  side *= .88 + .24 * f.g;
  gl_FragColor = vec4(mix(side, top, step(.5, vQ.w)), uLake);`,
  });

/** Each piece drifts and turns by itself (uPieces: x, z, turn and size, one dot a piece) and rides the waves. The ledge
 *  lies still at the water. */
export const PIECE_VERT = /* glsl */ `
attribute float id;
attribute vec4 q;
varying vec3 vP;
varying vec4 vQ;
uniform sampler2D uPieces, uWave;
uniform vec4 uBox;
uniform float uCount, uTime;
float up(vec2 p) { return texture2D(uWave, vec2((p.x - uBox.x) / uBox.z, (uBox.y - p.y) / uBox.w)).r; }
void main() {
  vQ = q;
  vec4 s = texture2D(uPieces, vec2((id + .5) / uCount, .5));
  float c = cos(s.z), n = sin(s.z), r = s.w;
  vec3 p = vec3(position.x * c + position.z * n, position.y, position.z * c - position.x * n);
  float w = up(s.xy + vec2(-r, 0.)), e = up(s.xy + vec2(r, 0.)), a = up(s.xy + vec2(0., -r)), b = up(s.xy + vec2(0., r));
  // a wide plate lies steadier than a crumb
  float light = .12 / (.12 + r);
  vec2 tilt = clamp(vec2(e - w, b - a) * .5, -.12, .12) * light
    + .010 * light * vec2(cos(uTime * .7 + id * 2.), sin(uTime * .8 + id * 3.));
  float ride = p.x * tilt.x + p.z * tilt.y + (w + e + a + b) * .04 + .0015 * sin(uTime + id);
  vP = vec3(s.x + p.x, ${L} + (q.w > 1.5 ? .0025 : p.y + ride), s.y + p.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;

export const FLAT_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Open water: the valley upside down in it (uMirror), broken by the waves and a breath of wind. */
export const waterFrag = (n: number) =>
  COMMON +
  /* glsl */ `
varying vec3 vP;
uniform sampler2D uMirror, uWave;
uniform mat4 uProj;
uniform vec4 uBox, uWord;
uniform float uLake;
${ICE_AT}
float wave(vec2 q) { return texture2D(uWave, q).r; }
void main() {
  vec3 V = vP - uCam;
  float d = length(V);
  V /= d;
  vec2 q = vec2((vP.x - uBox.x) / uBox.z, (uBox.y - vP.z) / uBox.w), e = vec2(1. / ${n}., 0.);
  float inb = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.)
    * smoothstep(0., .05, q.x) * smoothstep(1., .95, q.x) * smoothstep(1., .9, q.y);
  vec2 g = vec2(wave(q + e.xy) - wave(q - e.xy), wave(q - e.yx) - wave(q + e.yx)) * inb * ${((8 * n) / 560).toFixed(3)};
  g /= 1. + length(g) * 2.6;
  vec2 o = vec2(.004, 0.);
  vec2 p1 = vP.xz * vec2(.35, .9) + uTime * vec2(.012, .02), p2 = vP.xz * vec2(1.3, 2.4) - uTime * vec2(.03, .016);
  vec2 air = vec2(texture2D(uNoise, p1 + o.xy).r - texture2D(uNoise, p1 - o.xy).r,
      texture2D(uNoise, p1 + o.yx).r - texture2D(uNoise, p1 - o.yx).r) * .30
    + vec2(texture2D(uNoise, p2 + o.xy).g - texture2D(uNoise, p2 - o.xy).g,
      texture2D(uNoise, p2 + o.yx).g - texture2D(uNoise, p2 - o.yx).g) * .10;
  float wind = smoothstep(.42, .66, texture2D(uNoise, vP.xz * vec2(.05, .16) + uTime * vec2(.006, .003)).r);
  vec2 n = g + air * mix(.10, .8, wind);
  vec4 c = uProj * vec4(vP, 1.);
  vec2 uv = c.xy / c.w + vec2(n.x, -n.y) * mix(.12, .05, smoothstep(1., 7., d));
  vec3 r = textureLod(uMirror, clamp(uv, .002, .998), 0.).rgb;
  vec3 N = normalize(vec3(-n.x * 1.6, 1., -n.y * 1.6));
  float F = .04 + .96 * pow(1. - max(dot(-V, N), 0.), 4.);
  vec3 deep = mix(vec3(.040, .040, .105), vec3(.13, .29, .44), uDay);
  vec3 col = mix(deep, r * mix(.92, .97, uDay), mix(.52, 1., clamp(F * 1.5, 0., 1.)));
  // the shelf goes on under the water, green-blue and paler toward its lip, with a thin shade right under it
  float lip = iceAt(vP.xz).r + (texture2D(uNoise, vP.xz * 1.7).r - .5) * .06;
  col = mix(col, mix(vec3(.21, .20, .39), vec3(.50, .65, .78), uDay), .40 * smoothstep(-.20, -.01, lip));
  col *= 1. - .16 * smoothstep(-.022, .0, lip);
  // the low sun runs along the rings
  vec3 H = normalize(normalize(vec3(-.86, .26, -.50)) - V);
  col += mix(vec3(1., .55, .28), vec3(1.), uDay) * pow(max(dot(N, H), 0.), 260.) * .5;
  col += mix(vec3(.74, .40, .34), vec3(.5), uDay) * clamp((n.x * .9 - n.y * .7) * inb, -.14, .42) * .80;
  // the lit letters shine on the water in front of them, more where it is ruffled
  vec2 by = vec2(max(abs(vP.x - uWord.x) - uWord.z, 0.) * 1.6, vP.z - uWord.y);
  by.y *= by.y < 0. ? 12. : 1.;
  col += vec3(1., .58, .20) * uWord.w * ${SHINE.toFixed(2)} * exp(-dot(by, by) * 1.6)
    * (mix(.26, .12, uDay) + 2.6 * min(length(n), .2));
  // far off it takes the color of the sky right above it, so no line shows where they meet
  col = mix(col, finish(skyBase(normalize(vec3(V.x, .012, V.z)))), smoothstep(11., 27., d));
  gl_FragColor = vec4(col, uLake);
}
`;

/** One step of the waves, for every square at once: how high the water is now (r) and was before (g). Where
 *  there is ice or land it cannot rise, so a ring that meets it comes back. */
export const waveFrag = (n: number) => /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uWas;
uniform vec4 uBox, uDrops[${TOUCHES}];
uniform int uDropped;
uniform float uCalm;
${ICE_AT}
bool wall(vec2 q) {
  vec4 i = iceAt(vec2(uBox.x + q.x * uBox.z, uBox.y - q.y * uBox.w));
  return i.r > 0. || i.a > 0.;
}
float now(vec2 q) {
  float h = texture2D(uWas, q).r;
  for (int i = 0; i < ${TOUCHES}; i++) {
    if (i >= uDropped) break;
    vec2 d = (q - uDrops[i].xy) * ${n}.;
    h += uDrops[i].w * exp(-dot(d, d) / (uDrops[i].z * uDrops[i].z));
  }
  return h;
}
void main() {
  if (wall(vUv)) { gl_FragColor = vec4(0.); return; }
  vec2 e = vec2(1. / ${n}., 0.);
  float c = now(vUv), was = texture2D(uWas, vUv).g, sum = 0.;
  sum += wall(vUv + e.xy) ? c : now(vUv + e.xy);
  sum += wall(vUv - e.xy) ? c : now(vUv - e.xy);
  sum += wall(vUv + e.yx) ? c : now(vUv + e.yx);
  sum += wall(vUv - e.yx) ? c : now(vUv - e.yx);
  // coming to rest (../calm.ts), the waves die down within a second
  gl_FragColor = vec4(c + (c - was) * .991 + (sum * .25 - c) * ${(0.5 * (n / 560) ** 2).toFixed(4)}, c, 0., 1.) * (1. - .035 * uCalm);
}
`;

export const SCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;

/** What stands taller than the small letters, the k and the fox's ears, fades out toward its top in the
 *  reflection, so the water is clear where the footer's last lines lie. `vUp`: how high above the water, in the
 *  logo's units. */
const UP = `vUp = (w.y - ${L}) / length(modelMatrix[0].xyz);`;
/** The word is drawn by itself over the finished picture (scene.ts), so what is still under the water is left out. */
const DRY = `if (vP.y < ${L}) discard;`;
const FADE = /* glsl */ `
varying float vUp;
float stands() { return uCam.y < ${L} ? 1. - smoothstep(88., 130., vUp) : 1.; }
`;

/** The solid letters, hot all through like molten metal (founder, 2026-12-30: "the letters themselves to glow like
 *  lava ... the same color as our CTA", in place of a light line down each stroke): the button yellow over the
 *  whole face, with slow swells of heat flowing through it, and a deeper orange on the sides. `fox` is
 *  his head, a solid that does not shine and throws his shadow on the letter behind him. */
export const LETTER_VERT = /* glsl */ `
varying vec3 vN, vP, vL;
varying float vUp;
varying vec2 vOn;
uniform float uAt;
uniform vec4 uSheet;
void main() {
  vL = position;
  vec4 w = modelMatrix * vec4(position, 1.);
  ${UP}
  vOn = (position.xy + vec2(uAt, 0.) - uSheet.xy) / uSheet.zw;
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const letterFrag = (part: "letter" | "behind the fox" | "fox") => /* glsl */ `
precision highp float;
varying vec3 vN, vP, vL;
uniform vec3 uCam, uInk;
uniform float uDay, uTime;
uniform vec4 uWord;
uniform sampler2D uNoise, uShadow, uStrokes;
varying vec2 vOn;
${FADE}
void main() {
  ${DRY}
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  vec3 key = normalize(vec3(-.62, .62, .50)), sun = normalize(vec3(-.86, .30, -.36));
  float gr = texture2D(uNoise, vL.xy * .013 + vL.z * .02).b - .5, high = vP.y - ${L};
  float front = smoothstep(.2, .95, N.z);
  vec3 shade = mix(vec3(.50, .30, .44), vec3(.62, .60, .72), uDay);
  float l = .30 + .62 * front + .52 * max(dot(N, key), 0.) * (1. - front * .55) - .16 * (.5 - N.y * .5);
  vec3 c = uInk * mix(shade, vec3(1.06, 1.02, .98), clamp(l, 0., 1.12)) * (1. + gr * .05);
  float rim = pow(1. - max(dot(N, V), 0.), 2.2) * max(dot(N, sun), 0.);
  c = mix(c, vec3(1., .80, .50), clamp(rim * 1.3 + max(dot(N, sun), 0.) * .34 * (1. - front), 0., .75));
  // what stands low is darker, takes a little of the water's color, and is wet at its foot
  c = mix(c, c * vec3(.70, .60, .80), (1. - smoothstep(0., .34, high)) * .55);
  c *= 1. - (1. - smoothstep(.015, .05, high + gr * .03)) * .22;
  ${
    part === "fox"
      ? ""
      : `float side = smoothstep(-23., 23., vL.z);
  // the main button's own yellow (brand-buttons.css), by day and at dusk
  vec3 cta = mix(vec3(.976, .710, .282), vec3(.910, .557, .102), uDay);
  // hottest inside, a deeper orange where the metal meets the air: a broad, even change, never a line
  float body = smoothstep(.26, .74, texture2D(uStrokes, vOn).r);
  vec3 glass = mix(cta * vec3(1., .74, .42), cta, body);
  // slow swells of heat that flow along the word, smooth as liquid
  vec2 at = vOn * vec2(9., 3.);
  at += .8 * vec2(sin(at.y * 1.7 + uTime * .23), sin(at.x * 1.1 - uTime * .19));
  float heat = .5 + .5 * sin(at.x * 1.3 - uTime * .30) * cos(at.y * 1.6 + uTime * .17);
  glass = mix(glass, mix(cta, vec3(1., .93, .62), .72), heat * heat * (.25 + .75 * body));
  // the sides and the rounded edge are the same heat seen from beside: deeper, never dark
  glass = mix(mix(vec3(.80, .29, .03), vec3(.98, .54, .11), side * side), glass, front);
  c = mix(c, glass, uWord.w * .97);`
  }
  ${
    part === "behind the fox"
      ? `vec2 s = vec2((vL.x + 1.5) / 140. + .10, (vL.y + 18.) / 140. + .03);
  if (vL.x > -8. && vL.x < 118. && vL.z > 20.) c *= 1. - .30 * texture2D(uShadow, s).r;`
      : ""
  }
  ${
    part === "fox"
      ? ""
      : `// a little snow rests where the top is flat
  float rest = smoothstep(.80, .93, N.y + gr * .22);
  c = mix(c, mix(vec3(.93, .83, .90), vec3(1.), uDay) * (.62 + .5 * max(dot(N, key), 0.)), rest * (1. - .55 * uWord.w));`
  }
  gl_FragColor = vec4(c, stands());
}
`;

/** The very little light that leaves a letter's edge: it hugs each stroke and is gone within a stroke's half.
 *  There is no cloud of light behind the word (founder, 2026-12-28: "not like a backlight behind everything"). */
export const EDGE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vP;
uniform sampler2D uStrokes;
uniform float uDay;
uniform vec4 uWord;
void main() {
  ${DRY}
  float g = smoothstep(0., .55, texture2D(uStrokes, vUv).g);
  float a = g * g * uWord.w * mix(.80, .62, uDay) * ${SHINE.toFixed(2)};
  gl_FragColor = vec4(mix(vec3(1., .66, .26), vec3(1., .80, .42), uDay) * a, a * mix(.40, .85, uDay));
}
`;

/** The fox's face: the logo's own drawing, laid on untouched. */
export const FACE_FRAG = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec2 vUv;
uniform sampler2D uFace;
uniform vec3 uCam;
${FADE}
void main() {
  ${DRY}
  vec4 c = texture2D(uFace, vUv);
  if (c.a < .02) discard;
  vec3 k = c.rgb / max(c.a, .001);
  k = mix(k, k * vec3(.82, .76, .90), (1. - smoothstep(0., .30, vP.y - ${L})) * .45);
  gl_FragColor = vec4(k, c.a * stands());
}
`;
export const FACE_VERT = /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
varying float vUp;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  ${UP}
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

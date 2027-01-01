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
  vec3 day = mix(vec3(.62, .80, .98), vec3(.10, .29, .70), smoothstep(-.02, .62, d.y));
  day += vec3(1., .66, .34) * (pow(g, 4.) * .42 + pow(g, 60.) * .6);
  return mix(dusk, day, uDay);
}
vec3 finish(vec3 c) {
  c *= mix(.74, .90, uDay);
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

/** `steps`: how many times each line of sight stops in the mist, a multiple of 4. */
export const landFrag = (steps: number, on: Cover = {}) =>
  COMMON +
  /* glsl */ `
varying vec3 vP;
uniform sampler2D uLand, uOpen;
// 0 everywhere on the site; 1 over the footer's lake, where the mist has lifted and snow lies to the water
uniform float uLake;
// the footer's lit letters: the middle of the word (x, z), half its width, how brightly they shine (0 elsewhere)
uniform vec4 uWord;
// the village (village/): where our cabin stands (x, z), and how far the mist has lifted round it, 0 on most pages
uniform vec3 uVillage;
vec3 around(vec3 p, vec3 w, float s) {
  return texture2D(uNoise, p.zy * s).rgb * w.x + texture2D(uNoise, p.xz * s).rgb * w.y
    + texture2D(uNoise, p.xy * s).rgb * w.z;
}
float thick(vec3 p) {
  vec2 w = vec2(uTime * .006, uTime * .0035), q = p.xz * .047;
  float a = texture2D(uNoise, q + w).r;
  float b = texture2D(uNoise, q * 2.7 - w * 1.7 + a * .09).g;
  float c = texture2D(uNoise, q * 7.3 + w * 2.6 + b * .05).r;
  float d = a * .62 + b * .28 + c * .13;
  float top = -.62 + (d - .5) * 1.75 + uDay * .16;
  float lifted = uVillage.z * smoothstep(3.4, 1.1, length((p.xz - uVillage.xy) * vec2(.55, .24)));
  return (1. - .9 * uLake) * (1. - .985 * lifted) * smoothstep(.0, .55, top - p.y) * smoothstep(.22, .62, d + .16);
}
${on.head ?? ""}
void main() {
  ${on.start ?? ""}
  vec2 uv = vec2((vP.x - (${LAND.x0}.)) / ${LAND.x1 - LAND.x0}., (-vP.z - (${LAND.y0}.)) / ${LAND.y1 - LAND.y0}.);
  vec3 L = texture2D(uLand, uv).rgb;
  float open = texture2D(uOpen, uv).r;
  ${on.open ?? ""}
  vec2 g = (L.xy - .5) * 2.;
  ${on.normal ?? "vec3 N = normalize(vec3(-g.x, sqrt(max(.02, 1. - dot(g, g))), g.y));"}
  vec3 V = vP - uCam;
  float dist = length(V);
  V /= dist;
  float near = exp(-dist * .10);
  vec3 w = pow(abs(N), vec3(4.));
  w /= w.x + w.y + w.z;
  vec3 a = around(vP, w, .33), b = around(vP * vec3(1., 2.6, 1.), w, 1.25), f = around(vP, w, 5.1);

  // rock stays rock right up to the eye: small bumps out of the noise
  vec2 e = vec2(.004, 0.);
  vec3 bump = vec3(
    texture2D(uNoise, vP.zy * 1.25 + e.xy).b,
    texture2D(uNoise, vP.xz * 1.25 + e.xy).b,
    texture2D(uNoise, vP.xy * 1.25 + e.yx).b) - b.b;
  vec3 Nr = normalize(N + (bump * 1.1 + (f - .5) * .55 * near + (b - .5) * .55) * (.45 + .55 * near));

  // snow lies where the ground is flat enough, a little lower on a fresh winter day
  float lie = N.y + (a.g - .5) * .42 + (b.g - .5) * .34 + (f.b - .5) * .20 + vP.y * .022 + uDay * .10;
  lie += uLake * .66 * (1. - smoothstep(.03, .10 + .55 * a.r * a.r + .20 * (b.g - .3), vP.y - (${LEVEL})));
  ${on.snow ?? "float snow = smoothstep(.66, .715 + .03 * (1. - near), lie);"}
  float layer = b.r * .6 + texture2D(uNoise, vec2(vP.y * .9 + a.r * .35, .3)).g * .5;
  vec3 rock = mix(vec3(.010, .009, .018), vec3(.066, .062, .084), smoothstep(.25, .85, layer)) * (.65 + .7 * f.g);
  rock = mix(rock, rock * 2.2 + vec3(.085, .095, .115), uDay);
  vec3 white = mix(vec3(.72, .74, .90) * (.86 + .22 * a.g), vec3(.93, .95, .98), uDay);
  vec3 body = mix(${on.body ?? "rock"}, white, snow);
  vec3 Ns = normalize(mix(Nr, N + (a - .5) * .18, snow));

  // clouds nobody sees pass over, and their shadows cross the slopes
  float cloud = smoothstep(.36, .62, texture2D(uNoise, vP.xz * .013 + vec2(uTime * .0045, -uTime * .002)).r);
  float sun = max(dot(Ns, SUN), 0.) * L.z * mix(.35, 1., cloud);
  ${on.sun ?? ""}
  vec3 sunC = mix(vec3(5.6, 2.05, .70) * uBreath, vec3(3.5, 2.55, 1.65), uDay);
  vec3 skyC = mix(vec3(.205, .205, .43), vec3(.40, .58, .98), uDay);
  vec3 back = mix(vec3(.20, .10, .11), vec3(.24, .28, .36), uDay);
  vec3 col = body * (sunC * sun + skyC * open * (.55 + .45 * Ns.y)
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
  float air = 1. - exp(-max(dist - mix(2., 1., uDay), 0.) * mix(.026, .034, uDay));
  vec3 haze = mix(mix(vec3(.17, .13, .25), vec3(.46, .63, .92), uDay), sky, smoothstep(3., 24., dist));
  col = mix(col, haze, air * .95);

  // the mist lies low: only the part of the line of sight inside it is walked
  float t0 = uCam.y > .48 ? (uCam.y - .48) / max(-V.y, .0005) : 0., t1 = dist;
  if (vP.y < .56 && t1 > t0) {
    t0 = max(t0, t1 - 9.);
    // over the lake only a tenth of it is left, and a few steps give the same picture
    float stops = floor(mix(${steps}., ${steps / 4}., uLake) + .5);
    float st = (t1 - t0) / stops, j = .5 + (grain(gl_FragCoord.xy) - .5) * .55, T = 1.;
    for (int i = 0; i < ${steps}; i++) {
      if (float(i) >= stops) break;
      vec3 p = uCam + V * (t0 + st * (float(i) + j));
      T *= exp(-thick(p) * st * 1.35 * smoothstep(.5, 2.6, length(p - uCam)));
    }
    vec3 m = mix(vec3(.165, .145, .29), vec3(.72, .83, .99), uDay);
    m += sunC * mix(.022, .040, uDay) * (.5 + 1.8 * pow(max(dot(V, SUN), 0.), 2.));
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
  float wisp = smoothstep(.46, .82, a * .62 + b * .5) * smoothstep(.01, .10, d.y) * (1. - smoothstep(.25, .62, d.y));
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

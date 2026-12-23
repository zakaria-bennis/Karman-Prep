/*
 * The sky over the lake: its colour, thin high cloud by day, stars, and the northern lights.
 *
 * The lights are worked out the way they stand in the real sky: curtains on a map of the ground, seen from
 * the side, each glowing between about 100 and 300 kilometres up. A first small picture says where the
 * curtains are along every direction (LINES); a second adds up what an eye would see at each height
 * (AURORA). Both are smooth, so they are small, and the sky and the lake read the finished one.
 */
import { COMMON } from "./paint";

export const SCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;

/** Directions run across (2.4 radians), distance up: 2.2 to 9 hundred kilometres. */
export const LINES_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uNoise;
uniform vec4 uFold[4];
const float STEP = 6.8 / 64.;
vec2 warp(vec2 p) {
  vec2 a = texture2D(uNoise, p * .034 + uFold[0].xy).rg - .5;
  vec2 b = texture2D(uNoise, p * .085 + uFold[0].zw).gr - .5;
  vec2 c = texture2D(uNoise, p * .21 + uFold[3].xy).rg - .5;
  return p + vec2(a.x * 2.6 + b.x * 2.0 + c.x * .75, a.y * 3.0 + b.y * 1.9 + c.y * .62);
}
void main() {
  float az = (vUv.x - .5) * 2.4, r = 2.2 + vUv.y * 6.8;
  vec2 dir = vec2(sin(az), -cos(az));
  vec2 q0 = warp(dir * (r - STEP * .5)), q1 = warp(dir * (r + STEP * .5)), q = (q0 + q1) * .5;
  float total = 0., tall = 0., rose = 0.;
  for (int k = 0; k < 3; k++) {
    float fk = float(k), line = -(2.9 + fk * 1.1);
    /* each lies at its own slant, so one end stands nearer and taller */
    float slant = .34 - .30 * fk;
    float s0 = q0.y - line + q0.x * slant, s1 = q1.y - line + q1.x * slant, s = (s0 + s1) * .5;
    /* a thin sheet, never thinner than this step: sharp on its lower side, soft behind */
    float w = .055 + .05 * fk, wide = sqrt(w * w + .30 * (s1 - s0) * (s1 - s0));
    float sheet = w / wide * exp(-s * s / (wide * wide)) + .10 * exp(-s * s / .30);
    float x = q.x + fk * 3.7;
    float broad = texture2D(uNoise, vec2(x * .045, .13 + fk * .31) + uFold[1].xy).r;
    float mid = texture2D(uNoise, vec2(x * .16, .57 + fk * .23) + uFold[1].zw).g;
    float fine = texture2D(uNoise, vec2(x * .42, .81 + fk * .17) + uFold[2].xy).g;
    float hair = texture2D(uNoise, vec2(x * 1.05, .37 + fk * .29) + uFold[2].zw).b;
    float much = smoothstep(.26, .66, broad) * (.35 + .9 * mid) * (.45 + .75 * fine * fine * 1.6) * (.72 + .56 * hair);
    much *= 1. - .22 * fk;
    total += sheet * much;
    tall += sheet * much * (.30 + 1.0 * mid * (.55 + .8 * fine));
    rose += sheet * much * smoothstep(.45, .85, mid * .6 + broad * .4);
  }
  gl_FragColor = vec4(total, tall, rose, 1.);
}
`;

export const auroraFrag = (steps: number) => /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uLines;
void main() {
  float up = tan(max(vUv.y, .002) * 1.05);
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${steps}; i++) {
    float v = (float(i) + .5) / ${steps}., r = 2.2 + v * 6.8;
    vec3 l = texture2D(uLines, vec2(vUv.x, v)).rgb;
    float h = r * up * (1. + r * .012);
    float tall = l.g / max(l.r, 1e-4);
    float foot = smoothstep(.86, 1.10, h), rise = max(h - 1.04, 0.);
    float body = foot * (exp(-rise / (.16 + .30 * tall)) * .72 + exp(-rise / (.55 + 1.1 * tall)) * .34);
    float top = foot * exp(-rise / (.9 + 1.3 * tall)) * smoothstep(.35, 1.35, rise);
    vec3 c = mix(vec3(.13, 1., .42), vec3(.26, .95, .62), smoothstep(.1, 1., rise)) * body;
    c += vec3(.50, .10, .34) * top * (.10 + .55 * l.b / max(l.r, 1e-4));
    c += vec3(.55, .16, .34) * smoothstep(.84, .95, h) * smoothstep(1.10, .98, h) * l.b * .16;
    sum += l.r * c * exp(-(r - 2.2) * .10);
  }
  sum *= ${(6.8 * 2.3).toFixed(3)} / ${steps}. * smoothstep(1., .72, vUv.y);
  gl_FragColor = vec4(sum, 1.);
}
`;

export const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
  gl_Position = vec4(p.xy, p.w * .99999, p.w);
}
`;

export const SKY_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vD;
void main() {
  vec3 d = normalize(vD), c = skyBase(d);
  vec2 q = d.xz / (max(d.y, .0) + .16);
  vec4 a = texture2D(uNoise, q * vec2(.045, .10) + uDrift[1].xy);
  vec4 b = texture2D(uNoise, q * vec2(.13, .36) + uDrift[1].zw + a.rg * .12);
  vec4 e = texture2D(uNoise, q * vec2(.42, 1.1) + uDrift[2].xy + b.rg * .10);
  float veil = smoothstep(.44, .92, a.r * .60 + b.r * .28 + e.g * .20) * smoothstep(.02, .16, d.y);
  vec3 lit = mix(vec3(1.02, .90, .80), vec3(.95, .96, 1.), smoothstep(.05, .4, d.y));
  c = mix(c, lit, veil * .62 * uDay);
  if (uDay < .995) {
    float az = atan(d.x, -d.z), el = asin(clamp(d.y, 0., 1.));
    vec3 lights = texture2D(uAurora, vec2(.5 + az / 2.4, el / 1.05)).rgb;
    c += lights * (1. - uDay) * (1. - uDay);
    c *= 1. - veil * .25 * (1. - uDay);
  }
  gl_FragColor = give(c, 1.);
}
`;

export const STAR_VERT = /* glsl */ `
attribute vec2 star; // how bright, and a number of its own
uniform float uTime, uDay, uPx, uMirror;
varying float vA;
varying vec3 vC;
void main() {
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
  gl_Position = vec4(p.xy, p.w * .9999, p.w);
  float low = smoothstep(.03, .30, position.y);
  float live = .84 + .16 * sin(uTime * (.5 + star.y) + star.y * 90.);
  float size = uPx * (.0011 + .0016 * star.x);
  gl_PointSize = max(size, 1.6) + 1.;
  vA = (.10 + .95 * star.x) * low * live * (1. - uDay) * (1. - uDay) * min(1., size / 1.2 + .35);
  vC = mix(vec3(1., .86, .70), vec3(.74, .85, 1.), smoothstep(.15, .7, fract(star.y * 17.)));
}
`;

export const STAR_FRAG = /* glsl */ `
precision highp float;
varying float vA;
varying vec3 vC;
uniform float uMirror;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = exp(-r * r * 3.6) * vA;
  gl_FragColor = uMirror > .5 ? vec4(vC * a * .16, 1.) : vec4(vC * a, 1.);
}
`;

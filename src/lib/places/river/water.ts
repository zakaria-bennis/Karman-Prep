/*
 * The river: clear green water over gravel, holding the walls and the sky on its face. The ripples are
 * carried downstream along the winding river itself, faster in the middle than at the edges, and break white
 * only where the bed is shallow and steep (bed.webp, from scripts/dev/river-bake.py).
 *
 * The far side of each ripple's pull is hidden by carrying two copies half a turn apart and always showing
 * the one that has been pulled least, so the water can flow for hours without stretching.
 */
import { COMMON } from "./shader";

export const WATER_VERT = /* glsl */ `
uniform float uAhead;
varying vec3 vP;
varying float vU;
attribute float across;
void main() {
  vP = vec3(position.x, -position.z + uAhead, 0.);
  vU = across;
  gl_Position = projectionMatrix * viewMatrix * vec4(position.x, position.y, position.z - uAhead, 1.);
}
`;

export const WATER_FRAG =
  COMMON +
  /* glsl */ `
varying vec3 vP;
varying float vU;
uniform sampler2D uBed, uRiver, uRipple, uStones, uMirror;
uniform vec2 uSize;
uniform vec4 uFlow;     // how far the fine, middle and broad ripples have been carried (0 to 1), and the pull
void main() {
  float s = vP.y;
  vec2 at = vec2(vU / 10. + .5, s / 128.);
  vec4 bed = texture2D(uBed, at);        // depth, white, sun by day, sun at dusk
  vec2 glow = texture2D(uRiver, at).rg;  // sky, thrown light
  glow *= glow;
  float depth = 1. - bed.r * 1.5;        // of the water, in units
  if (depth < -.25) discard;
  vec3 V = vP - uEye;
  float dist = length(V);
  V /= dist;

  // ripples: along the river, at the river's own pace
  float white = bed.g;
  float speed = .35 + .65 * smoothstep(-.05, .45, depth) + white * .5;
  float p0 = uFlow.w, p1 = fract(uFlow.w + .5);
  float mix1 = abs(p0 * 2. - 1.);
  vec2 q = vec2(vU, s);
  float pull = speed * 1.7;
  vec4 a0 = texture2D(uRipple, vec2(q.x * .42, (q.y - (p0 - .5) * pull) * 40. / 128.));
  vec4 a1 = texture2D(uRipple, vec2(q.x * .42 + .43, (q.y - (p1 - .5) * pull) * 40. / 128. + .31));
  vec4 a = mix(a0, a1, mix1) - .5;
  vec4 b = texture2D(uRipple, vec2(q.x * .19 + .2, q.y * 17. / 128. - uFlow.y)) - .5;
  vec4 c = texture2D(uRipple, vec2(q.x * .95, q.y * 97. / 128. - uFlow.x)) - .5;
  float fine = exp(-dist * .06);
  float lively = .32 + .5 * smoothstep(.35, .62, texture2D(uNoise, vec2(q.x * .05, s * 7. / 128. - uFlow.z)).r) + white * 1.7;
  vec2 n = (a.xy * 1.0 + a.zw * .6 * fine + b.xy * .9 + c.zw * .55 * fine) * lively * .55;
  vec3 N = normalize(vec3(n.x, n.y, 1.));

  // what lies under it: gravel, bent by the ripples, greener with depth
  float look = max(-V.z, .10);
  float deep = max(depth, 0.);
  vec2 bent = n * min(deep, .5) * .9 + V.xy / look * min(deep, .8) * .35;
  vec4 st = texture2D(uStones, (vec2(vP.x, s) + bent) * .5);
  vec4 big = texture2D(uNoise, vec2((vU + bent.x) * .22, (s + bent.y) * 19. / 128.));
  vec3 floor_ = mix(vec3(.17, .165, .135), vec3(.56, .53, .45), st.a * .6 + big.g * .5) * (.45 + .6 * st.b);
  floor_ = mix(floor_, vec3(.13, .15, .07), smoothstep(.5, .7, big.r) * .5);
  float net = abs(a.x + b.x * 1.2) + abs(a.w + b.y) * .8;
  float caustic = mix(1., .45 + 1.5 * pow(max(0., 1. - net * 2.6), 4.), smoothstep(.02, .2, deep) * exp(-deep * 1.2));
  float cloud = smoothstep(.34, .56, texture2D(uNoise, vec2(vP.x * .017 + uDrift.w, s * 2. / 128. - uDrift.z)).r);
  vec3 sun = mix(vec3(6., 2.2, .62) * bed.a, vec3(4.7, 4.0, 3.1) * bed.b * mix(.42, 1., cloud) * .86, uDay);
  vec3 soft = mix(vec3(.27, .29, .55), vec3(.55, .78, 1.05), uDay) * glow.r
    + mix(vec3(1.2, .44, .17), vec3(1.2, .85, .55), uDay) * glow.g + .02;
  float path = deep * (1. + .62 / max(sqrt(1. - (1. - look * look) * .56), .3));
  vec3 thin = exp(-vec3(3.4, .62, 1.02) * path * 1.55);
  vec3 body = mix(vec3(.010, .085, .080), vec3(.012, .150, .122), uDay) * (sun * .30 + soft);
  vec3 under = floor_ * (sun * caustic + soft) * thin + body * (1. - exp(-deep * 3.4));

  // what lies on it: the walls and the sky, drawn upside down beforehand (scene.ts)
  float f = .02 + .98 * pow(1. - max(dot(N, -V), 0.), 5.);
  f = min(f, .86) * mix(1., .86, uDay);
  vec2 uv = gl_FragCoord.xy / uSize;
  float reach = 1. / (1. + dist * .05);
  vec2 off = vec2(n.x * .16, -abs(n.y) * .30 + n.y * .12) * reach;
  vec3 m0 = texture2D(uMirror, uv + off, 1.).rgb, m1 = texture2D(uMirror, uv + off * 1.8 + vec2(0., .012), 2.).rgb,
    m2 = texture2D(uMirror, uv + off * .4 - vec2(0., .014), 2.).rgb;
  vec3 held = (m0 * m0 * .5 + m1 * m1 * .25 + m2 * m2 * .25) * 4.;
  vec3 col = mix(under, held, f);
  vec3 S = mix(SUN_DUSK, SUN_DAY, step(.5, uDay));
  float glint = pow(max(dot(normalize(vec3(n * 1.6, 1.)), normalize(S - V)), 0.), 260.);
  col += sun * glint * .9 * fine;

  // white water: torn and carried, thickest where the bed is shallow; a thin line laps the stones
  vec4 f0 = texture2D(uNoise, vec2(q.x * .55, (q.y - (p0 - .5) * pull * 1.3) * 34. / 128.));
  vec4 f1 = texture2D(uNoise, vec2(q.x * .55 + .37, (q.y - (p1 - .5) * pull * 1.3) * 34. / 128. + .6));
  vec4 fo = mix(f0, f1, mix1);
  float torn = fo.g * .55 + fo.b * .45;
  float fixed_ = texture2D(uNoise, vec2(q.x * .30, s * 23. / 128.)).g;
  float foam = smoothstep(1.02 - white * .74, 1.22 - white * .74, torn + fixed_ * .62 * step(.02, white) + (st.b - .5) * .06);
  float lap = smoothstep(.055, .0, depth + (torn - .5) * .07) * smoothstep(-.06, .0, depth) * .22;
  foam = clamp(foam * .85 + lap, 0., 1.);
  col = mix(col, (vec3(.80) * (.62 + .5 * torn)) * (sun * .62 + soft * 1.1), foam);
  gl_FragColor = seal(veil(col, vP, V, dist));
}
`;

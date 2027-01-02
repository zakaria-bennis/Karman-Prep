/*
 * How the village is lit. Everything outdoors is painted with the valley's own shader (../shader.ts), so it stands in
 * the same sun, the same air and the same mist as the land. The room has a lighter one: no weather indoors, and it
 * fills most of the screen once the camera is in. The light on every place (how much sky it sees, whether the sun
 * reaches it, how much lamplight falls on it) was worked out beforehand (scripts/dev/village/bake.py).
 */
import { BIRD_WING } from "../birds";
import { COMMON, LEVEL, landFrag } from "../shader";
import { STUFF, STUFF_HEAD } from "./stuff";

const LAMPLIGHT = "vec3 lampC = mix(vec3(7.0, 3.7, 1.55), vec3(3.0, 1.75, .86), uDay);";
/** From the valley's units to metres from the cabin's door (way.ts, DOOR and METRE). */
const METRES = "vec3 metres(vec3 p) { return (p - vec3(uVillage.x, -.98535, uVillage.y)) * 40.; }";

/** `WOODS`: one tree, standing in many places. */
export const THING_VERT = /* glsl */ `
attribute vec3 uvw;
attribute vec4 bake;
varying vec3 vP, vN, vU, vL, vB;
flat varying float vM;
#ifdef WOODS
attribute vec3 stand;
attribute vec2 grow;
uniform float uLake;
#endif
void main() {
  vU = uvw;
  vB = vec3(bake.xy * 1.25, bake.z * bake.z * 4.);
  vM = floor(bake.w * 255. + .5);
  vL = position;
  vN = normalize(normal);
#ifdef WOODS
  float c = cos(grow.y), s = sin(grow.y);
  mat3 turn = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
  vL = turn * position * grow.x + stand;
  vN = turn * vN;
  vU.z += grow.y * 3.;
#ifdef SLOPES
  // the footer's lake stands over those at the foot of the slopes
  if (uLake > .02 && stand.y < ${((LEVEL + 0.98535) * 40 - 0.5).toFixed(2)}) vL = stand;
#endif
#endif
  vec4 w = modelMatrix * vec4(vL, 1.);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const THING_HEAD = /* glsl */ `
varying vec3 vN, vU, vL, vB;
flat varying float vM;
${STUFF_HEAD}
`;

/** Houses, fences, trees and the outside of our cabin. */
export const thingFrag = (steps: number) =>
  landFrag(steps, {
    solid: true,
    head: THING_HEAD,
    normal: "vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;",
    snow: "float snow = (vM > 2.5 && vM < 3.5) || vM > 29.5 ? 1. : 0.;",
    sun: /* glsl */ `
  ${STUFF}
  body = t;
  // the lane lies on the land, so it has the land's own light
  float lane = step(29.5, vM);
  sun = max(dot(Ns, SUN), 0.) * mix(vB.y * max(L.z, .55 * uDay) * mix(.45, 1., cloud), falls * mix(.35, 1., cloud), lane);
  open = mix(vB.x * 1.12 + (snow > .5 ? 0. : .34), O.r, lane);
  // frost and blown snow catch in the seams
  if (vM < 2.5) body = mix(body, white * .8, .55 * smoothstep(.55, .95, N.y + (b.b - .5) * .5) * smoothstep(.35, .8, vB.x));
`,
    light: /* glsl */ `
  ${LAMPLIGHT}
  // the windows stay as bright in a full night (hour, ../shader.ts)
  col += body * lampC * vB.z * (snow > .5 ? .85 : 1.35) + glow * mix(1.35 + 12. * uDesk, .95, uDay);
  if (spec > 0.) {
    vec3 H = normalize(SUN - V);
    col += spec * (sunC * pow(max(dot(Ns, H), 0.), gloss) * vB.y * .6 + lampC * vB.z * .12
      + skyBase(reflect(V, Ns)) * (.04 + .5 * pow(1. - max(dot(-V, Ns), 0.), 4.)) * open);
  }
`,
  });

/** The room: lamplight, and what daylight comes in at the windows. */
export const ROOM_FRAG = /* glsl */ `
${COMMON}
varying vec3 vP;
${THING_HEAD}
void main() {
  vec3 V = normalize(vP - uCam), N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 Ns = N, white = mix(vec3(.75, .77, .92), vec3(.93, .95, .98), uDay);
  ${STUFF}
  vec3 sunC = mix(vec3(5.6, 2.05, .70) * uBreath, vec3(3.5, 2.55, 1.65), uDay), skyC = mix(vec3(.205, .205, .43), vec3(.40, .58, .98), uDay);
  ${LAMPLIGHT}
  // at the tutor page's desk the day fills the room with snow light, and at night there is only the lamp
  skyC = mix(skyC, mix(vec3(.05, .06, .13), vec3(4.6, 4.7, 4.9), uDay), uDesk);
  sunC *= 1. - uDesk * (1. - uDay);
  lampC *= 1. - .85 * uDesk * uDay;
  vec3 col = t * (sunC * max(dot(Ns, SUN), 0.) * vB.y * .7 + skyC * vB.x * (.55 + .45 * Ns.y));
  col += t * lampC * vec3(.90, 1.04, 1.30) * vB.z * 1.35 + glow * mix(1.35, .95 - .5 * uDesk, uDay);
  if (spec > 0.) {
    vec3 H = normalize(SUN - V);
    col += spec * (sunC * pow(max(dot(Ns, H), 0.), gloss) * vB.y * .6 + lampC * vB.z * .12);
  }
  gl_FragColor = vec4(finish(col) + (grain(gl_FragCoord.xy + 3.) - .5) / 255., 1.);
}
`;

/** The snow round the cabin: drifts, the lane with its ruts, and footprints to the door. */
export const GROUND_VERT = /* glsl */ `
attribute vec3 uvw;
attribute vec4 bake;
varying vec3 vP, vN, vB, vL;
varying float vK;
void main() {
  vL = position;
  vN = normalize(normal);
  vB = vec3(bake.xy * 1.25, bake.z * bake.z * 4.);
  vK = uvw.x;
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const groundFrag = (steps: number) =>
  landFrag(steps, {
    head: /* glsl */ `
varying vec3 vN, vB, vL;
varying float vK;
float pathx(float z) { z = max(z, 0.); return .02 + 1.5 * sin(z * .17) * (1. - exp(-z / 5.)) + .10 * z; }
// a line of footprints to the door: how deep each place is trodden
float tread(vec2 p) {
  if (p.y < .95 || p.y > 40. || abs(p.x - pathx(p.y)) > .6) return 0.;
  float s = .62, k = floor(p.y / s), d = 0.;
  for (float i = -1.; i <= 1.; i++) {
    float n = k + i, side = mod(n, 2.) * 2. - 1., z = (n + .5) * s;
    vec2 j = (fract(sin(vec2(n * 12.9, n * 78.2)) * 4375.) - .5) * vec2(.07, .10);
    vec2 q = p - vec2(pathx(z) + side * .135, z) - j;
    float a = -.255 * cos(z * .17) - side * .08;
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float w = .075 + .012 * sign(-q.y), e = length(vec2(q.x / w, q.y / .165));
    d = max(d, smoothstep(1.12, .78, e) * (.85 + .15 * smoothstep(.0, .06, abs(q.y - .03))));
    d -= .22 * smoothstep(.35, 0., abs(e - 1.28));
  }
  return d;
}
// the lane is the one in scripts/dev/village/floor.py
float lanex(float z) { return 11. + 9. * sin((z + 20.) * .0125) + 3. * sin(z * .041 + 1.) - .03 * z - 7. * smoothstep(10., 60., -z); }
float road(vec2 p) { return smoothstep(2.9, 2.2, abs(p.x - lanex(p.y))); }
float ruts(vec2 p) { return road(p) * smoothstep(.26, .08, abs(abs(p.x - lanex(p.y) + .12 * sin(p.y * .4)) - .82)); }
float lay(vec2 p) {
  return texture2D(uNoise, p * .031).r * .30 + texture2D(uNoise, p * .11 + .3).g * .10 + texture2D(uNoise, p * vec2(.55, .38)).r * .030
    + texture2D(uNoise, p * vec2(1.7, 1.1)).b * .011 - .085 * tread(p) - .05 * ruts(p);
}
`,
    normal: /* glsl */ `
  vec3 Nl = normalize(vec3(-g.x, sqrt(max(.02, 1. - dot(g, g))), g.y));
  vec2 ee = vec2(.022, 0.) * (1. + length(vP - uCam) * 14.);
  vec3 dN = vec3(lay(vL.xz - ee.xy) - lay(vL.xz + ee.xy), 0., lay(vL.xz - ee.yx) - lay(vL.xz + ee.yx)) / (2. * ee.x);
  vec3 N = normalize(mix(Nl, normalize(vN + dN), smoothstep(.10, .55, vK)));`,
    snow: "float snow = max(smoothstep(.66, .715, lie), smoothstep(.12, .42, vK + (b.g - .5) * .3));",
    sun: /* glsl */ `
  float kk = smoothstep(.1, .5, vK), tr = max(tread(vL.xz), 0.), rd = road(vL.xz) * kk, rut = ruts(vL.xz) * kk;
  sun = mix(sun, max(dot(Ns, SUN), 0.) * vB.y * max(L.z, .55 * uDay) * mix(.45, 1., cloud), kk);
  open = mix(open, vB.x * .98 * (1. - .30 * tr), kk);
  body = mix(body, body * vec3(.90, .92, 1.), tr * .5);
  // the lane is packed snow, with earth showing where wheels go
  float grit = texture2D(uNoise, vL.xz * vec2(.9, .35)).g;
  body = mix(body, vec3(.23, .165, .125), rut * smoothstep(.30, .62, grit + .16) * .72);
  body = mix(body, vec3(.40, .33, .29), rd * .26 * smoothstep(.40, .75, texture2D(uNoise, vL.xz * vec2(.35, .12) + .4).r));
  body *= 1. - rd * vec3(.27, .23, .16) - rd * .10 * (texture2D(uNoise, vL.xz * vec2(1.3, .5)).b - .4);
`,
    light: `${LAMPLIGHT}
  col += body * lampC * vB.z * (.75 + .9 * max(dot(Ns, normalize(vec3(0., .55, 0.) - normalize(vec3(vL.x, .04, vL.z)))), 0.));`,
  });

/** Window glass: a thin sheet that catches the sky from outside and the lamp from inside, with frost grown in from its
 *  corners. Its color is already multiplied by how solid it is. */
export const GLASS_FRAG = /* glsl */ `
precision highp float;
varying vec3 vP, vN, vU, vL;
uniform sampler2D uNoise;
uniform vec3 uCam, uVillage;
uniform float uDay, uDesk;
const float uFire = 1.;
${METRES}
void main() {
  vec3 V = normalize(vP - uCam), N = normalize(vN); bool within = dot(V, N) > 0.; vec3 F = within ? -N : N; float c = max(dot(-V, F), 0.), fres = .05 + .95 * pow(1. - c, 5.);
  vec2 q = vU.xy, e = min(q, 1. - q); vec2 n = texture2D(uNoise, vL.xy * vec2(1.3, 1.1) + vL.z * .7 + vU.z * .13).rg; vec2 n2 = texture2D(uNoise, (vL.xy + vL.zz) * 5.3 + vU.z).gb;
  // old glass is never quite flat: each pane leans its own way
  vec2 tilt = (fract(sin(vec2(vU.z * 12.98, vU.z * 78.2)) * 4375.5) - .5) * .05 + (textureLod(uNoise, vL.xy * .22 + vL.z * .31, 2.).rg - .5) * .03; vec3 R = reflect(V, normalize(F + vec3(tilt.x, tilt.y, tilt.x)));
  vec3 sky = mix(mix(vec3(.95, .50, .30), vec3(.30, .20, .42), smoothstep(-.05, .55, R.y)), mix(vec3(.80, .90, 1.), vec3(.34, .60, .92), smoothstep(-.05, .6, R.y)), uDay); sky = mix(mix(vec3(.20, .17, .36), vec3(.80, .86, .96), uDay), sky, smoothstep(-.12, .04, R.y));
  // inside: the lamps and the lit room behind you, faint in the pane
  // the desk lamp stands mirrored behind the pane
  vec3 el = metres(uCam), ln = N, lm = vec3(.40, 1.17, -4.92); lm -= 2. * dot(lm - vL, ln) * ln; vec3 vl = normalize(vL - el), tl = normalize(lm - el); vec3 off = vl - tl; float lamp = exp(-dot(off * vec3(1.15, .9, 1.15), off) * 900.);
  vec3 rl = R; float roomy = .5 + .5 * smoothstep(-.3, .4, rl.y);
  vec3 refl = within ? mix(vec3(.62, .30, .11), vec3(.55, .42, .30), uDay) * roomy * uFire + vec3(1.7, 1.0, .42) * lamp * .7 * uFire : sky * mix(1.15, .85, uDay);
  // a soft slanting sheen, the sign everyone reads as glass
  float s = q.x * .9 + q.y * .62 + (n.r - .5) * .05 + fract(vU.z * .37) * .5; float band = smoothstep(.0, .05, fract(s * .8) - .30) * smoothstep(.0, .05, .50 - fract(s * .8)) + .6 * smoothstep(.0, .03, fract(s * .8) - .55) * smoothstep(.0, .03, .61 - fract(s * .8));
  // frost, thickest low in the corners, feathering inward
  float cor = min(e.x * 1.25 + .3 * e.y, 1.) * .55 + e.y * .55; cor = min(cor, (e.x + e.y) * .62); float low = mix(1.25, .62, smoothstep(.75, .0, q.y)); float fern = texture2D(uNoise, vec2(atan(e.y, e.x) * .55 + vU.z * .1, length(e) * .9)).r; float fr = smoothstep(.135, .0, cor * low - (n2.r - .5) * .045 - (fern - .5) * .11);
  float veil = (within ? .034 + .022 * n.g : .012) * (1. - .7 * uDay); vec3 frost = mix(mix(vec3(.62, .56, .80), vec3(.92, .96, 1.), uDay), vec3(1.0, .74, .46), within ? .30 * (1. - uDay) : .12);
  float a = clamp(fres * 1.1 + band * (within ? .15 : .10) + veil + lamp * .5 * float(within), 0., .8); vec3 col = refl * a * (within ? 1. - .35 * uDay : 1.) + band * .05 * mix(vec3(.95, .80, .85), vec3(1.), uDay);
  float fa = fr * (.62 + .3 * n2.g); col = mix(col, frost * .92, fa); a = max(a, fa);
  float near = smoothstep(.006, .022, length(vP - uCam)); float dim = near * (1. - .62 * uDesk * (1. - uDay)); gl_FragColor = vec4(pow(max(col, 0.), vec3(.4545)) * dim, a * dim);
}
`;

/** Birds far off over the village. uBirds: seconds since they came into sight. */
export const BIRD_VERT = /* glsl */ `
attribute vec4 seed; attribute float wing; uniform float uTime, uBirds; varying float vS;
${BIRD_WING}
void main() {
  float own = uTime + seed.w * 40., size = .92 + .2 * seed.w;
  vec3 p = flown(position, wing, 2.5 + .5 * seed.w, seed.w, uTime) * size; vS = wing;
  // it leans into slow turns and climbs and sinks a little; all of them fly along +x, a little toward us
  float turn = .28 + .2 * sin(own * .23), bank = .22 * cos(own * .23) + .1 * sin(own * .61), climb = .05 + .07 * sin(own * .52);
  p.yz = mat2(cos(bank), sin(bank), -sin(bank), cos(bank)) * p.yz; p.xy = mat2(cos(climb), sin(climb), -sin(climb), cos(climb)) * p.xy; p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
  p += seed.xyz + vec3(uBirds * 3.5 + .5 * sin(own * .37), .35 * sin(own * .52 + 2.), 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
export const BIRD_FRAG = /* glsl */ `precision highp float; varying float vS; uniform float uDay; void main() { gl_FragColor = vec4(mix(vec3(.17, .10, .20), vec3(.16, .19, .27), uDay) + .05 * vS, 1.); }`;

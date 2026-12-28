import { landFrag } from "@/lib/valley/shader";
const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error("paint: " + a); return s.replace(a, b); };
/** The mist lifts round the cabin, and nothing under the water shows in its mirror. */
const PRE = "#ifdef VILLAGE\n#define REACH vec2(.55, .24)\n#else\n#define REACH vec2(1.)\n#endif\n#ifndef FLATN\n#define FLATN 1.\n#endif\n";
export const landLift = (f: string) => PRE + swap(swap(f, "uniform float uLake;", "uniform float uLake; uniform float uCut, uLit; uniform vec4 uSite; uniform sampler2D uFlat;").replace("vec3 V = vP - uCam;\n  float dist", "float flatHere = 0.;\n#ifdef VILLAGE\n  flatHere = texture2D(uFlat, uv).r; { vec3 geo = normalize(cross(dFdx(vP), dFdy(vP))); if (geo.y < 0.) geo = -geo; N = normalize(mix(N, geo, smoothstep(.0, .35, flatHere) * FLATN)); L.z *= 1. - .0 * flatHere; open = mix(open, 1., flatHere); }\n#endif\n  vec3 V = vP - uCam;\n  float dist").replace("lie += uLake", "lie += .55 * smoothstep(.12, .75, flatHere); lie += uLake"),
  "return (1. - .9 * uLake)", "return (1. - uLit * .985 * smoothstep(3.4, 1.1, length((p.xz - uSite.xz) * REACH)))").replace("float t0 = 0., t1 = dist, lid", "float t0 = 0., t1 = dist; bool above = uCam.y > .48; float lid").replace("if (V.y < 0.) t0", "if (V.y < 0. && above) t0").replace("void main() {", "\n#ifdef VILLAGE\n#define VV\n#endif\nvoid main() {\n#ifdef LAKE\n if (vP.y < uCut) discard;\n#endif\n");
const LAMPLIGHT = /* glsl */ `vec3 lampC = mix(vec3(7.0, 3.7, 1.55), vec3(3.0, 1.75, .86), uDay) * uFire;`;
export const CABIN_VERT = /* glsl */ `
attribute vec3 uvw; attribute vec4 bake; varying vec3 vP, vN, vU, vL; varying vec3 vB; flat varying float vM;
void main() { vU = uvw; vB = bake.xyz; vM = bake.w; vL = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAD = /* glsl */ `
varying vec3 vN, vU, vL, vB; flat varying float vM; uniform float uFire;
vec3 tn(vec2 p) { return texture2D(uNoise, p).rgb; }
float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
vec3 warm(float k) { return mix(vec3(1.35, .42, .07), vec3(1.9, 1.12, .42), k); }
`;
export const cabinFrag = (steps: number) => {
  let f = "#define FLATN 0.\n" + landLift(landFrag(steps, { head: HEAD, normal: "vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;", snow: "float snow = (vM > 2.5 && vM < 3.5) ? 1. : 0.;" }));
  f = swap(f, "// clouds nobody sees", /* glsl */ `
  vec3 glow = vec3(0.); float spec = 0., gloss = 40.;
  { vec3 n1 = tn(vec2(vU.x * .10 + vU.z, vU.y * .9 + vU.z)), n2 = tn(vec2(vU.x * .35 + vU.z * 3., vU.y * 3.1)), n3 = tn(vec2(vU.x * 1.1, vU.y * 11. + vU.z));
    vec3 t = vec3(0.); float tone = .72 + .56 * hash(floor(vU.z * 7.) + 3.);
    if (vM < .5) { // logs: old, dark, silvered on top, split along the grain
      t = mix(vec3(.27, .160, .088), vec3(.56, .375, .225), clamp(n1.r * .9 + n2.g * .5 - .25 + n3.b * .25, 0., 1.)) * tone;
      t = mix(t, vec3(.50, .36, .23), .30 * smoothstep(.2, .9, vN.y) * n2.r); float split = smoothstep(.035, .0, abs(n1.g - .5 + (n2.b - .5) * .06)) * smoothstep(.45, .6, n1.b); t *= 1. - .5 * split; }
    else if (vM < 1.5) { float r = vU.x + (n1.r - .5) * .08; t = mix(vec3(.27, .165, .085), vec3(.14, .075, .036), .5 + .5 * sin(r * 34. + n2.r * 3.)) * (1.05 - .55 * smoothstep(.72, 1., vU.x)) * tone; t *= 1. - .6 * smoothstep(.05, 0., abs(fract(vU.y + vU.z) - .3)) * smoothstep(1., .1, vU.x); }
    else if (vM < 2.5) { t = mix(vec3(.20, .118, .066), vec3(.42, .275, .165), clamp(n1.r * .8 + n3.g * .55 - .2, 0., 1.)) * tone; }
    else if (vM < 3.5) { vec3 s1 = tn(vL.xz * .21), s2 = tn(vL.xz * 1.9 + vL.y); Ns = normalize(vN + (s1 - .5) * .22 + (s2 - .5) * .10); t = white * (.95 + .08 * s1.g); }
    else if (vM < 4.5) { t = mix(vec3(.50, .52, .70), vec3(.62, .76, .90), uDay); spec = 1.; gloss = 60.; }
    else if (vM < 5.5) { t = mix(vec3(.17, .155, .165), vec3(.42, .38, .37), n2.r * .6 + n1.g * .5) * tone; t = mix(t, vec3(.20, .16, .13), .25 * hash(floor(vU.z * 20. + .5))); }
    else if (vM < 6.5) { // a lit room behind the glass: curtains at the sides, a lamp low inside
      vec2 p = vU.xy; vec3 vv = normalize(vP - uCam); float par = dot(vv, normalize(cross(vN, vec3(0., 1., 0.)))) * .22; float x = p.x + par;
      float lampy = exp(-dot((vec2(x, p.y) - vec2(.56, .46)) * vec2(1.5, 1.2), (vec2(x, p.y) - vec2(.56, .46)) * vec2(1.5, 1.2)) * 3.2);
      vec3 room = warm(lampy) * (.40 + 1.15 * lampy); room *= .72 + .28 * smoothstep(.0, .05, abs(fract(p.y * 3.4 + .2) - .5) - .02);
      float sw = .24 + .10 * (1. - p.y) * (p.y) * -2. + .05 * p.y; float side = min(p.x, 1. - p.x); float cur = smoothstep(sw + .02, sw - .01, side);
      float fold = .62 + .38 * sin(side * 78. + p.y * 3.); vec3 cl = warm(.62) * vec3(1., .86, .74) * (.55 + .5 * lampy) * fold; room = mix(room, cl, cur);
      glow = room * mix(1.25, 1.05, uDay); t = vec3(.02); spec = .6; gloss = 200.; }
    else if (vM < 7.5) { t = mix(vec3(.018, .045, .024), vec3(.05, .10, .045), vU.y * n2.r * 1.6) * (.7 + .6 * hash(vU.x)); }
    else if (vM < 8.5) { t = vec3(.34, .022, .018); spec = .5; }
    else if (vM < 9.5) { t = vec3(.022, .020, .022); spec = .8; gloss = 24.; }
    else if (vM < 10.5) { glow = warm(.8) * 2.0; }
    else if (vM < 11.5) { t = mix(vec3(.24, .145, .080), vec3(.44, .29, .17), clamp(n1.r * .9 + n3.g * .4 - .1, 0., 1.)); }
    else if (vM < 12.5) { if (vL.z > -1.) glow = vec3(1.05, .60, .26) * (.55 + .30 * sin(vU.x * 40.)) * .8; t = vU.z == 2. ? vec3(.62, .56, .47) * (.9 + .15 * n1.g) : mix(vec3(.36, .10, .08), vec3(.50, .43, .34), step(.5, fract(vL.z * 1.9)) * .6); }
    else if (vM < 13.5) { float h = hash(floor(vU.z * 20. + .5)); t = h < .25 ? vec3(.05, .09, .19) : h < .5 ? vec3(.28, .07, .045) : h < .75 ? vec3(.30, .23, .13) : vec3(.05, .13, .10); }
    else if (vM < 14.5) { float h = hash(floor(vU.z * 20. + .5)); t = h < .33 ? vec3(.62, .55, .46) : h < .66 ? vec3(.12, .27, .30) : vec3(.42, .11, .075); spec = .7; gloss = 50.; }
    else if (vM < 15.5) { t = vec3(.80, .74, .64) * (.86 + .2 * n1.g); }
    else if (vM > 17.5 && vM < 18.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.58, .125, .080) * (.75 + .4 * n1.g) * (.72 + .28 * bd); }
    else if (vM > 18.5 && vM < 19.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.80, .54, .22) * (.78 + .35 * n1.g) * (.74 + .26 * bd); }
    else if (vM > 19.5 && vM < 20.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.30, .44, .54) * (.78 + .35 * n1.g) * (.74 + .26 * bd); }
    else if (vM > 20.5 && vM < 21.5) { vec3 k = tn(vL.xz * .9 + vL.y * .37), k2 = tn(vL.xz * 3.1 + vU.z); t = mix(vec3(.030, .070, .050), vec3(.080, .150, .088), k2.g); float sn = smoothstep(.60, .88, N.y * .50 + k.r * .42 + k2.b * .22 - .22 * abs(vU.y) + .10 * vU.x); t = mix(t, white * .92, sn); }
    else if (vM > 22.5 && vM < 23.5) { // a painting of a lake below hills at first light
      vec2 q = vU.xy; float br = (tn(q * vec2(.9, 1.6)).r - .5) * .05 + (tn(q * 3.7).g - .5) * .03; q += br;
      vec3 sky = mix(vec3(.86, .56, .30), vec3(.22, .36, .46), smoothstep(.50, .98, q.y)); sky = mix(sky, vec3(1., .82, .50), smoothstep(.085, .07, length((q - vec2(.64, .66)) * vec2(.8, 1.))));
      float h1 = .56 + .15 * exp(-pow((q.x - .30) * 4.2, 2.)) + .06 * sin(q.x * 9.) + .05 * tn(vec2(q.x * .8, .3)).r, h2 = .46 + .07 * sin(q.x * 6. + 2.) + .05 * tn(vec2(q.x * 1.5, .7)).r;
      t = mix(sky, mix(vec3(.30, .36, .46), vec3(.80, .76, .72), smoothstep(h1 - .10, h1, q.y) * .8), step(q.y, h1)); t = mix(t, vec3(.12, .22, .19), step(q.y, h2));
      vec3 lake = mix(vec3(.16, .30, .38), vec3(.80, .56, .36), smoothstep(.16, .02, abs(q.x - .64)) * .8 * step(.35, fract(q.y * 23. + br * 30.))); t = mix(t, lake, step(q.y, .37)); t = mix(t, vec3(.20, .24, .10), step(q.y, .13 + .08 * sin(q.x * 5. + 1.) + br)); t *= .9 + br * 5.; t *= t * .4 + .62; }
    else if (vM > 23.5 && vM < 24.5) { // wool, woven in checks
      vec2 q = vU.xy * 9.; vec2 w = step(.55, fract(q)); vec2 l = smoothstep(.06, .03, abs(fract(q) - .27)); t = mix(vec3(.62, .52, .38), vec3(.44, .10, .065), (w.x + w.y) * .5); t = mix(t, vec3(.10, .15, .13), max(l.x, l.y) * .65); t *= .78 + .34 * tn(vU.xy * 5.).b; }
    else if (vM > 24.5 && vM < 25.5) { t = vec3(.105, .190, .150) * (.72 + .45 * tn(vU.xy * 1.7 + vU.z).g) * (.86 + .28 * tn(vU.xy * 7.).b); }
    else if (vM > 25.5 && vM < 26.5) { // a rug: a border, then rows of small diamonds
      vec2 q = vU.xy, e = 1. - abs(q); float ed = min(e.x * 1.4, e.y); vec2 g = fract(q * vec2(6., 4.)) - .5; float di = abs(g.x) + abs(g.y); t = mix(vec3(.36, .075, .050), vec3(.62, .50, .34), smoothstep(.03, .0, abs(di - .36)) + smoothstep(.13, .11, di) * .8);
      t = mix(t, vec3(.075, .115, .155), step(ed, .20)); t = mix(t, vec3(.66, .54, .38), step(abs(ed - .20), .016) + step(abs(ed - .07), .012)); t *= .80 + .30 * tn(vL.xz * 6.).b; }
    else if (vM > 26.5 && vM < 27.5) { glow = mix(vec3(1.25, .70, .27), vec3(.66, .29, .085), smoothstep(.0, .24, abs(vL.y - 1.17))) * (1.0 + .05 * sin(atan(vL.x - .40, vL.z + 4.92) * 44.)); t = vec3(.02); } // linen, brightest by its bulb
    else if (vM > 27.5 && vM < 28.5) { t = mix(vec3(.045, .13, .050), vec3(.17, .29, .095), hash(vU.z) * .7 + .3 * vU.x) * (.75 + .35 * smoothstep(.0, .25, abs(vU.y - .5))); spec = .35; gloss = 26.; }
    else if (vM > 28.5) { t = vec3(.50, .215, .115) * (.82 + .3 * n1.g); }
    else if (vM > 21.5) { t = vec3(.86, .78, .66) * (.86 + .22 * n2.g); }
    else if (vM < 16.5) { t = vec3(.42, .062, .042) * (.78 + .4 * n1.g); spec = .25; }
    else { glow = warm(1.) * 2.6; }
    body = t; if (vM < 2.5 || (vM > 4.5 && vM < 5.5)) Ns = normalize(N + (n3 - .5) * .28 + (n2 - .5) * .22);
  }
  // clouds nobody sees`);
  f = swap(f, "vec3 sunC = mix(", `sun = max(dot(Ns, SUN), 0.) * vB.y * max(L.z, .55 * uDay) * mix(.45, 1., cloud); open = vB.x * 1.12 + (snow > .5 ? 0. : .34);
  // frost and blown snow catch in the seams
  bool indoors = abs(vL.x) < 3.24 && vL.z < -.01 && vL.z > -5.39 && vL.y < 3.;
  if (indoors) open = vB.x * 1.0;
  if (vM < 2.5 && vM > -.5 && !indoors) { float cat = smoothstep(.55, .95, N.y + (b.b - .5) * .5) * smoothstep(.35, .8, vB.x); body = mix(body, white * .8, cat * .55); }
  vec3 sunC = mix(`);
  f = swap(f, "// the air: far places", LAMPLIGHT + /* glsl */ `
  col += body * lampC * vB.z * (snow > .5 ? .85 : 1.35) * (indoors ? vec3(.90, 1.04, 1.30) : vec3(1.));
  col += glow * mix(1.35, .95, uDay) * uFire;
  if (spec > 0.) { vec3 H = normalize(SUN - V); col += spec * (sunC * pow(max(dot(Ns, H), 0.), gloss) * vB.y * .6 + skyBase(reflect(V, Ns)) * (.04 + .5 * pow(1. - max(dot(-V, Ns), 0.), 4.)) * open + lampC * vB.z * .12); }
  // the air: far places`);
  return f;
};
export const GROUND_VERT = /* glsl */ `
attribute vec4 bake; attribute vec3 uvw; attribute float blend; varying vec3 vP, vN, vB, vL; varying float vK;
void main() { vP = position; vN = normal; vB = bake.xyz; vL = uvw; vK = blend; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const groundFrag = (steps: number) => {
  let f = "#define FLATN 0.\n" + landLift(landFrag(steps, { head: /* glsl */ `varying vec3 vN, vB, vL; varying float vK; uniform float uFire, uTurn;
float pathx(float z) { z = max(z, 0.); return .02 + 1.5 * sin(z * .17) * (1. - exp(-z / 5.)) + .10 * z; }
// a line of footprints to the door: how deep each place is trodden
float tread(vec2 p) {
  if (p.y < .95 || p.y > 40.) return 0.;
  float s = .62, k = floor(p.y / s), d = 0.;
  for (float i = -1.; i <= 1.; i++) { float n = k + i, side = mod(n, 2.) * 2. - 1., z = (n + .5) * s; vec2 j = (fract(sin(vec2(n * 12.9, n * 78.2)) * 4375.) - .5) * vec2(.07, .10);
    vec2 q = p - vec2(pathx(z) + side * .135, z) - j; float a = -.17 * cos(z * .17) * 1.5 + side * -.08; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float w = .075 + .012 * sign(-q.y); float e = length(vec2(q.x / w, q.y / .165)); d = max(d, smoothstep(1.12, .78, e) * (.85 + .15 * smoothstep(.0, .06, abs(q.y - .03)))); d -= .22 * smoothstep(.35, 0., abs(e - 1.28)); }
  return d; }
float lanex(float z) { return 11. + 9. * sin((z + 20.) * .0125) + 3. * sin(z * .041 + 1.) - .03 * z - 7. * smoothstep(10., 60., -z); }
float road(vec2 p) {
#ifdef VILLAGE
  return smoothstep(2.9, 2.2, abs(p.x - lanex(p.y)));
#else
  return 0.;
#endif
}
float ruts(vec2 p) { float d = abs(abs(p.x - lanex(p.y) + .12 * sin(p.y * .4)) - .82); return road(p) * smoothstep(.26, .08, d); }
float lay(vec2 p) { return - .05 * ruts(p) + texture2D(uNoise, p * .031).r * .30 + texture2D(uNoise, p * .11 + .3).g * .10 + texture2D(uNoise, p * vec2(.55, .38)).r * .030 + texture2D(uNoise, p * vec2(1.7, 1.1)).b * .011 - .085 * tread(p); }`,
    start: `
#ifdef ROOM
  if (dot(vL.xz, vec2(sin(uTurn), cos(uTurn))) > -.25) discard;
#endif
`,
    normal: /* glsl */ `vec3 Nl = normalize(vec3(-g.x, sqrt(max(.02, 1. - dot(g, g))), g.y));
  vec2 ee = vec2(.022, 0.) * (1. + length(vP - uCam) * 14.); vec3 dN = vec3(lay(vL.xz - ee.xy) - lay(vL.xz + ee.xy), 0., lay(vL.xz - ee.yx) - lay(vL.xz + ee.yx)) / (2. * ee.x);
  vec3 N = normalize(mix(Nl, normalize(vN + dN * 1.0), smoothstep(.10, .55, vK)));`,
    snow: `float snow = max(smoothstep(.66, .715, lie), smoothstep(.12, .42, vK + (b.g - .5) * .3));` }));
  f = swap(f, "vec3 sunC = mix(", `float kk = smoothstep(.1, .5, vK); float tr = tread(vL.xz); sun *= mix(1., vB.y, kk); sun = mix(sun, max(dot(Ns, SUN), 0.) * vB.y * max(L.z, .55 * uDay) * mix(.45, 1., cloud), kk); open = mix(open, vB.x * .98 * (1. - .30 * max(tr, 0.)), kk);
  body = mix(body, body * vec3(.90, .92, 1.0), max(tr, 0.) * .5); { float rd = road(vL.xz) * kk; float grit = texture2D(uNoise, vL.xz * vec2(.9, .35)).g; float bare = ruts(vL.xz) * kk * smoothstep(.30, .62, grit + .16); body = mix(body, vec3(.23, .165, .125), bare * .72); body = mix(body, vec3(.40, .33, .29), rd * .26 * smoothstep(.40, .75, texture2D(uNoise, vL.xz * vec2(.35, .12) + .4).r)); body *= 1. - rd * vec3(.27, .23, .16) - rd * .10 * (texture2D(uNoise, vL.xz * vec2(1.3, .5)).b - .4); }
  vec3 sunC = mix(`);
  f = swap(f, "vec3 Ns = normalize(mix(Nr, N + (a - .5) * .18, snow));", "vec3 Ns = normalize(mix(Nr, N + (a - .5) * .10, snow));");
  f = swap(f, "// the air: far places", LAMPLIGHT + `col += body * lampC * vB.z * (.75 + .9 * max(dot(Ns, normalize(vec3(.0, .55, 0.) - normalize(vec3(vP.x - uSite.x, .001, vP.z - uSite.z)))), 0.));
  // the air: far places`);
  return swap(f, "uniform float uLake;", "uniform float uLake;");
};
/** Window glass: a thin sheet that catches the sky from outside and the lamps from inside, with frost grown in from its corners. */
export const GLASS_FRAG = /* glsl */ `
precision highp float; varying vec3 vP, vN, vU, vL; varying vec3 vB; flat varying float vM;
uniform sampler2D uNoise; uniform vec3 uCam; uniform float uDay, uFire; uniform mat4 uInv;
void main() {
  vec3 V = normalize(vP - uCam), N = normalize(vN); bool within = dot(V, N) > 0.; vec3 F = within ? -N : N; float c = max(dot(-V, F), 0.), fres = .05 + .95 * pow(1. - c, 5.);
  vec2 q = vU.xy, e = min(q, 1. - q); vec2 n = texture2D(uNoise, vL.xy * vec2(1.3, 1.1) + vL.z * .7 + vU.z * .13).rg; vec2 n2 = texture2D(uNoise, (vL.xy + vL.zz) * 5.3 + vU.z).gb;
  // old glass is never quite flat: each pane leans its own way
  vec2 tilt = (fract(sin(vec2(vU.z * 12.98, vU.z * 78.2)) * 4375.5) - .5) * .05 + (textureLod(uNoise, vL.xy * .22 + vL.z * .31, 2.).rg - .5) * .03; vec3 R = reflect(V, normalize(F + vec3(tilt.x, tilt.y, tilt.x)));
  vec3 sky = mix(mix(vec3(.95, .50, .30), vec3(.30, .20, .42), smoothstep(-.05, .55, R.y)), mix(vec3(.80, .90, 1.), vec3(.34, .60, .92), smoothstep(-.05, .6, R.y)), uDay); sky = mix(mix(vec3(.20, .17, .36), vec3(.80, .86, .96), uDay), sky, smoothstep(-.12, .04, R.y));
  // inside: the lamps and the lit room behind you, faint in the pane
  // the desk lamp stands mirrored behind the pane
  vec3 el = (uInv * vec4(uCam, 1.)).xyz, ln = normalize(mat3(uInv) * N), lm = vec3(.40, 1.17, -4.92); lm -= 2. * dot(lm - vL, ln) * ln; vec3 vl = normalize(vL - el), tl = normalize(lm - el); vec3 off = vl - tl; float lamp = exp(-dot(off * vec3(1.15, .9, 1.15), off) * 900.);
  vec3 rl = normalize(mat3(uInv) * R); float roomy = .5 + .5 * smoothstep(-.3, .4, rl.y);
  vec3 refl = within ? mix(vec3(.62, .30, .11), vec3(.55, .42, .30), uDay) * roomy * uFire + vec3(1.7, 1.0, .42) * lamp * .7 * uFire : sky * 1.15;
  // a soft slanting sheen, the sign everyone reads as glass
  float s = q.x * .9 + q.y * .62 + (n.r - .5) * .05 + fract(vU.z * .37) * .5; float band = smoothstep(.0, .05, fract(s * .8) - .30) * smoothstep(.0, .05, .50 - fract(s * .8)) + .6 * smoothstep(.0, .03, fract(s * .8) - .55) * smoothstep(.0, .03, .61 - fract(s * .8));
  // frost, thickest low in the corners, feathering inward
  float cor = min(e.x * 1.25 + .3 * e.y, 1.) * .55 + e.y * .55; cor = min(cor, (e.x + e.y) * .62); float low = mix(1.25, .62, smoothstep(.75, .0, q.y)); float fern = texture2D(uNoise, vec2(atan(e.y, e.x) * .55 + vU.z * .1, length(e) * .9)).r; float fr = smoothstep(.135, .0, cor * low - (n2.r - .5) * .045 - (fern - .5) * .11);
  float veil = (within ? .034 + .022 * n.g : .012) * (1. - .7 * uDay); vec3 frost = mix(mix(vec3(.62, .56, .80), vec3(.92, .96, 1.), uDay), vec3(1.0, .74, .46), within ? .30 * (1. - uDay) : .12);
  float a = clamp(fres * 1.1 + band * (within ? .15 : .10) + veil + lamp * .5 * float(within), 0., .8); vec3 col = refl * a + band * .05 * mix(vec3(.95, .80, .85), vec3(1.), uDay);
  float fa = fr * (.62 + .3 * n2.g); col = mix(col, frost * .92, fa); a = max(a, fa);
  float near = smoothstep(.006, .022, length(vP - uCam)); gl_FragColor = vec4(pow(max(col, 0.), vec3(.4545)) * near, a * near);
}`;
export const BIRD_VERT = /* glsl */ `
attribute vec4 seed; uniform float uTime, uBirds; varying float vS;
void main() { // each bird: a body and two wings that beat, glide, and beat again
  float t = uTime + seed.w * 7.; float beat = sin(t * (8.6 + seed.w * 1.6)), rest = smoothstep(-.2, .5, sin(t * .9 + seed.w * 20.)); float side = abs(position.x); vec3 p = position;
  float up = (beat * .62 * rest + .16 * (1. - rest)) * side; p.y += up - .10 * side * side; p.x *= 1. - .16 * abs(beat) * rest;
  p = vec3(p.z, p.y, -p.x); // they fly along +x
  p = p * (1. + .12 * seed.w) + seed.xyz + vec3(uBirds * (3.4 + .15 * seed.w), .35 * sin(t * .8), 0.); vS = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
export const BIRD_FRAG = /* glsl */ `precision highp float; varying float vS; uniform float uDay; void main() { gl_FragColor = vec4(mix(vec3(.17, .10, .20), vec3(.16, .19, .27), uDay) + .05 * vS, 1.); }`;

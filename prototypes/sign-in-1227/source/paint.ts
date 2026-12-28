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
    else if (vM < 12.5) { t = vU.z == 2. ? vec3(.62, .56, .47) * (.9 + .15 * n1.g) : mix(vec3(.36, .10, .08), vec3(.50, .43, .34), step(.5, fract(vL.z * 1.9)) * .6); }
    else if (vM < 13.5) { float h = hash(floor(vU.z * 20. + .5)); t = h < .25 ? vec3(.05, .09, .19) : h < .5 ? vec3(.28, .07, .045) : h < .75 ? vec3(.30, .23, .13) : vec3(.05, .13, .10); }
    else if (vM < 14.5) { float h = hash(floor(vU.z * 20. + .5)); t = h < .33 ? vec3(.62, .55, .46) : h < .66 ? vec3(.12, .27, .30) : vec3(.42, .11, .075); spec = .7; gloss = 50.; }
    else if (vM < 15.5) { t = vec3(.80, .74, .64) * (.86 + .2 * n1.g); }
    else if (vM > 17.5 && vM < 18.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.58, .125, .080) * (.75 + .4 * n1.g) * (.72 + .28 * bd); }
    else if (vM > 18.5 && vM < 19.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.80, .54, .22) * (.78 + .35 * n1.g) * (.74 + .26 * bd); }
    else if (vM > 19.5 && vM < 20.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.30, .44, .54) * (.78 + .35 * n1.g) * (.74 + .26 * bd); }
    else if (vM > 20.5 && vM < 21.5) { vec3 k = tn(vL.xz * .9 + vL.y * .37), k2 = tn(vL.xz * 3.1 + vU.z); t = mix(vec3(.030, .070, .050), vec3(.080, .150, .088), k2.g); float sn = smoothstep(.60, .88, N.y * .50 + k.r * .42 + k2.b * .22 - .22 * abs(vU.y) + .10 * vU.x); t = mix(t, white * .92, sn); }
    else if (vM > 21.5) { t = vec3(.86, .78, .66) * (.86 + .22 * n2.g); }
    else if (vM < 16.5) { t = vec3(.42, .062, .042) * (.78 + .4 * n1.g); spec = .25; }
    else { glow = warm(1.) * 2.6; }
    body = t; if (vM < 2.5 || (vM > 4.5 && vM < 5.5)) Ns = normalize(N + (n3 - .5) * .28 + (n2 - .5) * .22);
  }
  // clouds nobody sees`);
  f = swap(f, "vec3 sunC = mix(", `sun = max(dot(Ns, SUN), 0.) * vB.y * max(L.z, .55 * uDay) * mix(.45, 1., cloud); open = vB.x * 1.12 + (snow > .5 ? 0. : .20);
  // frost and blown snow catch in the seams
  if (vM < 2.5 && vM > -.5) { float cat = smoothstep(.55, .95, N.y + (b.b - .5) * .5) * smoothstep(.35, .8, vB.x); body = mix(body, white * .8, cat * .55); }
  vec3 sunC = mix(`);
  f = swap(f, "// the air: far places", LAMPLIGHT + /* glsl */ `
  col += body * lampC * vB.z * (snow > .5 ? .85 : 1.35);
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
float lanex(float z) { return 11. + 9. * sin((z + 20.) * .0125) + 3. * sin(z * .041 + 1.) - .03 * z; }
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
  body = mix(body, body * vec3(.90, .92, 1.0), max(tr, 0.) * .5); { float rd = road(vL.xz) * kk; body *= 1. - rd * vec3(.20, .17, .11) - ruts(vL.xz) * kk * vec3(.12, .11, .07) - rd * .10 * (texture2D(uNoise, vL.xz * vec2(1.3, .5)).b - .4); }
  vec3 sunC = mix(`);
  f = swap(f, "vec3 Ns = normalize(mix(Nr, N + (a - .5) * .18, snow));", "vec3 Ns = normalize(mix(Nr, N + (a - .5) * .10, snow));");
  f = swap(f, "// the air: far places", LAMPLIGHT + `col += body * lampC * vB.z * (.75 + .9 * max(dot(Ns, normalize(vec3(.0, .55, 0.) - normalize(vec3(vP.x - uSite.x, .001, vP.z - uSite.z)))), 0.));
  // the air: far places`);
  return swap(f, "uniform float uLake;", "uniform float uLake;");
};
export const TREE_VERT = CABIN_VERT; export const treeFrag = cabinFrag;
export const WATER_FRAG = /* glsl */ `
precision highp float; varying vec3 vP; uniform sampler2D uMirror, uNoise; uniform mat4 uProj; uniform vec3 uCam; uniform float uTime, uDay, uLit;
void main() {
  vec3 V = vP - uCam; float d = length(V); V /= d; vec2 o = vec2(.004, 0.);
  vec2 p1 = vP.xz * vec2(1.1, 3.0) + uTime * vec2(.012, .02), p2 = vP.xz * vec2(4.3, 8.4) - uTime * vec2(.03, .016);
  vec2 n = vec2(texture2D(uNoise, p1 + o.xy).r - texture2D(uNoise, p1 - o.xy).r, texture2D(uNoise, p1 + o.yx).r - texture2D(uNoise, p1 - o.yx).r) * .30
    + vec2(texture2D(uNoise, p2 + o.xy).g - texture2D(uNoise, p2 - o.xy).g, texture2D(uNoise, p2 + o.yx).g - texture2D(uNoise, p2 - o.yx).g) * .10;
  float wind = smoothstep(.42, .66, texture2D(uNoise, vP.xz * vec2(.15, .5) + uTime * vec2(.006, .003)).r); n *= mix(.16, .9, wind);
  vec4 c = uProj * vec4(vP, 1.); vec2 uv = c.xy / c.w + vec2(n.x, -n.y) * .10;
  vec3 r = (textureLod(uMirror, clamp(uv, .002, .998), 0.).rgb + textureLod(uMirror, clamp(uv + vec2(0., .006), .002, .998), 1.).rgb + textureLod(uMirror, clamp(uv - vec2(0., .006), .002, .998), 1.).rgb) / 3.;
  vec3 N = normalize(vec3(-n.x * 1.6, 1., -n.y * 1.6)); float F = .04 + .96 * pow(1. - max(dot(-V, N), 0.), 4.);
  vec3 deep = mix(vec3(.040, .040, .105), vec3(.13, .29, .44), uDay);
  gl_FragColor = vec4(mix(deep, r * mix(.92, .97, uDay), mix(.60, 1., clamp(F * 1.5, 0., 1.))), uLit);
}`;

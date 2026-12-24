// A skill card changing metal: the new metal is poured over the old one, or drains off it. pour({...}) paints the moment t and
// says whether it is over.
// One shader knows both metals of a pair (A the lower, B the higher), so nothing is cross-faded: every point of the card is one metal or the other.
const POUR = { up: 4.4, down: 4.2 }; // seconds
const cl = (x) => Math.min(1, Math.max(0, x)),
  at = (t, a, b) => cl((t - a) / (b - a)),
  mix = (a, b, u) => a + (b - a) * u,
  mixv = (a, b, u) => a.map((x, i) => mix(x, b[i], u)),
  sm = (u) => u * u * (3 - 2 * u),
  sm5 = (u) => u * u * u * (u * (6 * u - 15) + 10),
  out3 = (u) => 1 - (1 - u) ** 3,
  RAD = Math.PI / 180;

/* ---------- the shader ---------- */
const metalOf = (kind, tag) =>
  finOf(kind)
    .replace(/\bCEN\b/g, "uCen")
    .replace(/textureLod\(uA, s\.uv, ([\d.]+)\)\.b/g, "textureLod(uM, s.uv, $1).g")
    .replace(/textureLod\(uB, s\.uv, ([\d.]+)\)\.g/g, "(textureLod(uM, s.uv, $1).r * (1. - s.a.g))")
    .replace("plate_ * (1. - tx)", "plate_ * (1. - tx) * REL")
    .replace("float pl = plq(s.p);", "float pl = plq(s.p) * REL;")
    .replace(/\b(metal|shade|K|plq|stones|VAR)\b/g, "$1" + tag);
const TWO = (A, B) =>
  COMMON.replace(
    "uSweep * pane(d, normalize(vec3(sin(uTime * .8) * .9, .25 * sin(uTime * .8 + 1.), 1.))",
    "uSheen.y * pane(d, normalize(vec3(uSheen.x, .25 * uSheen.x, 1.))"
  ).replace("uniform float uSweep;", "uniform vec2 uSheen;") +
  `
uniform vec2 uCen, uOrg, uStart, uRing; uniform vec3 uCam, uPos, uHotC, uLiq; uniform mat3 uR; uniform float uPx, uFloorY, uBoth, uRel, uFront, uNow, uDur, uDir, uBead, uDrop, uDropH, uDropHot, uLines, uSub, uFast, uCool, uJit, uTail; uniform int uMode; uniform sampler2D uP, uM, uF; float REL = 1., LOD = 0.;
${metalOf(A, "A")}
${metalOf(B, "B")}
${MAIN.slice(0, MAIN.indexOf("/* light in the lines"))}
const float RB = .034, FLAT = .30; /* how round the lip of the liquid is; where a blank lies */
float lip(float d){ float k = clamp(d / RB, 0., 1.); return sqrt(max(1. - (1. - k) * (1. - k), 0.)); }
/* at a point: how far behind the front it lies (card widths), how far the metal there has set, how hot it still is */
vec3 wet(vec2 uv){ vec2 f = texture(uF, uv).rg; float d = (uFront - f.r) * f.g; if (uDir > 0.) { float age = uNow - uDur * (1. - pow(1. - min(f.r, .9995), .62)); float a2 = uNow - uDur * (1. - pow(1. - min(textureLod(uF, uv, 3.2).r, .9995), .62)), held = smoothstep(.39,.35,f.r) * exp(-max(uNow - .25 * uDur, 0.) * 5.); /* what is still in the lines stays hot until it leaves them */ return vec3(d, smoothstep(.22,.62,min(age, a2 + .06)) * smoothstep(RB * .8, RB * 2.6, d), d > 0. ? max(.62 * exp(-max(age, 0.) * 9.) + .38 * uTail * exp(-max(age, 0.) * 2.6), .80 * held) : 0.); }
  float line = smoothstep(.44,.30,uFront); return vec3(d, smoothstep(RB * .7, .11, d) * (1. - line), d > 0. ? max(exp(-d * 22.) * uCool * .9, line * .62) : 0.); }
float surf(vec2 uv, float lod){ vec4 h = textureLod(uP, uv, lod + LOD); if (uMode == 0) return mix(FLAT, mix(h.r, h.g, uBoth), uRel);
  float y = h.r; vec3 w = wet(uv); if (w.x > 0.) { float up = uBead * (1. - .60 * smoothstep(RB * 1.2, RB * 5., w.x)); float l = max(h.r, mix(h.r, h.b, .72) + up * lip(w.x) + (1. - lip(w.x)) * (h.r - mix(h.r, h.b, .72))); y = mix(l, h.g, w.y); }
  if (uDrop > 0.) { float q = length((uv - uStart) * vec2(1.,1.4)) / uDrop; if (q < 1.) y = max(y, h.b + uDropH * sqrt(1. - q * q)); } return y; }
vec3 molten(float h){ return (vec3(1.55,.30,.020) * smoothstep(.0,.45,h) + vec3(.75,.92,.10) * smoothstep(.22,.80,h) + vec3(.35,.75,.62) * smoothstep(.72,1.05,h)) * uHotC; }
vec3 liquid(float h){ return (vec3(.26,.040,.002) * smoothstep(.0,.35,h) + vec3(.80,.24,.012) * smoothstep(.30,.75,h) + vec3(.85,.66,.16) * smoothstep(.68,1.0,h)) * uHotC; }
void main(){
  vec3 cam = uCam, rd = vec3((gl_FragCoord.xy - uOrg) / uPx, 0.) - cam; float tf = -1.; if (uMirror > 0.) { if (rd.y >= 0.) discard; tf = (uFloorY - cam.y) / rd.y; vec3 g = cam + rd * tf; rd.x += (vn(vec2(g.x * 1.4, g.z * 7.)) - .5) * .030; cam.y = 2. * uFloorY - cam.y; rd.y = -rd.y; }
  float pix = 1. / uPx; float L = length(rd); rd /= L; tf *= L; mat3 I = transpose(uR); if (uJit != 0.) { float j = (hash(gl_FragCoord.xy + uSub * 977. + uJit * 131.) - .5) * uJit; I = mat3(cos(j),0.,sin(j), 0.,1.,0., -sin(j),0.,cos(j)) * I; } vec3 ro2 = I * (cam - uPos), rd2 = I * rd, p = vec3(0.), ng = vec3(0.,0.,1.); float al = 0., hitT = -1.;
  float t = (HZ - ro2.z) / rd2.z; p = ro2 + rd2 * t; if (rd2.z < 0. && t > 0. && sdr(p.xy, HS, CR) < -E * 1.2) { al = 1.; hitT = t; }
  else { vec3 m = 1. / rd2, k = abs(m) * vec3(HS + .012, HZ + .012), t1 = -m * ro2 - k, t2 = -m * ro2 + k; float tn = max(max(t1.x, t1.y), t1.z), te = min(min(t2.x, t2.y), t2.z); if (tn >= te) discard; t = tn; float best = 1.; vec3 bp = ro2 + rd2 * t; for (int i = 0; i < 22; i++) { p = ro2 + rd2 * t; float d = slab(p); if (d < best) { best = d; bp = p; hitT = t; } if (d < pix * .12) break; t += max(d, pix * .1); if (t > te) break; }
    al = clamp(1.08 - best / pix, 0., 1.); if (al <= 0.) discard; p = bp; vec2 e = vec2(.0008, 0.); ng = normalize(vec3(slab(p + e.xyy) - slab(p - e.xyy), slab(p + e.yxy) - slab(p - e.yxy), slab(p + e.yyx) - slab(p - e.yyx))); }
  float wy = (cam + rd * hitT).y; if (uMirror > 0.) { if (hitT < tf || wy < uFloorY - .002) discard; float up_ = wy - uFloorY; al *= .46 * uMirror * exp(-up_ * 3.0) * smoothstep(.78, .10, up_); if (al < .004) discard; LOD = .6 + up_ * 6.; }
  vec3 v = -rd2, l = I * LD; Hit s; s.p = p.xy; s.face = smoothstep(.5,.9,ng.z); vec2 q = p.xy; float lod = max(log2(1040. / uPx * .62), 0.); vec2 g0 = vec2(q.x + .5, .5 - q.y / 1.4);
  if (ng.z > .5 && uFast < .5) { vec2 dir = rd2.xy / max(-rd2.z, .15); float ob = clamp(length(dir) * 1.6, 0., 1.), N = floor(mix(5., 13., ob)), st0 = DEEP * 1.05 / N, z = 0., pz = 0., ph = .001; for (int i = 0; i < 14; i++) { float dd = (1. - min(surf(vec2(q.x + .5, .5 - q.y / 1.4), lod), 1.3)) * DEEP; if (z >= dd) { float a = z - dd; z = pz + (z - pz) * clamp(ph / (a + ph + 1e-6), 0., 1.); q = p.xy + dir * z; break; } ph = dd - z; pz = z; z += st0; q = p.xy + dir * z; } }
  s.uv = vec2(q.x + .5, .5 - q.y / 1.4); float px = exp2(lod); vec2 tx = vec2(px / 1040., px / 1456.); float h0 = surf(s.uv, lod); vec3 w = uMode == 1 ? wet(s.uv) : vec3(1.,1.,0.);
  vec3 nr = normalize(vec3(vec2(surf(s.uv - vec2(tx.x, 0.), lod) - surf(s.uv + vec2(tx.x, 0.), lod), surf(s.uv + vec2(0., tx.y), lod) - surf(s.uv - vec2(0., tx.y), lod)) * DEEP * 1.15 / (2. * px / 1040.), 1.)); s.n = normalize(mix(ng, normalize(vec3(ng.xy * 1.2 + nr.xy, ng.z * nr.z)), s.face));
  vec4 M = textureLod(uM, s.uv, lod * .7 + LOD), hh = textureLod(uP, s.uv, lod + LOD); float F = step(82. / 1040., s.uv.x) * step(s.uv.x, 958. / 1040.) * step(82. / 1456., s.uv.y) * step(s.uv.y, 1092. / 1456.); s.v = v; s.px = px; s.h = h0; s.lit = 1.;
  if (ng.z > .5 && l.z > .05 && uFast < .5) { vec2 sd = vec2(l.x, -l.y / 1.4) / l.z; float sh = 0.; for (int i = 1; i <= 6; i++) { float a = float(i) / 6. * .85; sh = max(sh, (surf(s.uv + sd * DEEP * a, lod + 1. + a) - h0 - a) * 7. / (.5 + 2. * a)); } s.lit = 1. - clamp(sh, 0., 1.) * .85; }
  float on = s.face, drop = 0.; if (ng.z < .4) { M = vec4(0.); F = 0.; }
  if (uDrop > 0. && ng.z > .5) { float r = length((s.uv - uStart) * vec2(1.,1.4)); drop = smoothstep(uDrop, uDrop - pix * 1.5, r); }
  float over = uMode == 1 ? smoothstep(-pix, pix, w.x) : uBoth; if (uMode == 1 && ng.z < .4) over = smoothstep(-pix, pix, wet(clamp(g0, .012, .988)).x); over = max(over, drop);
  vec3 cA = vec3(0.), cB = vec3(0.), gA = vec3(0.), gB = vec3(0.); vec2 pc = s.uv * vec2(1.,1.4);
  if (over < 1.) { REL = uRel; s.a = vec4(h0, F * uRel, M.g * F * uRel, M.b * uRel); s.b = vec4(M.r * F * uRel, M.r * (1. - F) * uRel, hh.b, 0.); s.cav = (hh.r - hh.b) * uRel * on; GLOW = vec3(0.); cA = shadeA(s, v, l, uR); gA = GLOW * uRel * uRel;
    if (uMode == 1 && w.x < 0. && ng.z > .5) { vec2 dg = texture(uF, s.uv).ba; float near = exp(w.x * 26.) * smoothstep(.10, .0, texture(uF, s.uv).r - uFront); gA += vec3(1.,.40,.08) * near * (.10 + 1.5 * max(dot(s.n.xy, dg) * -1., 0.) + .18 * M.g) * uHotC * uCool; } }
  if (over > 0.) { float k = uMode == 1 ? w.y : 1.; k *= 1. - drop; REL = uRel * k; float r = uRel * k; s.a = vec4(h0, F * r, M.g * F * r, M.a * r); s.b = vec4(M.r * F * r, M.r * (1. - F) * r, hh.a, 0.); s.cav = (hh.g - hh.a) * r * on; GLOW = vec3(0.); cB = shadeB(s, v, l, uR); gB = GLOW * k * uRel * uRel;
    if (uMode == 1) { float hot = mix(w.z, uDropHot, drop), run = (1. - k) * step(.5, ng.z); /* while it runs it is a mirror that ripples, lit from inside where it is hottest */
      if (run > .01) { vec2 q0 = pc * 5.2 + 1.5 * vec2(vn(pc * 5. + uTime * .35), vn(pc * 5. + 9. - uTime * .30)); vec2 rip = vec2(cos(q0.x * 3.1 + q0.y * 1.7 - uTime * 2.2), cos(q0.y * 3.7 - q0.x * 1.3 + uTime * 1.8)); vec3 n = normalize(s.n + vec3(rip * .15 * mix(1., .0, drop) + s.p * vec2(.42,.30) * s.n.z, 0.)); vec3 rf = studio(uR * reflect(-v, n), .05); float fr = pow(1. - max(dot(n, v), 0.), 4.); vec3 gold = mix(uLiq, vec3(1.,.92,.75), fr * .6); rf = rf * rf * .55 + rf * .62; vec3 lq = rf * gold * 1.25 + uLiq * .012; cB = mix(cB, lq, run); }
      float str = .72 + .56 * fbm3(pc * 11. + vec2(uTime * .5, -uTime * .7)), skin = drop > .5 ? 1. : mix(.22, 1., smoothstep(.05, .70, w.x / RB)); cB += liquid(clamp(hot * str * 1.12, 0., 1.15)) * skin * (.35 + .65 * s.n.z); } }
  vec3 col = mix(cA + gA, cB + gB, over); float lum = dot(col, vec3(.3,.59,.11)); col = mix(col, vec3(lum) * vec3(.80,.86,.95), uDull);
  float r = length(pc - uCen); if (uRing.y > 0.) { vec2 rd_ = vec2(pc.x - uCen.x, uCen.y - pc.y) / max(r, .001); float b = exp(-pow((r - uRing.x) / .055, 2.)); col += uRing.y * b * vec3(1.,.86,.60) * (.035 + 2.8 * max(dot(s.n.xy, -rd_), 0.) + .8 * max(dot(s.n.xy, rd_), 0.)); }
  if (uLines > 0.) { float k = max(M.g * F, max(M.r * (1. - F) * .55, max(M.b, M.a) * .35)); col += mix(liquid(uLines * 1.3), molten(uLines), smoothstep(.45,.8,uLines)) * (uLines * (.86 + .28 * fbm3(pc * 9.))) * k * uRel + vec3(1.,.40,.08) * textureLod(uM, s.uv, 4.4).g * uLines * uLines * .55 * uRel; }
  if (uEmber > 0.) { float e = length((s.uv - uStart) * vec2(1.,1.4)), pu = .88 + .12 * sin(uTime * 2.1); col += uEmber * pu * (1. - .92 * drop) * (exp(-pow(e / .034, 2.)) * M.g * vec3(1.9,.74,.14) + vec3(1.,.38,.07) * exp(-e * 17.) * (.18 + .9 * textureLod(uM, s.uv, 4.).g)); }
  col *= uTint * uShade; vec3 c = tone(col); o = vec4(c * al, al); if (uSub > 0.) o = vec4(c * c * al, al) * uSub;
}`;
/* the room: a dark sweep of wall into floor with a pool of light, the card's own shade where it stands, and what light it throws when it is hot */
const HALL = `#version 300 es
precision highp float; uniform vec2 uOrg; uniform vec3 uCam, uPool, uWarm; uniform float uPx, uFloorY, uYaw, uLift; out vec4 o; float hash(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23))) * 43758.5); }
vec3 wall(vec2 p){ float r = length(p * vec2(1.,.80)); vec3 c = mix(vec3(.026,.031,.058), vec3(.010,.012,.026), clamp(r / 2.6, 0., 1.)); return c + uPool * exp(-r * r / 1.15) + uWarm * .30 * exp(-r * r / .9); }
void main(){ vec3 rd = vec3((gl_FragCoord.xy - uOrg) / uPx, 0.) - uCam; float tw = (-1.9 - uCam.z) / rd.z; vec3 w = uCam + rd * tw; vec3 c = wall(w.xy); if (rd.y < 0.) { float tf = (uFloorY - uCam.y) / rd.y; vec3 g = uCam + rd * tf; if (tf < tw) { vec2 q = vec2(cos(uYaw) * g.x - sin(uYaw) * g.z, sin(uYaw) * g.x + cos(uYaw) * g.z); float d = length(max(abs(q) - vec2(.46,.016), 0.)); vec3 f = wall(vec2(g.x, -.2 + .35 * (g.z + 1.9))) * .50 + uPool * .55 * exp(-dot(g.xz, g.xz) * .55); f += uWarm * .9 * exp(-d * 3.2); float hold = 1. / (1. + uLift * 22.); f *= 1. - (.62 * exp(-d * 7.) + .33 * exp(-d * 34.)) * hold; c = mix(c, f, smoothstep(0., .55, g.z + 1.9)); } } o = vec4(pow(max(c, 0.), vec3(.80)) + (hash(gl_FragCoord.xy) - .5) / 255., 1.); }`;
let hall;
const twos = {};
const twoOf = (A, B) => (twos[A + B] ??= prog(TWO(A, B)));

/* ---------- the direction: what is true of the card at each moment ---------- */
const kick = (t, w) => (t <= 0 ? 0 : w * t * Math.exp(1 - w * t)); // a blow and the return from it, with no swing back
function poured(t, up, s) {
  const come = out3(at(t, 0, 0.45)),
    end = up ? 2.95 : 2.55;
  s.yaw = mix(0.3, 0.13, come) - 0.2 * sm(at(t, 0.3, end + 0.3));
  s.pitch = 0.045 - 0.03 * sm(at(t, 0.5, end));
  s.D = mix(4.55, 4.28, sm(at(t, 0.4, end)));
  s.mode = 1;
  if (up) {
    const t0 = 0.72,
      dur = 2.05,
      u = (t - t0) / dur,
      dark = sm(at(t, 0.15, 0.6)) * (1 - sm(at(t, 2.3, 3.1)));
    s.now = t - t0;
    s.dur = dur;
    s.dir = 1;
    s.front = u <= 0 ? -1 : u < 1 ? 1 - (1 - u) ** (1 / 0.62) : 1 + (u - 1) * 0.6;
    s.bead = 0.58;
    s.cool = 1;
    const grow = out3(at(t, 0.42, 0.8));
    s.drop = 0.044 * grow * (1 - sm(at(t, 0.95, 1.25)));
    s.dropH = 1.0 * grow;
    s.dropHot = 0.8;
    s.shade = mix(1, 0.5, dark);
    s.tint = mixv([1, 1, 1], [0.84, 0.92, 1.06], dark);
    const mass = sm(at(t, 0.8, 1.7)) * (1 - sm(at(t, 2.2, 3.2)));
    s.pool = mixv([0.036, 0.05, 0.086], [0.062, 0.046, 0.024], sm(at(t, 1.2, 3))).map(
      (x) => x * (1 - 0.55 * dark)
    );
    s.warm = [0.62, 0.27, 0.07].map((x) => x * (mass + 0.12 * grow) * 0.55);
    s.sheen = [
      mix(-1.15, 1.25, sm(at(t, 2.75, 3.65))),
      2.7 * sm(at(t, 2.75, 2.95)) * (1 - sm(at(t, 3.45, 3.65))),
    ];
    s.say = 3.0;
  } else {
    const u = at(t, 0.55, 2.25),
      melt = sm(at(t, 0.35, 0.8));
    s.dir = -1;
    s.now = 0;
    s.dur = 1;
    s.front = u <= 0 ? 1.06 : 1.06 - 1.06 * (0.3 * u + 0.7 * u ** 1.7);
    if (u >= 1) s.front = -1;
    s.bead = 0.44;
    s.cool = melt * (1 - 0.0 * u);
    const d = sm(at(t, 1.95, 2.25)),
      rest = sm(at(t, 2.3, 3.0));
    s.drop = d > 0 ? mix(0.05 * d, 0.03, rest) : 0;
    s.dropH = mix(1.0, 0.72, rest);
    s.dropHot = mix(0.78, 0.46, rest) + 0.03 * Math.sin(t * 2.1);
    s.ember = 0.55 * d;
    const cold = sm(at(t, 0.3, 1.6)),
      ease = sm(at(t, 2.2, 3.1));
    s.shade = mix(1, 0.52, cold) + 0.34 * ease;
    s.tint = mixv(mixv([1, 1, 1], [0.86, 0.94, 1.05], cold), [1, 0.99, 0.97], ease);
    s.pool = mixv(
      mixv([0.066, 0.048, 0.026], [0.018, 0.026, 0.046], cold),
      [0.036, 0.046, 0.07],
      ease
    );
    s.warm = [0.62, 0.27, 0.07].map((x) => x * (0.34 * melt * (1 - u) + 0.05 * d));
    s.say = 2.65;
  }
}

/* ---------- painting ---------- */
const mul3 = (a, b) => {
  const o = new Float32Array(9);
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++)
      o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
};
const turn3 = (y, p, r) => {
  const c = Math.cos,
    n = Math.sin;
  return mul3(
    [c(r), n(r), 0, -n(r), c(r), 0, 0, 0, 1],
    mul3([1, 0, 0, 0, c(p), n(p), 0, -n(p), c(p)], [c(y), 0, -n(y), 0, 1, 0, n(y), 0, c(y)])
  );
};
const COOL = [0, [1, 1, 1], [0.86, 1.08, 2.2], [1, 1, 1], [0.84, 1.12, 2.7]],
  MELT = [0, [0.95, 0.52, 0.28], [0.9, 0.92, 0.96], [1, 0.64, 0.17], [0.94, 0.96, 1]];
/** The slow part, done beforehand so the first moment is not late: the two metals' shader. */
function preparePour({ from, to }) {
  twoOf(kindOf(Math.min(from, to)), kindOf(Math.max(from, to)));
  hall ??= prog(HALL);
}
/** Paints the moment t, in seconds from the start, on a canvas w by h. True once it is over (it can go on being called: the end holds). */
function pour({ skill, from, to, t, w, h }) {
  const up = to > from,
    lo = Math.min(from, to),
    hi = Math.max(from, to),
    pr = pairOf(skill, lo, hi);
  if (!pr) return false;
  const g = twoOf(kindOf(lo), kindOf(hi)),
    k = Math.min(w / 390, h / 844),
    lift0 = (h - 844 * k) / 2;
  hall ??= prog(HALL);
  begin(w, h);
  const s = {
    yaw: 0,
    pitch: 0,
    D: 4.4,
    shade: 1,
    tint: [1, 1, 1],
    pool: [0.04, 0.05, 0.08],
    warm: [0, 0, 0],
    sheen: [0, 0],
    ember: 0,
    drop: 0,
    dropH: 0,
    dropHot: 0,
    front: -1,
    now: 0,
    dur: 1,
    dir: 1,
    bead: 0,
    cool: 1,
    say: 9,
  };
  poured(t, up, s);
  const px = (1330 * k) / s.D,
    org = [w / 2, h - lift0 - 328 * k],
    cam = [0, 0.3, s.D],
    yf = -0.706,
    fade = sm(at(t, 0, 0.22)),
    cen = SKILLS[skill].c;
  gl.useProgram(hall.p);
  gl.bindVertexArray(triV);
  gl.disable(gl.BLEND);
  gl.uniform2f(hall.u("uOrg"), ...org);
  gl.uniform3f(hall.u("uCam"), ...cam);
  gl.uniform3fv(
    hall.u("uPool"),
    s.pool.map((x) => x * fade)
  );
  gl.uniform3fv(hall.u("uWarm"), s.warm);
  gl.uniform1f(hall.u("uPx"), px);
  gl.uniform1f(hall.u("uFloorY"), yf);
  gl.uniform1f(hall.u("uYaw"), s.yaw);
  gl.uniform1f(hall.u("uLift"), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND);
  gl.useProgram(g.p);
  const f1 = (n, v) => gl.uniform1f(g.u(n), v);
  gl.uniform2f(g.u("uOrg"), ...org);
  gl.uniform2f(g.u("uCen"), cen[0] / 1040, cen[1] / 1040);
  gl.uniform2f(g.u("uStart"), pr.st[0] / 1040, pr.st[1] / 1456);
  gl.uniform2f(g.u("uRing"), 0, 0);
  gl.uniform2fv(g.u("uSheen"), s.sheen);
  gl.uniform3f(g.u("uCam"), ...cam);
  gl.uniform3fv(g.u("uTint"), s.tint);
  gl.uniform3f(g.u("uHotC"), ...COOL[hi]);
  gl.uniform3f(g.u("uLiq"), ...MELT[hi]);
  gl.uniform1i(g.u("uMode"), 1);
  for (const [n, v] of Object.entries({
    uPx: px,
    uFloorY: yf,
    uTime: t,
    uRel: 1,
    uFront: s.front,
    uNow: s.now,
    uDur: s.dur,
    uDir: s.dir,
    uBead: s.bead,
    uDrop: s.drop,
    uDropH: s.dropH,
    uDropHot: s.dropHot,
    uLines: 0,
    uEmber: s.ember,
    uDull: 0,
    uShade: s.shade * fade,
    uInk: 1,
    uFire: 9,
    uHeat: 0,
    uCool: s.cool,
    uTail: hi === 3 || hi === 1 ? 1 : 0.3,
    uJit: 0,
    uBoth: up ? 0 : 1,
    uSub: 0,
  }))
    f1(n, v);
  [pr.P, pr.M, pr.F].forEach((x, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.uniform1i(g.u(["uP", "uM", "uF"][i]), i);
  });
  const R = turn3(s.yaw, s.pitch, 0),
    x0 = Math.max(0, org[0] - 0.68 * px),
    wide = 1.36 * px,
    foot = org[1] - 0.8 * px;
  gl.uniformMatrix3fv(g.u("uR"), false, R);
  gl.uniform3f(g.u("uPos"), 0.7 * R[3], -0.7 + 0.7 * R[4], 0.7 * R[5]);
  gl.enable(gl.SCISSOR_TEST);
  for (const mirror of [true, false]) {
    f1("uMirror", mirror ? 1 - 0.72 * sm(at(t, s.say - 0.35, s.say + 0.25)) : 0);
    f1("uFast", mirror ? 1 : 0);
    gl.scissor(
      x0,
      Math.max(0, mirror ? foot - 0.62 * px : foot),
      wide,
      (mirror ? 0.86 : 1.66) * px
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.disable(gl.SCISSOR_TEST);
  return t >= (up ? POUR.up : POUR.down);
}

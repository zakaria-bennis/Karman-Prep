const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uRes, uAt; uniform float uSize, uTime, uYaw, uPitch, uRoll, uDist, uRise, uHeat, uShade; uniform sampler2D uA, uB; uniform float uTW; uniform vec2 CEN; out vec4 o;
/* what a scene can do to a card: uTint colors the light on it; uInk is how alive the light in its lines is; uFire how far along the
   lines it has run (their own order, from where the figure begins); uFireAmt lights the lines of a card that has none of its own;
   uEmber the last bit left alight; uDull how far the metal has gone dead */
uniform vec3 uTint; uniform float uInk, uFire, uFireAmt, uEmber, uDull, uFloor, uMirror; vec3 GLOW = vec3(0.);
const vec2 HS = vec2(.5, .7); const float HZ = .017, E = .0075, CR = .056, DEEP = .034;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 71.7)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 7.3; a *= .5; } return s; }
float fbm3(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++) { s += a * vn(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 7.3; a *= .5; } return s / .875; }
float sq(float x){ return x * x; }
vec3 spectrum(float x){ x = fract(x); vec3 c = clamp(vec3(abs(x*6.-3.)-1., 2.-abs(x*6.-2.), 2.-abs(x*6.-4.)), 0., 1.); return mix(vec3(dot(c, vec3(.3,.5,.2))), c*c*(3.-2.*c), .82); }
float sdr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float slab(vec3 p){ vec2 w = vec2(sdr(p.xy, HS - E, CR - E), abs(p.z) - HZ + E); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - E; }
mat3 turn(){ float a = uYaw, b = uPitch; mat3 y = mat3(cos(a),0.,-sin(a), 0.,1.,0., sin(a),0.,cos(a)); mat3 x = mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b)); float g = uRoll; mat3 z = mat3(cos(g),sin(g),0., -sin(g),cos(g),0., 0.,0.,1.); return z * x * y; }
/* the photographer's studio the card is seen in: a large soft window at the upper left, a tall strip at the right,
   a warm floor. r softens it as the surface gets rougher */
float pane(vec3 d, vec3 c, vec3 u, vec2 s, float r){ vec3 v = cross(c, u); float z = dot(d, c); if (z <= .02) return 0.; vec2 q = vec2(dot(d, normalize(cross(v, c))), dot(d, v)) / z; float k = .03 + r * 1.1; vec2 e = smoothstep(s + k, s - k, abs(q)); return e.x * e.y; }
uniform float uSweep;
vec3 studio(vec3 d, float r){
  vec3 c = mix(vec3(.030,.026,.030), vec3(.085,.105,.150), smoothstep(-.6,1.,d.y)); c += vec3(.34,.20,.11) * smoothstep(.0,-.9,d.y) * .5;
  c += vec3(1.,.95,.88) * 2.9 * pane(d, normalize(vec3(-.50,.62,.80)), vec3(0,1,0), vec2(.34,.30), r) / (1. + r * 1.3);
  c += vec3(.70,.84,1.) * 2.3 * pane(d, normalize(vec3(1.,.05,.62)), vec3(0,1,0), vec2(.13,.95), r) / (1. + r * 1.2);
  c += vec3(1.,.84,.68) * 1.0 * pane(d, normalize(vec3(-.25,-.52,1.)), vec3(0,1,0), vec2(.75,.10), r);
  c += vec3(.80,.88,1.) * .55 * pane(d, normalize(vec3(.22,.42,1.)), normalize(vec3(.25,1.,0.)), vec2(.10,.9), r);
  c += vec3(1.,.97,.92) * uSweep * pane(d, normalize(vec3(sin(uTime * .8) * .9, .25 * sin(uTime * .8 + 1.), 1.)), normalize(vec3(.35,1.,0.)), vec2(.06, 1.6), r * .6 + .06);
  return c;
}
struct Hit { vec2 uv; vec3 n; float h, cav, lit; vec4 a, b; float face; vec3 v; float px; vec2 p; };
vec3 LD = normalize(vec3(-.52,.60,.62));
float hAt(vec2 uv){ return texture(uA, uv).r; }
`;
/* each finish gives: vec3 shade(Hit s, vec3 v, vec3 l, mat3 R) with v, l and n in the card's own space */
const FIN = {};
FIN.metal = `
const int K = RANK;
vec3 metal(vec3 n, vec3 v, mat3 R, vec3 f0, float r){ vec3 d = R * reflect(-v, n); float f = pow(1. - max(dot(n, v), 0.), 5.); return studio(d, r) * mix(f0, vec3(1.), f * .7); }
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec3 n = normalize(s.n + vec3(s.p * vec2(.42,.30), 0.) * s.n.z); vec2 p = s.uv * vec2(1., 1.4); float cav = s.cav; vec3 c; float dif = max(dot(n, l), 0.) * s.lit; float F = s.a.g, art = s.b.r, tx = s.b.g;
  float plate_ = smoothstep(.0,.006,-sdr(s.p - vec2(0.,-.4995), vec2(.418,.117), .024)); float low = max(F * (1. - art), plate_ * (1. - tx)) * smoothstep(.4,.9,s.n.z); /* the sunk grounds are darkened, so what stands on them is seen */
  float grain = vn(p * vec2(620., 16.)) - .5, fine = fbm(p * 22.), spot = .55 * fbm(p * 5.5) + .45 * fbm(p * 31.);
  if (K == 1) { float worn = smoothstep(-.01,.10,cav); float dirt = clamp(smoothstep(.05,-.08,cav) * .8 + .6 * smoothstep(.56,.36,spot) + low * .45, 0., 1.);
    n = normalize(n + (vec3(fine, fbm(p*22.+9.), 0.) - .48) * .16 + vec3(vn(p * 170.) - .5, vn(p * 170. + 4.) - .5, 0.) * .06); vec3 f0 = mix(vec3(.55,.27,.12), vec3(1.,.60,.33), worn * .7); c = metal(n, v, R, f0, .40) * 1.05 + f0 * dif * .26; c *= mix(vec3(1.), vec3(.30,.24,.20), dirt); c = mix(c, c * 1.35 + f0 * .06, tx);
    float crust = fbm(p * 9. + 3.) * .6 + fbm(p * 42.) * .42 + clamp(-cav * 2.4, -.16, .16) - .05 * art - .10 * smoothstep(.0,.35,textureLod(uB, s.uv, 3.5).g); float green = smoothstep(.590,.622,crust); c = mix(c, mix(vec3(.050,.125,.105), vec3(.16,.32,.26), fbm(p * 60.)) * (.30 + .75 * dif), green * .82); c *= 1. - .30 * smoothstep(.555,.590,crust) * (1. - green); }
  else if (K == 2) { n = normalize(n + vec3(0., grain, 0.) * .045); vec3 f0 = vec3(.90,.93,.97); c = metal(n, v, R, f0, .15) * 1.12 + f0 * dif * .15; c *= mix(1., .22, smoothstep(.01,-.08,cav)); c *= mix(vec3(1.), vec3(.30,.33,.39), low); }
  else if (K == 3) { n = normalize(n + vec3(grain, 0., 0.) * .018); vec3 f0 = vec3(1.,.70,.25); c = metal(n, v, R, f0, .12) * 1.45 + f0 * dif * .24; c = mix(c, c * vec3(.85,.52,.25), smoothstep(.02,-.08,cav)); c *= mix(vec3(1.), vec3(.42,.29,.17), low);
    vec2 q = p * 4.; q += .8 * vec2(fbm3(q + vec2(uTime * .20, 0.)), fbm3(q + vec2(4., -uTime * .17))); float run = fbm(q * 1.5 + vec2(-uTime * .30, uTime * .14)), hot = smoothstep(.34,.64,run);
    vec3 m = mix(vec3(1.0,.20,.015), vec3(2.0,.85,.16), hot); m = mix(m, vec3(2.6,1.95,.85), smoothstep(.54,.70,run)); float e = max(smoothstep(.15,.7,s.a.b), smoothstep(.1,.6,s.a.a) * (1. - F));
    float on = uInk * smoothstep(uFire + .02, uFire - .02, s.b.a); c = mix(c, c * .55, e * (1. - on)); c *= 1. - e * on; GLOW += m * (.70 + .7 * hot) * e * on; float g1 = textureLod(uA, s.uv, 3.4).b, g2 = textureLod(uA, s.uv, 5.4).b; GLOW += vec3(1.,.36,.05) * (g1 * .30 + g2 * .55) * (.35 + hot) * (1. - e) * on; GLOW += m * uHeat * (.10 + .9 * max(tx, s.b.r * .35)); }
  return c * (.62 + .38 * s.lit);
}`;
const PLAT = `
vec3 metal(vec3 n, vec3 v, mat3 R, vec3 f0, float r){ vec3 d = R * reflect(-v, n); float f = pow(1. - max(dot(n, v), 0.), 5.); return studio(d, r) * mix(f0, vec3(1.), f * .7); }
float plq(vec2 p){ return smoothstep(.0,.006,-sdr(p - vec2(0.,-.4995), vec2(.418,.117), .024)); }
/* cut stones set edge to edge: every facet faces its own way, and bends red, green and blue a little apart */
vec3 stones(vec2 p, vec3 v, mat3 R, float sc){ vec2 g = p * sc; vec2 i = floor(g), f = fract(g); float d1 = 8., d2 = 8.; vec2 id = i; vec2 rel = f; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o_ = vec2(x, y); vec2 q = o_ + .5 + (hash2(i + o_) - .5) * .42 - f; float d = dot(q, q); if (d < d1) { d2 = d1; d1 = d; id = i + o_; rel = -q; } else if (d < d2) d2 = d; }
  float a = atan(rel.y, rel.x) + hash(id) * 6.28, r = length(rel); float sec = floor(a / .7854); float mid_ = step(r, .20); vec2 fd = vec2(cos((sec + .5) * .7854 - hash(id) * 6.28), sin((sec + .5) * .7854 - hash(id) * 6.28)); float h = hash(id + sec * 3.7); vec3 n = normalize(vec3(fd * mix(.55 + .5 * h, .10, mid_) + (hash2(id + 4.) - .5) * .16, 1.));
  vec3 c; vec3 k = vec3(fd, 0.) * .055; c.r = studio(R * reflect(-v, normalize(n + k)), .015).r; c.g = studio(R * reflect(-v, n), .015).g; c.b = studio(R * reflect(-v, normalize(n - k)), .015).b; float set = smoothstep(.0,.10, sqrt(d2) - sqrt(d1)); return (vec3(.17,.185,.205) * (.6 + .8 * h) + c * .95) * mix(.25, 1., set); }
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec3 n = normalize(s.n + vec3(s.p * vec2(.42,.30), 0.) * s.n.z); vec2 p = s.uv * vec2(1., 1.4); float cav = s.cav, F = s.a.g, art = s.b.r, tx = s.b.g, ink = smoothstep(.15,.7,s.a.b) * F, up = smoothstep(.3,.8,s.n.z); float dif = max(dot(n, l), 0.) * s.lit; float pl = plq(s.p); float grain = vn(p * vec2(620., 16.)) - .5; vec3 c; vec3 V = R * vec3(0.,0.,1.);
  float fr = (1. - F) * (1. - pl) ; vec3 white = metal(n, v, R, vec3(.93,.955,1.), .075) * 1.45 + vec3(.95,.98,1.) * (.022 + dif * .11);
#if VAR == 1 /* true platinum: a cold white mirror, the figure a line of diamonds in it */
  vec3 satin = metal(normalize(n + vec3(0., grain, 0.) * .06), v, R, vec3(.50,.53,.58), .34) * .80 + vec3(.40,.43,.48) * dif * .16; c = white; c = mix(c, satin * mix(.30, .16, smoothstep(.2,.75,length(p - CEN))), F * (1. - art) * up); c = mix(c, satin * .62, F * art * (1. - ink) * up); c = mix(c, satin * .42, pl * (1. - tx) * up); c *= mix(1., .28, smoothstep(.01,-.08,cav));
  vec3 g = stones(p, v, R, 54.); c = mix(c, g * 1.75 + .05, ink); float bd = -sdr(s.p, HS, CR), rim_ = fr * smoothstep(.030,.035,bd) * smoothstep(.072,.067,bd) * smoothstep(.0,.03,cav); c = mix(c, stones(p, v, R, 88.) * 1.5, rim_ * .85); c = mix(c, white * 1.05 + .07, tx);
#elif VAR == 2 /* black platinum: the figure in white metal, and a fine engine turning that only shows as the light goes over it */
  vec3 blk = metal(n, v, R, vec3(.050,.054,.064), .09) * 1.25 + vec3(.006,.007,.010); float line_ = s.a.a * F * (1. - art); float w = dot(p, vec2(.80,.60)); float pass = fract(uTime * .11 + V.x * .55 + V.y * .35) * 2.6 - .7; float sw = exp(-pow((w - pass) / .16, 2.)) + .45 * exp(-pow((w - pass + .42) / .07, 2.)); 
  c = blk; c += vec3(.86,.91,1.) * line_ * (.060 + 1.05 * sw) * up; c += vec3(.55,.62,.75) * sw * .035 * F * (1. - art); float edge = max(smoothstep(.02,.075,cav), 0.); c = mix(c, white * .92, fr * edge * up); c = mix(c, blk * 1.15 + vec3(.012,.013,.016), F * art * (1. - ink)); c = mix(c, white * 1.08 + .05, ink); c = mix(c, white * 1.05 + .07, tx); c *= mix(1., .55, smoothstep(.0,-.10,cav));
#else /* platinum round a dial of deep blue glass over a sunburst: the light turns on it as on a fine watch */
  vec2 z = p - CEN; float rr = length(z); vec2 T = z / max(rr, 1e-4); vec3 hv = normalize(l + v), hv2 = normalize(transpose(R) * normalize(vec3(.75,.12,.66)) + v); float ray = .72 + .56 * vn(vec2(atan(T.y, T.x) * 95., 2.)); float s1 = pow(max(1. - pow(dot(T, normalize(hv.xy + 1e-4)), 2.), 0.), 9.), s2 = pow(max(1. - pow(dot(T, normalize(hv2.xy + 1e-4)), 2.), 0.), 16.);
  float fall = smoothstep(.62,.05,rr); vec3 deep = mix(vec3(.0035,.010,.030), vec3(.010,.060,.150), fall); vec3 dial = deep + vec3(.035,.20,.42) * (s1 * .95 + s2 * .75) * ray * (.30 + .70 * fall); dial += studio(R * reflect(-v, normalize(vec3(s.p * vec2(.30,.22), 1.))), .02) * .020;
  c = white; c = mix(c, dial, F * (1. - art) * up); c = mix(c, dial * .55 + vec3(.004,.012,.030), F * art * (1. - ink) * up); c = mix(c, dial * .0 + deep * .8 + studio(R * reflect(-v, n), .05) * .05, pl * (1. - tx) * up); c *= mix(1., .30, smoothstep(.01,-.08,cav) * (1. - F * (1. - art))); c = mix(c, white * 1.08 + mix(.045, .075, tx), max(ink, tx));
#endif
  return c * (.66 + .34 * s.lit);
}`;
FIN.plat1 = "#define VAR 1\n" + PLAT;
FIN.plat2 = "#define VAR 2\n" + PLAT;
FIN.plat3 = "#define VAR 3\n" + PLAT;
FIN.stone = `
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec2 p = s.uv * vec2(1., 1.4); float big = fbm(p * 5.), mid = fbm(p * 24.), pit = smoothstep(.36,.27,fbm3(p * 70.)) , cav = s.cav;
  vec2 e = vec2(.0016, 0.); float g0 = fbm(p * 60.); vec3 n = normalize(s.n + vec3(g0 - fbm((p + e.xy) * 60.), g0 - fbm((p + e.yx) * 60.), 0.) * 3.2);
  vec3 alb = mix(vec3(.17,.158,.142), vec3(.36,.335,.295), big); alb *= .72 + .5 * mid; alb = mix(alb, vec3(.42,.40,.36), .35 * smoothstep(.56,.72,fbm(p*13.+4.))); alb *= 1. - .45 * pit; alb = mix(alb, alb * vec3(.52,.50,.47), smoothstep(.0,-.10,cav)); alb = mix(alb, alb * 1.35, smoothstep(.02,.11,cav));
  float bed = smoothstep(.05,-.05,cav) * .75 + .55 * max(s.n.y, 0.) + .25 * s.a.g * (1. - s.b.r); float moss = smoothstep(.735,.80, bed * .52 + fbm(p * 6. + 2.) * .80 + .22 * (mid - .5) - .5 * s.b.g - .10 * s.b.r - .16 * smoothstep(.0,.35,textureLod(uB, s.uv, 3.5).g));
  vec3 mg = mix(vec3(.012,.020,.006), vec3(.066,.082,.020), fbm3(p * 70.)) * (.55 + .7 * vn(p * 38.)); alb = mix(alb, mg, moss); n = normalize(mix(n, normalize(s.n + vec3(fbm3(p*85.)-.5, fbm3(p*85.+8.)-.5, 0.) * 1.8), moss));
  float pl = smoothstep(.0,.006,-sdr(s.p - vec2(0.,-.4995), vec2(.418,.117), .024)); alb *= 1. - .62 * pl * (1. - s.b.g); alb = mix(alb, vec3(.52,.49,.43), .7 * s.b.g); alb *= 1. - .34 * s.a.g * (1. - s.b.r); float lich = smoothstep(.70,.74,fbm(p * 15. + 21.)) * (1. - moss); alb = mix(alb, vec3(.36,.27,.09), lich * .6);
  float dif = max(dot(n, l), 0.) * s.lit; vec3 N = R * n; vec3 amb = mix(vec3(.17,.15,.13), vec3(.34,.40,.50), .5 + .5 * N.y); float ao = mix(.35, 1., smoothstep(-.14,.05,cav));
  return alb * (vec3(1.55,1.40,1.18) * dif + amb * ao * 1.05) + .05 * studio(R * reflect(-v, n), .7) * (1. - moss);
}`;
FIN.water = `
vec3 cau(vec2 p, float t){ vec2 q = p * 6.2 - 250.; vec2 i = q; float c = 1.; for (int n = 0; n < 5; n++) { float tt = t * (1. - 3.5 / float(n + 1)); i = q + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x)); c += 1. / length(vec2(q.x / (sin(i.x + tt) / .0052), q.y / (cos(i.y + tt) / .0052))); } c /= 5.; c = 1.17 - pow(max(c, 0.), 1.4); return vec3(pow(abs(c), 7.)); }
float wav(vec2 p){ float t = uTime; return .5 * sin(p.x * 9. + p.y * 5. + t * 1.1 + 2. * vn(p * 3. + t * .2)) + .4 * sin(p.y * 14. - p.x * 6. - t * 1.4 + 3. * vn(p * 4. - t * .17)) + .7 * vn(p * 11. + vec2(t * .5, -t * .4)); }
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec2 p = s.p + vec2(.5,.7); float e = .004; float w0 = wav(p); vec2 g = vec2(wav(p + vec2(e, 0.)) - w0, wav(p + vec2(0., e)) - w0) / e; vec3 nw = normalize(vec3(-g * .016, 1.));
  vec3 rf = refract(-v, nw, 1. / 1.33); vec2 off = rf.xy / max(-rf.z, .2); /* down through the water to what lies on its bed */
  float z = 0.; vec2 q = s.p; for (int i = 0; i < 22; i++) { vec2 uv = vec2(q.x + .5, .5 - q.y / 1.4); float d = (1. - min(texture(uA, uv).r, 1.)) * .085; if (z >= d) break; z += .0042; q = s.p + off * z; }
  vec2 uv = vec2(q.x + .5, .5 - q.y / 1.4); vec4 a = texture(uA, uv), b = texture(uB, uv); float t = 1.6 / 1040.; vec3 nb = normalize(vec3(hAt(uv - vec2(t, 0.)) - hAt(uv + vec2(t, 0.)), hAt(uv + vec2(0., t / 1.4)) - hAt(uv - vec2(0., t / 1.4)), .16)); float cav = a.r - textureLod(uA, uv, 4.5).r;
  vec2 P = q + vec2(.5,.7); float sand = fbm(P * 90.); vec3 alb = mix(vec3(.80,.74,.58), vec3(.55,.50,.40), sand) * (.86 + .3 * fbm3(P * 6.)); alb = mix(alb, vec3(.93,.95,.90), max(b.r * .75, b.g)); alb *= mix(1., .5, smoothstep(.0,-.12,cav));
  float ca = min(cau(P * 1.35, uTime * .55 + 8.).x, 1.4), ca2 = min(cau(P.yx * 2.1 + 3., uTime * .45).x, 1.); float dif = max(dot(nb, normalize(vec3(-.45,.62,.65))), 0.);
  vec3 lig = vec3(.30,.42,.50) * .42 + dif * vec3(.95,.98,.92) * .30 + (ca * 2.3 + ca2 * .7) * vec3(1.,1.,.88) * (.30 + .70 * dif);
  float dep = z * 3.6 + .10 * smoothstep(.75,.15,a.r) * (1. - b.r * .55) + .012; vec3 c = alb * lig * exp(-dep * vec3(15.,5.0,2.7)); c += vec3(.0,.075,.125) * (1. - exp(-dep * 9.)); c = mix(c, c + vec3(.34,.40,.36) * (.7 + .5 * dif), b.g); c = mix(c, c * 1.15 + vec3(.20,.27,.25), .75 * smoothstep(.1,.7,a.b) * a.g);
  float edge = smoothstep(.030, .0, -sdr(s.p, HS, CR)); vec3 n2 = normalize(mix(nw, s.n, edge)); float fr = .02 + .98 * pow(1. - max(dot(n2, v), 0.), 5.); c = mix(c, c * 1.25 + vec3(.04,.16,.18), edge * .8);
  vec3 rl = R * reflect(-v, normalize(vec3(-g * .011, 1.))); float sp = pow(max(dot(rl, normalize(vec3(-.42,.52,.95))), 0.), 90.) + .6 * pow(max(dot(rl, normalize(vec3(.62,.16,.95))), 0.), 110.); c += vec3(1.,.98,.92) * sp * .16 * (1. - edge) + studio(R * reflect(-v, n2), .12) * (fr * .6 + .05 * edge); return c;
}`;
FIN.ember = `
vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p), mr, mg; float md = 8.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + hash2(i + g) * .86 + .07 - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } } float id = hash(i + mg + 3.); md = 8.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), r = g + hash2(i + g) * .86 + .07 - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return vec3(md, id, 0.); }
vec3 fire(float h){ return vec3(1.9,.0,.0) * smoothstep(.0,.35,h) + vec3(.35,.62,.0) * smoothstep(.18,.72,h) + vec3(.1,.55,.42) * smoothstep(.66,1.1,h); }
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec2 p = s.uv * vec2(1., 1.4); vec2 w = p + .030 * (vec2(fbm(p * 9.), fbm(p * 9. + 5.)) - .5) * 2.; vec3 a = vor(w * 7.5), b = vor(w * 19. + 3.); float plq = smoothstep(.0,.01,-sdr(s.p - vec2(0.,-.4995), vec2(.418,.117), .024)); float quiet = max(max(s.b.g, plq), s.a.g * (.80 + .2 * s.b.r));
  float br = .5 + .5 * sin(uTime * .9 + 6. * fbm3(p * 2.2) ); float heat = .45 + .75 * fbm3(p * 3. + vec2(uTime * .07, -uTime * .12)); heat *= .82 + .3 * br;
  float wide = mix(.050, .012, quiet) * (.45 + .95 * heat); float c1 = smoothstep(wide, wide * .12, a.x), c2 = smoothstep(.055 * heat, .0, b.x) * .55 * (1. - quiet) * smoothstep(.42,.70,fbm3(p*4.+2.));
  float crack = max(c1 * (1. - .75 * quiet), c2); float plate_ = smoothstep(.0,.16,a.x); vec3 n = normalize(s.n + vec3(fbm(p*48.) - .47, fbm(p*48.+7.) - .47, 0.) * .85 + vec3(dFdx(plate_), -dFdy(plate_), 0.) * -1.2 * (1. - quiet));
  vec3 alb = mix(vec3(.006,.0055,.0065), vec3(.017,.015,.0155), fbm(p * 48.)) * (.65 + .8 * a.y); alb = mix(alb, vec3(.070,.056,.050), .6 * max(smoothstep(.02,.10,s.cav), 0.)); float dif = max(dot(n, l), 0.) * s.lit;
  vec3 c = alb * (vec3(2.4,2.15,1.95) * dif + .28) + .055 * studio(R * reflect(-v, n), .42) * (.5 + .5 * s.lit) * vec3(1.,.95,.92);
  float line = smoothstep(.15,.7,s.a.b), g1 = textureLod(uA, s.uv, 3.2).b, g2 = textureLod(uA, s.uv, 5.2).b; float ht = heat * (.80 + .3 * fbm3(p * 14. - vec2(0., uTime * .5)));
  c = mix(c, vec3(.02), crack * .7); c += fire(crack * ht * 1.05) * crack; c += vec3(1.,.21,.03) * exp(-a.x * 16.) * .20 * heat * (1. - .6 * quiet);
  c = mix(c, fire(.50 + ht * .62) * .92, line * .93); c += vec3(1.,.30,.05) * (g1 * .42 + g2 * .55) * heat * (1. - line);
  float t = smoothstep(.2,.8,s.b.g); c = mix(c, fire(.42 + ht * .50) * .95, t * .95); c += vec3(1.,.28,.04) * textureLod(uB, s.uv, 4.).g * .30 * (1. - t); return c;
}`;
FIN.aurora = `
/* curtains of light hung one behind another inside the ice: each has a bright lower hem that wanders, and fine rays that rise from it */
vec3 curtain(vec2 q, float k){ float t = uTime * .22; float x = q.x * 1.25 + k * 1.7; float hem = .30 + .30 * (fbm3(vec2(x * 1.15 + t * .45, k * 3.1 + t * .16)) - .5) * 2. + .10 * sin(x * 4.2 + t * 1.7 + k * 2.) - .05 * k; float y = q.y - hem;
  float fold = x * 15. + 9. * fbm3(vec2(x * 1.6 - t * .5, k * 5. + t * .25)); float ray = .34 + .66 * sq(vn(vec2(fold, k * 9. + t * .7))); ray *= .62 + .55 * vn(vec2(fold * 3.4, k + t)); float tall = .24 + .34 * fbm3(vec2(x * 1.4 + t * .3, k * 2. + 4.));
  float b = smoothstep(-.028,.018,y) * exp(-max(y, 0.) / tall) * ray; b += .5 * exp(-sq((y - .015) / .022)) * ray; float hu = clamp(y / (tall * 1.9), 0., 1.); vec3 c = mix(vec3(.10,1.,.52), vec3(.10,.68,.92), smoothstep(.10,.42,hu)); c = mix(c, vec3(.62,.24,.98), smoothstep(.34,.72,hu)); c = mix(c, vec3(1.,.25,.62), smoothstep(.72,1.,hu)); c = mix(c, vec3(.95,.35,.62), .55 * exp(-sq((y + .012) / .012)));
  return c * b; }
vec3 glow(vec2 q){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += curtain(q, float(i)) * .55; return c; }
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec2 p = s.uv * vec2(1., 1.4); vec3 rf = refract(-v, normalize(s.n * vec3(.8,.8,1.)), 1. / 1.31); vec2 d = rf.xy / max(-rf.z, .25); vec2 q0 = vec2(s.p.x + .5, s.p.y + .7);
  vec3 c = mix(vec3(.010,.020,.055), vec3(.018,.045,.095), smoothstep(1.3,.0,q0.y)); vec3 sum = vec3(0.); for (int i = 0; i < 6; i++) { float k = float(i); vec2 q = q0 + d * (.03 + .055 * k); sum += curtain(vec2(q.x, q.y * .86 - .04), k) * (1. - .09 * k); }
  vec2 sq0 = q0 + d * .42; for (int i = 0; i < 2; i++) { float sc = 30. + 34. * float(i); vec2 id = floor(sq0 * sc), f = fract(sq0 * sc) - .5; float h = hash(id + float(i) * 9.); c += step(.80, h) * smoothstep(.16,.0,length(f - (hash2(id) - .5) * .6)) * vec3(.75,.86,1.) * (.35 + .65 * hash(id + 2.)) * (.7 + .3 * sin(uTime * 2. + h * 60.)); }
  sum = 1.15 * (1. - exp(-sum * .85)); c += sum; /* the ice: fine feathers of frost, thicker on the frame, lit from inside */
  float fea = fbm(p * vec2(18., 40.) + 3. * fbm(p * 7.)); float out_ = 1. - s.a.g; vec3 in_ = glow(vec2(q0.x, q0.y * .86 - .04)); vec3 soft = in_ * .42 + vec3(.03,.075,.12);
  c = mix(c, c * .55 + soft * (.25 + .5 * smoothstep(.40,.75,fea)), out_ * .75); float fig = s.b.r; c = mix(c, c * .55 + soft * .35 + vec3(.01,.03,.05), fig * .5); c *= 1. - .45 * smoothstep(.0,.006,-sdr(s.p - vec2(0.,-.4995), vec2(.418,.117), .024)) * (1. - s.b.g);
  float ln = smoothstep(.1,.7,s.a.b); vec3 ice = vec3(.62,.93,.95) * .75 + in_ * .55; c = mix(c, ice, ln * .82); c += (in_ * .9 + vec3(.12,.40,.42)) * textureLod(uA, s.uv, 4.).b * .42 * (1. - ln);
  float tx = smoothstep(.2,.8,s.b.g); c = mix(c, vec3(.80,.97,.98) * (.80 + .15 * s.n.y), tx * .92);
  vec3 r = R * reflect(-v, s.n); float fr = .035 + .9 * pow(1. - max(dot(s.n, v), 0.), 4.); c += studio(r, .05) * (fr + .035) * .5; vec3 rim = vec3(max(s.n.y, 0.) * .5 + max(-s.n.y, 0.) * .9); c += rim * (in_ + vec3(.03,.16,.15)) * .55; return c * (.86 + .14 * s.lit);
}`;
FIN.sky = `
const int K = RANK;
float rid(float x, float s){ float a = .5, h = 0.; for (int i = 0; i < 6; i++) { h += a * (1. - abs(2. * vn(vec2(x, s + float(i) * 3.)) - 1.)); x *= 2.05; a *= .47; } return h; }
vec3 SUN(){ return K == 1 ? vec3(.30,.36,0.) : K == 2 ? vec3(.80,1.02,0.) : K == 3 ? vec3(.68,.37,0.) : vec3(.76,1.02,0.); }
vec3 skyc(vec2 q){ float y = clamp((q.y - .26) / .85, 0., 1.);
  if (K == 1) { vec3 c = mix(vec3(.93,.70,.62), vec3(.62,.62,.80), smoothstep(0.,.42,y)); c = mix(c, vec3(.30,.38,.62), smoothstep(.35,1.,y)); return c + vec3(.45,.28,.10) * exp(-6. * length((q - SUN().xy) * vec2(.8,1.3))); }
  if (K == 2) { vec3 c = mix(vec3(.62,.82,.95), vec3(.16,.44,.86), smoothstep(0.,.65,y)); return mix(c, vec3(.05,.25,.70), smoothstep(.55,1.,y)) + vec3(.5,.45,.3) * exp(-5. * length(q - SUN().xy)); }
  if (K == 3) { vec3 c = mix(vec3(1.35,.62,.16), vec3(1.05,.28,.24), smoothstep(0.,.26,y)); c = mix(c, vec3(.55,.17,.46), smoothstep(.20,.55,y)); c = mix(c, vec3(.13,.10,.36), smoothstep(.5,1.,y)); return c + vec3(1.,.55,.15) * exp(-5.5 * length((q - SUN().xy) * vec2(.7,1.4))); }
  vec3 c = mix(vec3(.10,.22,.36), vec3(.035,.07,.21), smoothstep(0.,.4,y)); return mix(c, vec3(.012,.018,.085), smoothstep(.3,1.,y)); }
float cloudf(vec2 p){ return fbm(p + .45 * vec2(fbm3(p * 1.3 + 3.), fbm3(p * 1.3 + 9.))); }
vec3 scene(vec2 q0, vec2 d){ /* q in the window's own measure, d how far the eye has moved; every layer slides by its own depth */
  vec2 q = q0 + d * .60; vec3 c = skyc(q); vec2 S = SUN().xy;
  if (K == 4) { vec2 m = mat2(.80,.60,-.60,.80) * (q - vec2(.45,.80)); float band = exp(-sq(m.y * 4.2 + .5 * (fbm3(m * 3.) - .5))); float dust = fbm(m * 6. + 4.); c += band * mix(vec3(.24,.22,.52), vec3(.74,.50,.60), fbm(m * 4.)) * (1.15 - 1.25 * smoothstep(.45,.68,dust) * exp(-sq(m.y * 8.))) * .95;
    for (int i = 0; i < 4; i++) { float sc = 20. + 21. * float(i); vec2 id = floor(q * sc), f = fract(q * sc) - .5; float h = hash(id + float(i) * 7.), b = pow(hash(id + 4.), 3.); float D = length(f - (hash2(id + 1.) - .5) * .7); c += step(.60 - band * .25, h) * (smoothstep(.06 + .13 * b, .0, D) * (.35 + 1.3 * b) + .22 * b * exp(-D * 9.)) * mix(vec3(.72,.84,1.), vec3(1.,.86,.7), hash(id + 8.)) * (.7 + .3 * sin(uTime * (1. + 3. * h) + h * 50.)); }
    float mo = length(q - S) / .062; vec2 mq = (q - S) / .062; if (mo < 1.) { vec3 mn = vec3(mq, sqrt(1. - mo * mo)); float ph = smoothstep(-.05,.28,dot(mn, normalize(vec3(-.75,.35,.45)))); vec3 mc = vec3(.97,.95,.86) * (.72 + .34 * smoothstep(.35,.65,fbm(mq * 2.2 + 5.))); c = mix(c, mc * ph + vec3(.05,.07,.13) * (1. - ph), smoothstep(1.,.95,mo)); } c += vec3(.40,.50,.75) * .32 * exp(-max(mo - 1., 0.) * .8) * step(1., mo); }
  else if (K != 2) { float D = length(q - S) / (K == 1 ? .055 : .085); c += (K == 1 ? vec3(.9,.72,.45) : vec3(1.3,.95,.40)) * smoothstep(1.,.90,D); }
  /* clouds */
  if (K == 2) { for (int i = 0; i < 2; i++) { float k = float(i); vec2 u = q0 + d * (.50 - .12 * k) + vec2(uTime * (.004 + .004 * k), 0.); vec2 w = u * vec2(2.4,4.2) + k * 7.; float bot = .62 + .22 * k; float den = cloudf(w) + .20 * smoothstep(.0,.05,u.y - bot) - .95 * smoothstep(.10,.34,u.y - bot) - 3. * smoothstep(.02,-.03,u.y - bot); float a = smoothstep(.50,.60,den); float up = cloudf(w + vec2(.16,.42)); float li = clamp(.62 + (den - up) * 1.6 + 1.1 * (u.y - bot), 0., 1.2); c = mix(c, mix(vec3(.55,.66,.82), vec3(1.0,.985,.95), li), a * .96); } }
  if (K == 3) { vec2 u = q0 + d * .48 + vec2(uTime * .005, 0.); float den = cloudf(u * vec2(2.0,7.5) + 2.); float a = smoothstep(.46,.72,den) * smoothstep(.34,.50,u.y); float un = clamp((den - cloudf(u * vec2(2.0,7.5) + 2. + vec2((S.x - u.x) * .7, -.42))) * 2.6 + .45, 0., 1.); c = mix(c, mix(vec3(.30,.11,.32), vec3(1.4,.62,.26), un), a * .93); }
  if (K == 1) { vec2 u = q0 + d * .48 + vec2(uTime * .004, 0.); float a = smoothstep(.50,.78,cloudf(u * vec2(1.6,8.) + 5.)) * smoothstep(.36,.6,u.y); c = mix(c, vec3(.98,.76,.72), a * .55); }
  vec3 air = skyc(vec2(q.x, .27)); vec3 warm = K == 1 ? vec3(1.,.70,.58) : K == 2 ? vec3(1.,.97,.88) : K == 3 ? vec3(1.6,.62,.26) : vec3(.42,.52,.80); vec3 cool = K == 1 ? vec3(.30,.33,.50) : K == 2 ? vec3(.22,.36,.52) : K == 3 ? vec3(.24,.10,.28) : vec3(.020,.035,.085);
  float water = .250;
  for (int i = 0; i < 4; i++) { float k = float(i), dep = .44 - .11 * k; vec2 u = q0 + d * dep; float yy = u.y; float base = .235 + d.y * 0.; float fr = 2.2 + .7 * k; float r = rid(u.x * fr + k * 5.7, k * 11.); float hgt = base + (.40 - .095 * k) * pow(r, 2.) * (i == 3 ? .40 : 1.) + (i == 3 ? .02 + .10 * smoothstep(.30,.0,abs(u.x)) + .13 * smoothstep(.72,1.05,u.x) : 0.);
    float h0 = hgt; if (i == 3) { float tr = u.x * 46.; float cell = floor(tr); float tf = fract(tr) - .5; float th = (.018 + .034 * hash(vec2(cell, 3.))); hgt += th * (1. - 2. * abs(tf)); }
    if (yy < hgt && yy > base - .01) { float e = .006; float sl = (pow(rid((u.x + e) * fr + k * 5.7, k * 11.), 2.) - pow(rid((u.x - e) * fr + k * 5.7, k * 11.), 2.)) / e; float face = fbm(vec2(u.x * 19. + (h0 - yy) * 7., yy * 26.) + k * 4.); float li = clamp(.46 + .16 * sl * (S.x > u.x ? 1. : -1.) + 1.2 * (face - .47), 0., 1.); vec3 m = mix(cool, mix(cool, warm, .72), li);
      float snow = (i < 2 ? 1. : 0.) * smoothstep(.085 + .05 * k, .02, hgt - yy + .09 * (face - .5)) * smoothstep(.40,.50,hgt); m = mix(m, mix(cool * 1.9, warm * 1.02, li), snow * .85); if (i == 3) m = mix(cool * .42, warm * vec3(.24,.30,.16), li * .55); if (i == 2) m *= vec3(.72,.82,.72);
      float haze = (K == 1 ? .74 : K == 2 ? .52 : K == 3 ? .50 : .50) * (1. - k * .29) + (K == 1 ? .35 : .16) * smoothstep(.12,.0,yy - base); c = mix(m, air, clamp(haze, 0., .95)); } }
  vec2 u = q0 + d * .10; if (u.y < .235) { /* the lake gives it back */ float dy = .235 - u.y; float rp = (vn(vec2(u.x * 26. + uTime * .3, dy * 190. - uTime * .9)) - .5) * (.012 + .10 * dy); vec2 m = vec2(u.x + rp, .235 + dy * 1.55); vec3 rc = skyc(m); float hm = .235 + .40 * sq(rid((m.x) * 2.2, 0.)); float h2 = .235 + .21 * sq(rid(m.x * 3.6 + 11.4, 22.)); rc = mix(mix(cool, warm, .30), rc, smoothstep(-.012,.012,m.y - hm)); rc = mix(mix(cool * .55, warm * .2, .3), rc, smoothstep(-.012,.012,m.y - h2)); rc *= K == 4 ? .8 : .82; float path = exp(-sq((m.x - S.x) / (.05 + .25 * dy))) * smoothstep(.46,.62,vn(vec2(u.x * 22., dy * 170. - uTime * 1.2))); c = rc + path * warm * (K == 2 ? .18 : K == 4 ? .55 : .75); }
  /* reeds and grass at the very front */
  vec2 g = q0 - d * .10; float gb = .0; for (int i = 0; i < 3; i++) { float k = float(i); float sc = 34. + 16. * k; float x = g.x * sc + k * 3.3, id = floor(x); float hh = (.05 + .11 * hash(vec2(id, k))) * (.35 + .9 * smoothstep(.30,.0,abs(abs(g.x - .5) - .5))) ; float bend = (hash(vec2(id, 7. + k)) - .5) * 1.1 + .16 * sin(uTime * 1.1 + id); float u0 = clamp(g.y / hh, 0., 1.); float dx = abs(fract(x) - .5 - bend * u0 * u0 * .5); gb = max(gb, step(g.y, hh) * smoothstep(.17 * (1. - u0) + .02, .10 * (1. - u0), dx)); }
  c = mix(c, mix(cool * .28, warm * vec3(.20,.26,.10), K == 4 ? .10 : .35), gb); return c; }
vec3 shade(Hit s, vec3 v, vec3 l, mat3 R){
  vec2 q = vec2((s.p.x + .5 - .0788) / .8423, (s.p.y + .7 - .35) / .8423); vec2 d = -(v.xy / max(v.z, .3)); vec3 c; float F = s.a.g;
  vec3 deep = K == 1 ? vec3(.36,.27,.40) : K == 2 ? vec3(.07,.24,.50) : K == 3 ? vec3(.36,.09,.17) : vec3(.055,.075,.27); vec3 lite = K == 1 ? vec3(1.,.86,.78) : K == 2 ? vec3(.90,.97,1.) : K == 3 ? vec3(1.,.78,.42) : vec3(.80,.89,1.);
  if (F > .5) { c = scene(q, d); vec2 uv = vec2(s.p.x + .5, .5 - s.p.y / 1.4) + vec2(d.x, -d.y / 1.4) * .030; vec2 us = uv + vec2(-.008,-.007); float ink = smoothstep(.12,.75,texture(uA, uv).b), sh = textureLod(uA, us, 2.6).b, g1 = textureLod(uA, uv, 2.6).b, g2 = textureLod(uA, uv, 4.6).b, fig = texture(uB, uv).r;
    c *= 1. - .16 * fig; c *= 1. - min(.72, 1.0 * sh) * (K == 4 ? .4 : 1.); float br = .90 + .10 * sin(uTime * 1.1 + 5. * q.x + 3. * q.y), core = smoothstep(.45,.95,textureLod(uA, uv, 2.8).b); vec3 li = mix(lite, vec3(1.,.985,.95), .25 + .6 * core) * 1.45; c += lite * (g1 * .22 + g2 * .42) * br * (K == 2 ? .30 : K == 1 ? .35 : .85); c = mix(c, li * br, ink * mix(.74, .97, core));
    vec3 r = R * reflect(-v, vec3(0.,0.,1.)); c += studio(r, .02) * .05; }
  else { vec3 n = normalize(s.n + vec3(s.p * vec2(.40,.28), 0.) * s.n.z); vec3 r = R * reflect(-v, n); float dif = max(dot(n, l), 0.) * s.lit; float y = s.p.y / 1.4 + .5; vec3 body = mix(deep * .72, deep * 1.25, y); c = body * (.52 + .95 * dif); float fr = .05 + .85 * pow(1. - max(dot(n, v), 0.), 4.); c += studio(r, .10) * (fr + .16) * mix(vec3(1.), lite, .5); c *= 1. - .35 * smoothstep(.0,.006,-sdr(s.p - vec2(0.,-.4995), vec2(.418,.117), .024)) * (1. - s.b.g); c *= mix(.55, 1., smoothstep(-.12,.02,s.cav));
    float tx = smoothstep(.2,.8,s.b.g); vec3 tc = lite * (.55 + .55 * dif + .25 * studio(r, .3).g); c = mix(c, tc, tx * .94); }
  return c;
}`;
const MAIN = `
vec3 tone(vec3 c){ c = max(c, 0.); c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(.4545)); }
/* light in the lines: it runs along them like a fuse, brightest at its head */
void lineLight(Hit s){ float ink = smoothstep(.15,.7,s.a.b), arr = s.b.a, on = smoothstep(uFire + .012, uFire - .012, arr), head = exp(-abs(uFire - arr) * 26.) * step(arr, uFire + .02); float g1 = textureLod(uA, s.uv, 3.).b, g2 = textureLod(uA, s.uv, 5.2).b; vec2 p = s.uv * vec2(1., 1.4); float ar2 = textureLod(uB, s.uv, 4.).a, on2 = smoothstep(uFire + .05, uFire - .04, ar2);
  float fl = .72 + .56 * fbm3(p * 9. + vec2(uTime * .5, -uTime * .8)); float h = uFireAmt * (on * fl + head * 1.5); vec3 hot = vec3(1.7,.26,.03) * smoothstep(0.,.55,h) + vec3(.5,.85,.10) * smoothstep(.35,1.1,h) + vec3(.3,.7,.8) * smoothstep(1.1,2.2,h); GLOW += hot * ink + vec3(1.,.34,.06) * (g1 * .34 + g2 * .62) * uFireAmt * on2 * fl * (1. - ink);
  if (uEmber > 0.) { float e = smoothstep(.050,.012,arr), pu = .86 + .14 * sin(uTime * 2.1); GLOW += uEmber * pu * (e * ink * vec3(1.9,.70,.13) + vec3(1.,.36,.07) * (g1 * .45 + g2 * .9) * smoothstep(.095,.0,ar2)); }
}
void main(){
  vec2 fc = gl_FragCoord.xy; float mir = 1.; if (uMirror > 0.) { if (fc.y > uFloor) discard; float dn = uFloor - fc.y; mir = .46 * uMirror * exp(-dn / (uSize * .20)); fc.x += (vn(vec2(fc.x * 5. / uSize, dn * 60. / uSize)) - .5) * dn * .045; fc.y = 2. * uFloor - fc.y; } vec2 st = (fc - uAt) / uSize; /* card heights, from the card's own middle */ mat3 R = turn(); mat3 I = transpose(R);
  vec3 ro = vec3(0., 0., uDist), rd = normalize(vec3(st * 1.4, -uDist)); vec3 ro2 = I * (ro - vec3(0., uRise, 0.)), rd2 = I * rd;
  vec3 m = 1. / rd2, k = abs(m) * vec3(HS + .001, HZ + .001), t1 = -m * ro2 - k, t2 = -m * ro2 + k; float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z);
  float al = 0.; vec3 col = vec3(0.); float hitT = -1.; vec3 p; if (tn < tf) { float t = tn; for (int i = 0; i < 48; i++) { p = ro2 + rd2 * t; float d = slab(p); if (d < .00025) { hitT = t; break; } t += d; if (t > tf + .01) break; } }
  if (hitT > 0.) { al = 1.; vec2 e = vec2(.0006, 0.); vec3 ng = normalize(vec3(slab(p + e.xyy) - slab(p - e.xyy), slab(p + e.yxy) - slab(p - e.yxy), slab(p + e.yyx) - slab(p - e.yyx))); vec3 v = -rd2, l = I * LD; Hit s; s.p = p.xy; s.face = smoothstep(.5,.9,ng.z);
    vec2 q = p.xy; float z = 0.; 
    if (ng.z > .5) { vec2 dir = rd2.xy / max(-rd2.z, .15); /* into the relief, step by step */ float st0 = DEEP / 26., pz = 0., ph = 1.; for (int i = 0; i < 27; i++) { vec2 uv = vec2(q.x + .5, .5 - q.y / 1.4); float dd = (1. - min(hAt(uv), 1.2)) * DEEP; if (z >= dd) { float a = z - dd, b = ph; float w = clamp(b / (a + b + 1e-6), 0., 1.); z = pz + st0 * w; q = p.xy + dir * z; break; } ph = dd - z; pz = z; z += st0; q = p.xy + dir * z; } }
    s.p = p.xy; s.uv = vec2(q.x + .5, .5 - q.y / 1.4); vec2 g = s.uv; float px = max(1., 1040. / (uSize / 1.4) * .5); vec2 t = vec2(px / 1040., px / 1456.); float lod = log2(px);
    float hx = textureLod(uA, g - vec2(t.x, 0.), lod).r - textureLod(uA, g + vec2(t.x, 0.), lod).r, hy = textureLod(uA, g + vec2(0., t.y), lod).r - textureLod(uA, g - vec2(0., t.y), lod).r; vec3 nr = normalize(vec3(vec2(hx, hy) * DEEP * RELIEF / (2. * px / 1040.), 1.));
    s.n = normalize(mix(ng, normalize(vec3(ng.xy * 1.2 + nr.xy, ng.z * nr.z)), s.face)); s.a = texture(uA, g); s.b = texture(uB, g); s.h = s.a.r; s.cav = (textureLod(uA, g, lod).r - s.b.b) * s.face; if (ng.z < .4) { s.a.gba = vec3(0.); s.b.rg = vec2(0.); s.cav = 0.; }
    s.lit = 1.; if (ng.z > .5 && l.z > .05) { vec2 sd = vec2(l.x, -l.y / 1.4) / l.z; float h0 = s.a.r; float sh = 0.; for (int i = 1; i <= 14; i++) { float a = float(i) / 14. * .9; float hh = textureLod(uA, g + sd * DEEP * a, lod + a).r; sh = max(sh, (hh - h0 - a) * 7. / (.4 + 2. * a)); } s.lit = 1. - clamp(sh, 0., 1.) * .85; }
    s.v = v; col = shade(s, v, l, R); if (ng.z < .4) s.b.a = 9.;
    float lum = dot(col, vec3(.3,.59,.11)); col = mix(col, mix(vec3(lum), col, .42) * vec3(.62,.58,.54), uDull); col *= uTint; lineLight(s); }
  /* what is behind: a dark, quiet wall and the card's soft shadow on it */
  col = col * uShade + GLOW; vec3 soft = mix(col, .78 + .22 * (1. - exp(-(col - .78) / .22)), step(vec3(.78), col)); o = vec4((PAINTED ? soft : tone(col)) * al, al) * mir;
}`;
const BG = `#version 300 es
precision highp float; uniform vec2 uRes; uniform vec4 uCards[48]; uniform float uYaws[48]; uniform int uN; out vec4 o;
float sdr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23))) * 43758.5); }
void main(){ vec2 f = gl_FragCoord.xy; vec2 u = f / uRes; vec3 c = mix(vec3(.058,.066,.108), vec3(.110,.125,.190), smoothstep(1.2,.0,length((u - vec2(.42,.72)) * vec2(1.,.9)))); float s = 0.;
  for (int i = 0; i < uN; i++) { vec4 k = uCards[i]; vec2 p = (f - k.xy) / k.z * 1.4; float w = .5 * abs(cos(uYaws[i])) + .01; float d = sdr(p - vec2(.045,-.065), vec2(w, .7), .05); s = max(s, .62 * exp(-sq_(max(d + .03, 0.) * 9.))); s = max(s, .5 * smoothstep(.05,-.02,sdr(p - vec2(.014,-.02), vec2(w, .7), .05))); }
  o = vec4(c * (1. - s) + (hash(f) - .5) / 255., 1.); }`.replace(
  "void main",
  "float sq_(float x){ return x * x; }\nvoid main"
);
const KIND = {
  A1: ["metal", 1],
  A2: ["metal", 2],
  A3: ["metal", 3],
  A4: ["plat2", 4],
  A4a: ["plat1", 4],
  A4b: ["plat2", 4],
  A4c: ["plat3", 4],
  B1: ["stone", 1],
  B2: ["water", 2],
  B3: ["ember", 3],
  B4: ["aurora", 4],
  C1: ["sky", 1],
  C2: ["sky", 2],
  C3: ["sky", 3],
  C4: ["sky", 4],
};
const RELIEF = {
  metal: 1.15,
  plat1: 1.15,
  plat2: 1.1,
  plat3: 1.1,
  stone: 1.5,
  water: 1,
  ember: 1.1,
  aurora: 1,
  sky: 1,
};
const finOf = (k) => {
  const [f, r] = KIND[k];
  return FIN[f].replace(/RANK/g, r);
};
const fragOf0 = (k, cen) => {
  const [f, r] = KIND[k];
  return (
    COMMON +
    FIN[f].replace(/RANK/g, r) +
    MAIN.replace("RELIEF", RELIEF[f].toFixed(2)).replace(
      "PAINTED",
      f === "sky" || f === "aurora" ? "true" : "false"
    )
  );
};

/* the room: a dark wall with a pool of light on it, a dark polished floor, and one breath of light that can go out over both */
const ROOM = `#version 300 es
precision highp float; uniform vec2 uRes, uPoolAt; uniform vec3 uPool, uBreathC; uniform float uFloor, uPoolR, uBreath, uBreathA, uK, uShadow; out vec4 o; float hash(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec3 wall(vec2 f){ vec2 d = (f - uPoolAt) / uK; float r = length(d * vec2(1.,.86)); vec3 c = mix(vec3(.030,.036,.066), vec3(.012,.014,.030), clamp(r / 620., 0., 1.)); c += uPool * exp(-r * r / (uPoolR * uPoolR)); float b = (r - uBreath * 760.) / (90. + 170. * uBreath); c += uBreathC * uBreathA * (.62 * exp(-b * b) * exp(-r / 520.) + .16 * exp(-r * r / 90000.)); return c * (.95 + .10 * vn(f / uK * .02)); }
void main(){ vec2 f = gl_FragCoord.xy; vec3 c; if (f.y > uFloor) c = wall(f); else { float dn = (uFloor - f.y) / uK; vec2 m = vec2(f.x + (vn(vec2(f.x / uK * .10, dn * .35)) - .5) * dn * .25 * uK, uFloor + dn * 1.6 * uK); c = wall(m) * (.42 * exp(-dn / 130.) + .10) + vec3(.004,.005,.011); } vec2 sh = (f - vec2(uPoolAt.x, uFloor)) / uK; c *= 1. - .72 * uShadow * exp(-pow(abs(sh.x) / 165., 4.) - sh.y * sh.y / (sh.y < 0. ? 420. : 60.)); o = vec4(pow(c * (1. + 0.), vec3(.82)) + (hash(f) - .5) / 255., 1.); }`;

// the same shader for a relief of any size
const fragOf = (k, cen) =>
  fragOf0(k, cen)
    .replace(
      /textureLod\((uA|uB), ([a-z.]+), (\d\.\d)\)/g,
      "textureLod($1, $2, max(0., $3 + log2(uTW / 1040.)))"
    )
    .replace(/([\s(*/+-])1456\.(?=\s*[),;/])/g, "$1(uTW * 1.4)")
    .replace(/1040\. \/ \(uSize/g, "uTW / (uSize")
    .replace(/px \/ 1040\./g, "px / uTW")
    .replace(/log2\(uTW \/ uTW\)/g, "log2(uTW / 1040.)");

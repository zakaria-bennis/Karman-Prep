// The scenes of the descent (engine.ts, prelude.ts). All our own, drawn in code: no images, nothing copied,
// nothing man-made. Round two (2026-12-09, after "you can do a lot better"): every scene is a real place
// with crisp shapes and depth, not soft noise. Each is a tunnel you look down: the hole at its centre is the
// far end, the light comes from there, and things fade into that light the farther away they are.
//
// A scene is only ever seen between |p| = 0.21 (its hole) and about 1.9 (the screen's corners), so each is
// a fixed picture in that ring. `depth()` gives 0 at the screen's corners and 1 at its centre.

export type Chamber = { id: string; title: string; glsl: string };

/** Falling through a tunnel of cumulus towards the light. */
const CLOUDS = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float z = depth();
  float pl = pxLx(p);
  vec3 skyD = mix(vec3(0.36, 0.52, 0.80), vec3(1.0, 0.88, 0.66), pow(z, 2.0));
  vec3 skyN = mix(vec3(0.015, 0.025, 0.075), vec3(0.24, 0.27, 0.46), pow(z, 2.4));
  vec3 sky = mix(skyN, skyD, day);
  vec3 col = sky + stars(L, t, seed, 1.0 - day);
  for (int k = 0; k < 5; k++){
    float fk = float(k);
    float n = 9.0 - fk;
    float A = 0.085 + 0.018*fk;
    float x = L.y*n + seed.y*3.0 + fk*0.21 + t*0.004*(mod(fk, 2.0)*2.0 - 1.0);
    float hb = hash21(vec2(mod(floor(x), n), fk + seed.w*5.0));
    float b = -0.64 + 0.17*fk - A*semi(x)*(0.65 + 0.55*hb) - 0.4*A*semi(x*3.0 + 0.5) - 0.18*A*semi(x*7.0 + 0.2);
    float d = L.x - b;
    float inside = smoothstep(-pl*1.2, pl*1.2, d);
    float lit = exp(-max(d, 0.0)/0.04);
    float tex = wfbm(vec2(L.x*16.0 + fk*4.0, L.y*n*3.0), n*3.0);
    vec3 cD = mix(vec3(0.60, 0.65, 0.76), vec3(1.0, 0.97, 0.92), clamp(lit + 0.25*tex, 0.0, 1.0));
    vec3 cN = mix(vec3(0.04, 0.06, 0.13), vec3(0.58, 0.65, 0.82), clamp(lit*0.9 + 0.12*tex, 0.0, 1.0));
    vec3 cc = mix(cN, cD, day);
    float haze = mix(0.6, 0.0, fk/4.0);
    cc = mix(cc, sky, haze*(1.0 - 0.4*lit));
    col = mix(col, cc, inside);
  }
  return col;
}`;

/** Layer after layer of mountain ridges, round a low sun (by day) or the moon (by night). */
const RIDGES = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float z = depth();
  float pl = pxLx(p);
  vec3 skyD = mix(mix(vec3(0.42, 0.52, 0.74), vec3(0.98, 0.70, 0.52), smoothstep(0.2, 0.75, z)), vec3(1.0, 0.93, 0.70), smoothstep(0.75, 1.0, z));
  vec3 skyN = mix(mix(vec3(0.015, 0.02, 0.06), vec3(0.10, 0.13, 0.28), smoothstep(0.2, 0.8, z)), vec3(0.62, 0.68, 0.82), smoothstep(0.85, 1.0, z));
  vec3 sky = mix(skyN, skyD, day);
  vec3 col = sky + stars(L, t, seed, (1.0 - day)*(1.0 - z));
  for (int k = 0; k < 6; k++){
    float fk = float(k);
    float ph = seed.x*9.0 + fk*1.31 + t*0.002*(mod(fk, 2.0)*2.0 - 1.0);
    float n1 = 4.0 + fk, n2 = 11.0 + 2.0*fk;
    float prof = 0.55*pow(tri(L.y*n1 + ph), 1.6) + 0.3*tri(L.y*n2 + ph*2.3) + 0.15*wnoise(vec2(fk*5.0, L.y*90.0), 90.0);
    float b = -0.63 + 0.145*fk - (0.09 + 0.014*fk)*prof;
    float d = L.x - b;
    float inside = smoothstep(-pl, pl, d);
    float f = fk/5.0;
    vec3 near = mix(vec3(0.02, 0.03, 0.075), vec3(0.07, 0.16, 0.22), day);
    vec3 lc = mix(sky, near, 0.32 + 0.68*f);
    vec3 mist = mix(sky, vec3(1.0), 0.15*day);
    lc = mix(lc, mist, smoothstep(0.0, 0.16, d)*0.22*(1.0 - f*0.6));
    vec3 rimC = mix(vec3(0.75, 0.8, 0.95), vec3(1.0, 0.82, 0.55), day);
    lc += rimC*exp(-max(d, 0.0)/0.005)*(0.35 - 0.25*f);
    col = mix(col, lc, inside);
  }
  return col;
}`;

/** Inside a breaking wave, looking out through its open end. */
const WAVE = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float z = depth();
  float sp = L.y + L.x*0.85 - t*0.012 + seed.x;
  float n = wfbm(vec2(L.x*5.0 + t*0.03, sp*24.0), 24.0);
  vec3 deepD = vec3(0.02, 0.17, 0.30), litD = vec3(0.36, 0.86, 0.80);
  vec3 deepN = vec3(0.004, 0.018, 0.045), litN = vec3(0.05, 0.27, 0.34);
  vec3 col = mix(mix(deepN, deepD, day), mix(litN, litD, day), pow(z, 1.5)*(0.8 + 0.4*n));
  float c = abs(fract(n*5.0 + L.x*2.0) - 0.5);
  float streak = smoothstep(0.07, 0.015, c)*(0.25 + 0.75*z);
  col += mix(vec3(0.25, 0.65, 0.75), vec3(0.85, 1.0, 0.96), day)*streak*0.22;
  float band = abs(fract(sp*2.0 + 0.35*n) - 0.5);
  float foam = smoothstep(0.16, 0.12, band)*smoothstep(-0.55, 0.1, L.x);
  float bubbles = step(0.55, wnoise(vec2(L.x*60.0, sp*240.0), 240.0));
  foam *= 0.55 + 0.45*bubbles;
  col = mix(col, mix(vec3(0.55, 0.72, 0.80), vec3(0.97, 1.0, 1.0), day), foam*0.85);
  vec3 exitC = mix(vec3(0.55, 0.65, 0.85), vec3(1.0, 0.95, 0.80), day);
  col = mix(col, exitC, pow(z, 9.0)*0.8);
  return col;
}`;

/** Into the heart of a flower, petal over petal. */
const BLOOM = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float z = depth();
  float pa = pxTurn(p), pl = pxLx(p);
  vec3 heartD = vec3(1.0, 0.86, 0.45), heartN = vec3(0.55, 0.75, 0.80);
  vec3 col = mix(mix(vec3(0.02, 0.01, 0.05), vec3(0.45, 0.18, 0.28), day), mix(heartN, heartD, day), pow(z, 3.0));
  for (int i = 0; i < 5; i++){
    float fk = float(4 - i);
    float n = 7.0 + fk;
    float base = -0.67 + 0.11*fk;
    float len = 0.44 + 0.05*fk;
    float x = L.y*n + seed.w*5.0 + 0.5*mod(fk, 2.0) + 0.008*sin(t*0.3 + fk);
    float local = fract(x) - 0.5;
    float s = (L.x - base)/len;
    float hw = 0.56*pow(sin(PI*clamp(s, 0.0, 1.0)), 0.7);
    float d = abs(local) - hw;
    float w = pa*n*1.1;
    float on = smoothstep(-pl, pl, L.x - base)*smoothstep(pl, -pl, L.x - base - len);
    col *= 1.0 - 0.35*smoothstep(0.12, 0.0, d)*on;
    float inside = smoothstep(w, -w, d)*on;
    float hue = fk/4.0;
    vec3 baseD = mix(vec3(0.80, 0.22, 0.36), vec3(0.93, 0.45, 0.30), hue);
    vec3 tipD = mix(vec3(1.0, 0.80, 0.82), vec3(1.0, 0.90, 0.78), hue);
    vec3 baseN = vec3(0.03, 0.02, 0.09);
    vec3 tipN = mix(vec3(0.28, 0.20, 0.52), vec3(0.18, 0.30, 0.55), hue);
    vec3 pc = mix(mix(baseN, tipN, s), mix(baseD, tipD, s), day);
    pc *= 1.0 - 0.18*smoothstep(w*1.5, 0.0, abs(local))*(1.0 - s);
    float edge = 1.0 - smoothstep(0.0, 0.05, -d);
    pc += mix(vec3(0.35, 0.75, 0.85), vec3(1.0, 0.95, 0.9), day)*edge*edge*mix(0.35, 0.25, day)*s;
    col = mix(col, pc, inside);
  }
  return col;
}`;

/** An ice cave: faceted walls lit from its far mouth. */
const ICE = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float z = depth();
  const float N = 22.0;
  vec2 g = vec2(L.x*8.0 + t*0.01, L.y*N) + vec2(seed.x*20.0, 0.0);
  vec2 cell = floor(g);
  float d1 = 9.0, d2 = 9.0;
  vec2 best = vec2(0.0), bestP = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 id = cell + vec2(float(i), float(j));
    vec2 idw = vec2(id.x, mod(id.y, N));
    vec2 pt = id + 0.12 + 0.76*hash22(idw + seed.zw*13.0);
    float d = length(g - pt);
    if (d < d1){ d2 = d1; d1 = d; best = idw; bestP = pt; } else if (d < d2){ d2 = d; }
  }
  float edgeD = (d2 - d1)*0.5;
  float pg = N*pxTurn(p);
  vec2 nrm = hash22(best*3.1) - 0.5;
  float lit = 0.5 + 0.5*hash21(best + 2.0) + 0.6*dot(nrm, g - bestP);
  float glow = pow(z, 1.8);
  vec3 dD = mix(vec3(0.30, 0.52, 0.70), vec3(0.80, 0.94, 1.0), clamp(lit*0.6 + glow*0.6, 0.0, 1.0));
  vec3 dN = mix(vec3(0.005, 0.02, 0.06), vec3(0.08, 0.38, 0.50), clamp(lit*0.35 + glow*0.8, 0.0, 1.0));
  vec3 col = mix(dN, dD, day);
  float ln = smoothstep(pg*1.4, 0.0, edgeD)*(0.35 + 0.65*glow);
  col += mix(vec3(0.35, 0.85, 0.95), vec3(1.0), day)*ln*mix(0.45, 0.35, day);
  col = mix(col, mix(vec3(0.70, 0.92, 1.0), vec3(1.0, 1.0, 0.97), day), pow(z, 10.0)*0.85);
  return col;
}`;

export const CHAMBERS: Chamber[] = [
  { id: "clouds", title: "Clouds", glsl: CLOUDS },
  { id: "ridges", title: "Ridges", glsl: RIDGES },
  { id: "wave", title: "Wave", glsl: WAVE },
  { id: "bloom", title: "Bloom", glsl: BLOOM },
  { id: "ice", title: "Ice", glsl: ICE },
];

// The scenes of the descent (engine.ts, prelude.ts). All our own, drawn in code: no images, nothing copied.
// Each is calm on purpose (portal rule, 2026-12-09: night and day, calm): slow flow inward, soft colour,
// no flashing. Each has a night look (day = 0) and a day look (day = 1), and stays rich across the 10x zoom
// because it is built in log-polar space (lp), where zooming in is sliding along.

export type Chamber = { id: string; title: string; glsl: string };

const SKY = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float u = L.x + t*0.018;
  vec2 q = vec2(u*5.0, L.y*10.0) + seed.xy*vec2(40.0, 0.0);
  float w = wfbm(q + vec2(t*0.01, 0.0), 10.0);
  float n = wfbm(q*vec2(1.0, 1.0) + vec2(w*1.6, 0.0) + vec2(0.0, t*0.004*10.0), 10.0);
  float cloud = smoothstep(0.42, 0.78, n);
  float deep = smoothstep(-0.75, 0.35, L.x);
  vec3 nightSky = mix(vec3(0.015, 0.025, 0.07), vec3(0.07, 0.09, 0.22), deep);
  vec3 daySky = mix(vec3(0.97, 0.86, 0.76), vec3(0.56, 0.74, 0.93), smoothstep(-0.85, -0.2, L.x));
  vec3 col = mix(nightSky, daySky, day);
  vec3 lit = mix(vec3(0.30, 0.33, 0.52), vec3(1.0, 0.98, 0.95), day);
  vec3 shade = mix(vec3(0.10, 0.12, 0.24), vec3(0.78, 0.82, 0.92), day);
  col = mix(col, mix(shade, lit, smoothstep(0.5, 0.85, n + 0.15*w)), cloud*0.9);
  /* stars at night, on a log-polar grid so they keep their size on screen as they stream past */
  vec2 g = vec2(u*24.0, L.y*72.0);
  vec2 id = floor(g); id.y = mod(id.y, 72.0);
  vec2 f = fract(g) - 0.5 - 0.35*(hash22(id + seed.zw*9.0) - 0.5);
  float h = hash21(id*1.7 + 3.0);
  float tw = 0.6 + 0.4*sin(t*(0.6 + h) + h*40.0);
  float star = smoothstep(0.09, 0.0, length(f))*step(0.82, h)*tw;
  col += vec3(0.85, 0.9, 1.0)*star*(1.0 - day)*(1.0 - cloud)*0.9;
  return col;
}`;

const POND = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float wob = 0.05*sin(L.y*TAU*3.0 + t*0.25 + seed.x*TAU) + 0.12*wfbm(vec2(L.x*4.0, L.y*8.0) + seed.zw*30.0, 8.0);
  float u = (L.x + wob*0.25)*6.0 + t*0.05;
  float crest = pow(0.5 + 0.5*cos(TAU*u), 7.0);
  float fine = pow(0.5 + 0.5*cos(TAU*u*3.0 + 1.0), 10.0)*0.35;
  float deep = smoothstep(-0.8, 0.35, L.x);
  vec3 nightW = mix(vec3(0.01, 0.04, 0.07), vec3(0.03, 0.10, 0.14), deep);
  vec3 dayW = mix(vec3(0.62, 0.84, 0.82), vec3(0.80, 0.92, 0.90), deep);
  vec3 col = mix(nightW, dayW, day);
  /* the moon's or the sun's path on the water: a bright wedge that turns slowly */
  float a = fract(L.y - t*0.006 - seed.y);
  float path = exp(-pow(min(a, 1.0 - a)*7.0, 2.0));
  vec3 glint = mix(vec3(0.75, 0.82, 0.95), vec3(1.0, 0.96, 0.82), day);
  col += glint*(crest*(0.18 + 0.6*path) + fine*0.4*path)*mix(0.8, 0.55, day);
  /* lily pads drifting in, on a log-polar lattice */
  vec2 g = vec2(L.x*9.0 + t*0.075, L.y*16.0 + L.x*4.0);
  vec2 id = floor(g); id.y = mod(id.y, 16.0);
  vec2 f = fract(g) - 0.5 - 0.25*(hash22(id + seed.xy*11.0) - 0.5);
  float h = hash21(id + 7.0);
  float pad = smoothstep(0.24, 0.20, length(f*vec2(1.0, 1.15)))*step(0.72, h);
  float notch = smoothstep(0.02, 0.0, abs(atan(f.y, f.x) - 0.5 + h) - 0.2);
  pad *= 1.0 - notch;
  vec3 padC = mix(vec3(0.05, 0.12, 0.10), vec3(0.42, 0.62, 0.40), day);
  col = mix(col, padC*(0.8 + 0.4*h), pad*0.9);
  return col;
}`;

const PETALS = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float n = 13.0, m = 8.0;
  vec2 g = vec2(L.x*m + t*0.06, L.y*n + L.x*(5.0 + floor(seed.x*3.0)));
  vec2 id = floor(g); id.y = mod(id.y, n);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id + seed.zw*13.0);
  float breathe = 0.04*sin(t*0.5 + h*TAU);
  float d = length(f*vec2(1.25, 0.8)) - (0.34 + breathe);
  float petal = 1.0 - smoothstep(-0.02, 0.03, d);
  float edge = exp(-abs(d)*28.0);
  float vein = exp(-abs(f.y)*40.0)*smoothstep(0.3, -0.1, f.x)*petal;
  float deep = smoothstep(-0.8, 0.35, L.x);
  vec3 nightBg = mix(vec3(0.03, 0.02, 0.06), vec3(0.08, 0.05, 0.13), deep);
  vec3 dayBg = mix(vec3(1.0, 0.93, 0.86), vec3(0.98, 0.88, 0.86), deep);
  vec3 nightP = mix(vec3(0.20, 0.12, 0.32), vec3(0.34, 0.20, 0.42), h);
  vec3 dayP = mix(vec3(0.98, 0.76, 0.80), vec3(1.0, 0.86, 0.84), h);
  vec3 col = mix(nightBg, dayBg, day);
  vec3 pc = mix(nightP, dayP, day)*(0.75 + 0.35*smoothstep(0.4, -0.3, f.x));
  col = mix(col, pc, petal);
  col += mix(vec3(0.75, 0.55, 0.95), vec3(0.95, 0.55, 0.55), day)*edge*mix(0.35, 0.18, day);
  col = mix(col, col*mix(1.25, 0.88, day), vein*0.5);
  return col;
}`;

const AURORA = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float k = 5.0 + floor(seed.x*3.0);
  float warp = wfbm(vec2(L.x*3.0 + t*0.02, L.y*k*2.0) + seed.zw*20.0, k*2.0);
  float s = L.y*k + warp*1.4 + 0.15*sin(L.x*TAU*2.0 + t*0.2);
  float band = pow(0.5 + 0.5*cos(TAU*s), 3.0);
  float fold = wnoise(vec2(L.x*14.0 + t*0.1, L.y*k*12.0), k*12.0);
  float curtain = band*(0.55 + 0.45*fold);
  float u = fract(L.x*2.0 + t*0.015);
  float glow = curtain*smoothstep(0.0, 0.5, u)*smoothstep(1.0, 0.6, u);
  float deep = smoothstep(-0.8, 0.35, L.x);
  vec3 nightBg = mix(vec3(0.01, 0.02, 0.05), vec3(0.03, 0.05, 0.12), deep);
  vec3 dayBg = mix(vec3(0.99, 0.90, 0.80), vec3(0.86, 0.88, 0.96), deep);
  vec3 nightA = mix(vec3(0.10, 0.75, 0.55), vec3(0.45, 0.35, 0.85), u);
  vec3 dayA = mix(vec3(1.0, 0.80, 0.62), vec3(0.95, 0.72, 0.80), u);
  vec3 col = mix(nightBg, dayBg, day);
  col += mix(nightA*0.55, (dayA - dayBg)*1.4, day)*glow;
  return col;
}`;

const FIREFLIES = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float deep = smoothstep(-0.8, 0.35, L.x);
  float mist = wfbm(vec2(L.x*4.0 + t*0.015, L.y*9.0) + seed.xy*25.0, 9.0);
  vec3 nightBg = mix(vec3(0.01, 0.03, 0.03), vec3(0.04, 0.08, 0.07), deep) + vec3(0.02, 0.05, 0.05)*mist;
  vec3 dayBg = mix(vec3(0.93, 0.92, 0.74), vec3(0.74, 0.86, 0.66), deep) + vec3(0.06, 0.05, 0.0)*mist;
  vec3 col = mix(nightBg, dayBg, day);
  /* two layers of motes drifting inward, each on its own log-polar lattice */
  for (int i = 0; i < 2; i++){
    float fi = float(i);
    float n = 28.0 + 20.0*fi;
    vec2 g = vec2(L.x*(10.0 + 8.0*fi) + t*(0.09 + 0.04*fi), L.y*n);
    g.y += 0.3*sin(g.x*0.7 + t*0.3 + fi);
    vec2 id = floor(g); id.y = mod(id.y, n);
    vec2 f = fract(g) - 0.5 - 0.5*(hash22(id + seed.zw*7.0 + fi) - 0.5);
    float h = hash21(id*0.9 + 5.0 + fi);
    float pulse = 0.5 + 0.5*sin(t*(0.4 + 0.5*h) + h*30.0);
    pulse *= pulse;
    float d = length(f);
    float on = step(0.7, h);
    vec3 fly = mix(vec3(1.0, 0.82, 0.42), vec3(1.0, 1.0, 0.94), day);
    col += fly*on*pulse*(smoothstep(0.08, 0.0, d)*mix(1.0, 0.5, day) + exp(-d*9.0)*mix(0.22, 0.10, day));
  }
  return col;
}`;

const FERN = `
vec3 chamber(vec2 p, float t, vec4 seed, float day){
  vec2 L = lp(p);
  float n = 6.0 + floor(seed.x*3.0);
  float s = L.y*n - L.x*2.0 + t*0.004;
  float arm = fract(s) - 0.5;
  /* leaflets along each arm, repeating in log-radius, so they stream in at every size */
  float u = L.x*14.0 + t*0.07;
  float side = sign(arm);
  float lf = fract(u + side*0.25) - 0.5;
  float leaf = smoothstep(0.03, 0.0, length(vec2(lf*0.9, abs(arm) - 0.16)*vec2(1.0, 2.4)) - 0.11);
  float stem = 1.0 - smoothstep(0.012, 0.03, abs(arm));
  float deep = smoothstep(-0.8, 0.35, L.x);
  vec3 nightBg = mix(vec3(0.01, 0.03, 0.03), vec3(0.03, 0.07, 0.07), deep);
  vec3 dayBg = mix(vec3(0.96, 0.93, 0.80), vec3(0.86, 0.92, 0.80), deep);
  vec3 nightL = vec3(0.09, 0.24, 0.20);
  vec3 dayL = vec3(0.45, 0.66, 0.42);
  vec3 col = mix(nightBg, dayBg, day);
  float light = 0.75 + 0.35*sin(L.y*TAU - t*0.05 + seed.y*TAU);
  col = mix(col, mix(nightL, dayL, day)*light, max(leaf, stem)*0.9);
  /* moonlight or sun catching the leaf edges */
  float rimL = leaf*(1.0 - smoothstep(0.0, 0.25, abs(lf)));
  col += mix(vec3(0.25, 0.45, 0.45), vec3(0.95, 0.9, 0.6), day)*rimL*0.12;
  return col;
}`;

export const CHAMBERS: Chamber[] = [
  { id: "sky", title: "Sky", glsl: SKY },
  { id: "pond", title: "Pond", glsl: POND },
  { id: "petals", title: "Petals", glsl: PETALS },
  { id: "aurora", title: "Aurora", glsl: AURORA },
  { id: "fireflies", title: "Fireflies", glsl: FIREFLIES },
  { id: "fern", title: "Fern", glsl: FERN },
];

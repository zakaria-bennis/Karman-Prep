// The shader text every scene shares (engine.ts). A scene writes one function,
//   vec3 chamber(vec2 p, float t, vec4 seed, float day)
// p: scene space, y up; on entry the screen shows 0.21 < |p| < ~2, then the camera zooms 10x into p = 0.
// t: seconds. seed: four randoms fixed for the visit. day: 0 night, 1 day (eased by the page).
// Return display-space colour, 0..1. PX is one screen pixel in p units, for antialiasing.
//
// The helpers work in log-polar space, where a zoom is a slide: lp(p).x is log10|p| (one unit per scene),
// lp(p).y is the angle in turns (0..1). Anything periodic in lp(p).x looks the same at every zoom.

export const VERTEX = `#version 300 es
void main(){
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v*2.0 - 1.0, 0.0, 1.0);
}`;

export const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uSeed;
uniform float uScale;
uniform float uRot;
uniform float uPortal;
uniform float uDay;
out vec4 fragColor;
#define PI 3.14159265359
#define TAU 6.28318530718
float PX;

float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz)*p3.zy); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

/* log-polar: x = log10|p| (a 10x zoom moves it by exactly 1), y = angle in turns */
vec2 lp(vec2 p){ return vec2(log(max(length(p), 1e-5))*0.4342945, atan(p.y, p.x)/TAU + 0.5); }

/* value noise that wraps every n cells in y, so a pattern can go all the way round the circle */
float wnoise(vec2 p, float n){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*(3.0 - 2.0*f);
  float y0 = mod(i.y, n), y1 = mod(i.y + 1.0, n);
  float a = hash21(vec2(i.x, y0)), b = hash21(vec2(i.x + 1.0, y0));
  float c = hash21(vec2(i.x, y1)), d = hash21(vec2(i.x + 1.0, y1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
/* layered wrapping noise; each layer doubles the wrap count, so it still closes round the circle */
float wfbm(vec2 p, float n){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){ s += a*wnoise(p, n); p = p*2.0 + vec2(17.3, 0.0); n *= 2.0; a *= 0.5; }
  return s;
}
/* soft, even-width line at distance d, in pixels */
float line(float d, float w){ return 1.0 - smoothstep(w*PX*0.5, w*PX*0.5 + PX*1.5, abs(d)); }
`;

export const WRAP = `
void main(){
  vec2 q = (2.0*gl_FragCoord.xy - uRes)/uRes.y;
  float r = length(q);
  float e = 0.004 + 0.03*uPortal;
  if (uPortal > 0.0 && r < uPortal - e) discard;
  vec2 p = rot(uRot)*q/uScale;
  PX = 2.0/(uRes.y*uScale);
  vec3 col = chamber(p, uTime, uSeed, uDay);
  if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
  col = clamp(col, 0.0, 1.5);
  float a = uPortal > 0.0 ? smoothstep(uPortal - e, uPortal + e, r) : 1.0;
  /* a soft lit lip round each hole: lamplight at night, a pale sheen by day */
  float rim = uPortal > 0.0 ? exp(-abs(r - uPortal)/(0.008 + 0.05*uPortal)) : 0.0;
  col += (col*mix(0.3, 0.06, uDay) + mix(vec3(1.0, 0.78, 0.48), vec3(1.0, 0.97, 0.9), uDay)*mix(0.12, 0.04, uDay))*rim;
  fragColor = vec4(col, a);
}
`;

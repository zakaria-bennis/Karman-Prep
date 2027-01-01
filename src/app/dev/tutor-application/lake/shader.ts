// The lake before sunrise, drawn in one pass: the sky, three shores in the mist, the water that mirrors them, and the
// swan's picture laid in with its own mirror image. `uv` is a direction from an eye 1.35 meters over the water: 0 at the
// horizon, so every point of the water is a place in meters, the same ones the swan was rendered in
// (scripts/dev/tutor-lake/swan_film.py).
export const RINGS = 12;
export const EYE = 1.35;

export const VERT = `#version 300 es
in vec2 p; out vec2 q; void main(){ q = p; gl_Position = vec4(p, 0.0, 1.0); }`;

export const FRAG = `#version 300 es
precision highp float;
in vec2 q; out vec4 o;
uniform sampler2D shores, grain, bird;
uniform vec2 half_, spot; uniform float low, t, day, shade, words;
uniform vec3 swan, mirror; uniform float far, there;
uniform vec4 rings[${RINGS}]; uniform int many;

float n1(vec2 p){ return texture(grain, p / 256.0).r; }
float fbm(vec2 p){ return n1(p) * 0.5 + n1(p * 2.03 + 17.0) * 0.27 + n1(p * 4.1 + 5.0) * 0.15 + n1(p * 8.3) * 0.08; }

// three hours of the sky, mixed by \`day\`: the last of the night, first light, the sun at the edge
vec3 hours(vec3 a, vec3 b, vec3 c){ return day < 0.6 ? mix(a, b, pow(day / 0.6, 1.05)) : mix(b, c, pow((day - 0.6) / 0.4, 1.25)); }
float bank(vec2 p, float drift){ // the mist lying along the far shore, the same just over the water and just under
  float roll = smoothstep(0.34, 0.64, fbm(vec2(p.x * 7.0 + t * 0.05, 9.0))); return exp(-abs(p.y) / (0.0065 + 0.016 * roll * (0.4 + drift))) * 0.95;
}
vec3 haze(vec2 p){
  vec3 h = hours(vec3(0.019, 0.029, 0.058), vec3(0.090, 0.075, 0.118), vec3(0.44, 0.235, 0.205));
  float near = exp(-pow(length((p - spot) * vec2(0.8, 1.6)) * 3.4, 2.0)); return h + hours(vec3(0.0), vec3(0.075, 0.030, 0.012), vec3(0.62, 0.25, 0.07)) * near;
}
vec3 sky(vec2 p, float full){
  vec3 top = hours(vec3(0.0032, 0.0062, 0.019), vec3(0.0085, 0.0165, 0.050), vec3(0.018, 0.038, 0.110));
  vec3 mid = hours(vec3(0.0095, 0.0165, 0.040), vec3(0.040, 0.044, 0.104), vec3(0.150, 0.105, 0.195));
  vec3 rim = hours(vec3(0.028, 0.041, 0.078), vec3(0.200, 0.108, 0.115), vec3(1.10, 0.42, 0.14));
  float h = max(p.y, 0.0);
  vec3 c = mix(rim, mid, smoothstep(0.0, 0.17, h)); c = mix(c, top, smoothstep(0.08, 0.50, h));
  // the light gathers where the sun will be
  vec2 d = (p - spot) * vec2(0.62, 1.0); float r = length(d);
  float open_ = smoothstep(0.15, 1.0, day);
  c += hours(vec3(0.0), vec3(0.17, 0.075, 0.045), vec3(0.95, 0.42, 0.13)) * exp(-r * 8.5) * open_;
  if (full > 0.5) {
    // long thin clouds, lit from under
    vec2 w = vec2(p.x * 13.0 + t * 0.010, h * 74.0); float f = fbm(w * 1.7 + fbm(w * 0.6) * 5.0);
    float veil = smoothstep(0.47, 0.74, f) * smoothstep(0.015, 0.09, h) * smoothstep(0.40, 0.14, h);
    vec3 lit = hours(vec3(0.020, 0.028, 0.052), vec3(0.270, 0.140, 0.165), vec3(1.05, 0.43, 0.24));
    c = mix(c, mix(lit, mid * 1.15, smoothstep(0.10, 0.34, h)), veil * 0.62);
    // the sun's own edge, seen through the trees
    float up = smoothstep(0.86, 1.0, day); c += vec3(5.0, 3.0, 1.4) * smoothstep(0.0165, 0.0140, length(p - spot - vec2(0.0, -0.022 + 0.022 * up))) * up + vec3(1.2, 0.52, 0.16) * exp(-length(p - spot) * 26.0) * up;
  }
  return c;
}
float land(vec2 p, int k){
  float tall = k == 0 ? 0.075 : k == 1 ? 0.20 : 0.10, wide = k == 0 ? 1.5 : k == 1 ? 1.25 : 1.32;
  vec2 at = vec2(p.x / wide + (k == 0 ? 0.42 : k == 1 ? 0.40 : 0.505), 1.0 - p.y / (tall * wide));
  at.x = abs(fract(at.x * 0.5) * 2.0 - 1.0); at.x = 1.0 - at.x;
  if (at.y < 0.0) return 0.0; if (at.y > 0.995) return 1.0;
  vec3 s = texture(shores, at).rgb; return k == 0 ? s.r : k == 1 ? s.g : s.b;
}
/** Everything above the water, looking along p. */
vec3 above(vec2 p, float full){
  vec3 back = sky(p, full), c = back, h = haze(p);
  float drift = fbm(vec2(p.x * 16.0 - t * 0.09, p.y * 60.0 + 3.0));
  vec3 dark = hours(vec3(0.0042, 0.0072, 0.0165), vec3(0.0085, 0.0105, 0.0240), vec3(0.030, 0.021, 0.036));
  c = mix(c, mix(back * vec3(0.50, 0.52, 0.62) + dark, h, 0.75 * exp(-p.y * 26.0)), land(p, 0));
  c = mix(c, mix(dark * 1.9 + back * 0.12, h, clamp(0.92 * exp(-p.y * 30.0) + (drift - 0.5) * 0.30, 0.0, 1.0)), land(p, 1));
  c = mix(c, mix(dark, h, clamp(0.90 * exp(-p.y * 58.0) * (0.45 + 1.0 * drift), 0.0, 1.0)), land(p, 2));
  return mix(c, h, bank(p, drift));
}
vec4 cell(vec3 box, vec2 p, vec2 from, float size){
  vec2 k = (p - box.xy) / (2.0 * box.z) + 0.5; if (box.z <= 0.0 || k.x <= 0.002 || k.x >= 0.998 || k.y <= 0.002 || k.y >= 0.998) return vec4(0.0);
  k.y = 1.0 - k.y; vec2 whole = vec2(1280.0, 1000.0), at = from + clamp(k * size, 1.0, size - 1.0);
  vec3 c = texture(bird, at / whole).rgb; float a = texture(bird, (at + vec2(size == 640.0 ? 640.0 : 360.0, 0.0)) / whole).r;
  a = clamp((a - 0.02) / 0.96, 0.0, 1.0); return vec4(a > 0.03 ? pow(min(c / a, 1.0), vec3(2.2)) * a : vec3(0.0), a);
}
void main(){
  vec2 p = vec2(q.x * half_.x, q.y * half_.y + (half_.y - low));
  vec3 c; vec3 h = haze(p);
  p.y = abs(p.y) < 0.0005 ? -0.0005 : p.y;
  if (p.y > 0.0) c = above(p, 1.0);
  else {
    float d = ${EYE} / -p.y; vec2 w = vec2(p.x * d, d);
    // a breath of wind here and there; the rest lies like glass
    float calm = smoothstep(0.42, 0.66, fbm(vec2(w.x * 0.35 + t * 0.03, w.y * 0.16)));
    vec2 a = vec2(w.x * 2.2, w.y * 5.5);
    vec2 n = vec2(n1(a * 1.7 + t * vec2(0.5, 0.9)) - 0.5, n1(a * 1.3 + 40.0 - t * vec2(0.4, 1.1)) - 0.5) + 0.5 * vec2(n1(a * 4.1 - t * 1.3) - 0.5, n1(a * 3.7 + 9.0 + t * 1.6) - 0.5);
    n *= (0.10 + 0.55 * calm) * smoothstep(90.0, 5.0, d);
    float crest = 0.0;
    for (int i = 0; i < many; i++) {
      vec2 to = w - rings[i].xy; float r = length(to), age = rings[i].z, front = age * 0.85 + 0.10;
      float s = (r - front) / (0.10 + age * 0.13), e = exp(-s * s) * rings[i].w * exp(-age * 0.75);
      float ph = (r - front) * (30.0 / (1.0 + age * 0.9)); n += to / max(r, 0.05) * cos(ph) * e * 1.7; crest += sin(ph) * e;
    }
    float reach = 0.010 + 0.040 * smoothstep(0.0, 0.34, -p.y);
    vec2 m = vec2(p.x + n.x * reach * 0.8, -p.y + n.y * reach * 2.4); m.y = abs(m.y);
    vec3 seen = above(m, 0.0);
    float face = clamp(-p.y / sqrt(1.0 + p.y * p.y) + n.y * 0.05, 0.0, 1.0), f = 0.03 + 0.97 * pow(1.0 - face, 4.2);
    vec3 deep = hours(vec3(0.0050, 0.0085, 0.0170), vec3(0.0125, 0.0175, 0.0330), vec3(0.030, 0.035, 0.058));
    c = mix(deep, seen, f);
    // the light lies on the water in a broken path
    float path = exp(-pow((p.x - spot.x) / (0.030 + 0.16 * -p.y + 0.02), 2.0)) * smoothstep(0.3, 1.0, day);
    c += vec3(1.0, 0.46, 0.18) * path * (0.05 + 0.55 * smoothstep(0.10, 0.42, n.y + n.x * 0.4) ) * f;
    c += hours(vec3(0.02, 0.03, 0.05), vec3(0.09, 0.07, 0.09), vec3(0.55, 0.33, 0.24)) * max(crest, 0.0) * 0.5;
    if (there > 0.5) { vec4 s = cell(mirror, vec2(p.x + n.x * 0.020, p.y - n.y * 0.035), vec2(0.0, 640.0), 360.0); float k = 0.40 + 0.45 * f; c = c * (1.0 - s.a * k) + s.rgb * vec3(1.5, 1.33, 1.23) * k * 0.85; }
    // mist standing on the water, thick at the far shore, in wisps nearer
    float wisp = fbm(vec2(w.x * 0.55 / (1.0 + d * 0.02) + t * 0.07, log(d) * 7.0 - t * 0.03));
    float mist = max(bank(p, fbm(vec2(p.x * 16.0 - t * 0.09, 3.0))), smoothstep(0.42, 0.78, wisp) * (0.16 + 0.42 * smoothstep(0.13, 0.02, -p.y)) * smoothstep(0.32, 0.12, -p.y));
    c = mix(c, h, clamp(mist, 0.0, 0.95));
  }
  if (there > 0.5) { vec4 s = cell(swan, p, vec2(0.0), 640.0); float air = 1.0 - exp(-max(far - 7.0, 0.0) * 0.020); vec3 b = mix(s.rgb * vec3(1.66, 1.47, 1.36), h * s.a, air); c = c * (1.0 - s.a) + b; }
  // a little darker where the words are
  vec2 e = vec2(q.x * half_.x / min(half_.x, 0.46), (q.y - words) / 0.86); c *= 1.0 - shade * (0.46 + 0.22 * day) * exp(-dot(e, e) * 0.9);
  c = 1.0 - exp(-c * 1.9); c = pow(c, vec3(1.0 / 2.2));
  c += (texture(grain, gl_FragCoord.xy / 256.0).g - 0.5) / 110.0;
  o = vec4(c, 1.0);
}`;

/** Drops off the feet and the bill: each flies its own arc, worked out where it is drawn. */
export const DROP_VERT = `#version 300 es
in vec3 from, away; in vec2 when; uniform float now, focal, low; uniform vec2 half_; out float bright;
void main(){
  float a = now - when.x; vec3 p = from + away * a - vec3(0.0, 0.0, 4.905 * a * a);
  bool on = a > 0.0 && p.z > 0.0 && p.y > 2.5; vec2 uv = vec2(p.x / p.y, (p.z - ${EYE}) / p.y);
  gl_Position = on ? vec4(uv.x / half_.x, (uv.y - (half_.y - low)) / half_.y, 0.0, 1.0) : vec4(9.0, 9.0, 9.0, 1.0);
  float size = when.y * focal / p.y; gl_PointSize = on ? clamp(size, 1.3, 24.0) : 1.0; bright = min(1.0, size / 1.3) * smoothstep(0.0, 0.05, a);
}`;
export const DROP_FRAG = `#version 300 es
precision mediump float; in float bright; out vec4 o;
void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.15, r) * bright * 0.62; o = vec4(vec3(0.95, 0.82, 0.80) * a, a); }`;

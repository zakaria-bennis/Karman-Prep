// The campfire's two pictures, painted on the graphics card (engine.ts).
//   SCENE  the things that hold still: logs with bark and cut ends, twigs, a ring of stones, a bed of
//          coals and the earth. Worked out once as real solid shapes, and kept as four numbers a dot: its
//          color, which way it faces, how far away it is, and how much it glows or hides from the fire.
//   FIRE   sixty times a second at most: those things lit by the fire inside them, and the flames, which
//          stand in three sheets between the logs, so a log in front is dark against the fire.
// Built from photographs of campfires: logs lean to a point, the wood nearest the fire is black and
// cracked with red in the cracks, tongues of flame narrow, sway and tear off at the top.

export const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

/** The most logs a fire can hold, and its twigs and stones. */
export const LOGS = 7;
export const TWIGS = 7;
export const STONES = 12;

const CAMERA = `
uniform vec2 u_res;
uniform float u_span;                    // how much of the world the picture is tall
const vec3 EYE = vec3(0.0, 1.62, 6.0);
void ray(vec2 px, out vec3 ro, out vec3 rd){
  vec2 q = (px - 0.5 * u_res) / u_res.y;
  vec3 aim = vec3(0.0, 0.5 * u_span - 0.46, 0.0);
  vec3 f = normalize(aim - EYE), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f);
  ro = EYE; rd = normalize(f * (length(aim - EYE) / u_span) + r * q.x + u * q.y);
}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p){ return hash(p.xy + p.z * 17.17); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
`;

export const SCENE = `#version 300 es
precision highp float;
${CAMERA}
uniform vec4 u_a[${LOGS}];               // a log's foot, and how thick it is
uniform vec4 u_b[${LOGS}];               // its head, and its own number
uniform int u_logs;
uniform vec4 u_ta[${TWIGS}];
uniform vec4 u_tb[${TWIGS}];
uniform int u_twigs;
uniform vec4 u_stone[${STONES}];         // where, and how big
layout(location = 0) out vec4 o_color;   // its color, and how solid it is
layout(location = 1) out vec4 o_face;    // which way it faces (2), how far away (2)
layout(location = 2) out vec4 o_more;    // red-hot cracks, corners, what hides it from the fire, wood

float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z);
}
/** The distance to the nearest edge between cells: cracks in char, gaps between coals. */
float cracks(vec2 p){
  vec2 n = floor(p), f = fract(p), mg, mr; float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), o = vec2(hash(n + g), hash(n + g + 31.7)), r = g + o - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(i, j), o = vec2(hash(n + g), hash(n + g + 31.7)), r = g + o - f;
    if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return md;
}
float cylinder(vec3 p, vec3 a, vec3 b, float r){
  vec3 ba = b - a, pa = p - a; float bb = dot(ba, ba), pb = dot(pa, ba);
  float x = length(pa * bb - ba * pb) - r * bb, y = abs(pb - bb * 0.5) - bb * 0.5, x2 = x * x, y2 = y * y * bb;
  float d = max(x, y) < 0.0 ? -min(x2, y2) : ((x > 0.0 ? x2 : 0.0) + (y > 0.0 ? y2 : 0.0));
  return sign(d) * sqrt(abs(d)) / bb;
}
/** Along a log (0 to 1) and round it. */
vec2 onLog(vec3 p, vec3 a, vec3 b){
  vec3 ba = b - a, ax = normalize(ba); float h = clamp(dot(p - a, ba) / dot(ba, ba), 0.0, 1.0);
  vec3 s = normalize(cross(ax, vec3(0.31, 0.2, 0.93))), t = cross(ax, s), d = p - a - ba * h;
  return vec2(h, atan(dot(d, t), dot(d, s)));
}
/** A log is never a pipe: it bends a little, thickens at the foot, and its bark is ridged. */
float logAt(vec3 p, vec4 A, vec4 B){
  vec3 a = A.xyz, b = B.xyz; float r = A.w;
  float rough = cylinder(p, a, b, r);
  if (rough > 0.12) return rough;
  vec2 q = onLog(p, a, b); float len = length(b - a);
  vec3 side = normalize(cross(b - a, vec3(0.4, 0.1, 1.0)));
  vec3 bent = p - side * (0.035 * sin(3.14159 * q.x) * sin(B.w * 5.0) + 0.012 * sin(q.x * 9.0 + B.w * 3.0));
  float d = cylinder(bent, a, b, r * (1.06 - 0.16 * q.x) - 0.014) - 0.014;
  float ridge = noise(vec2(q.y * 4.2 + B.w * 9.0, q.x * len * 5.0 + B.w * 3.0)) * 0.6 + noise(vec2(q.y * 9.0, q.x * len * 11.0 + B.w)) * 0.4;
  // a knot where a branch once was
  float knot = exp(-pow(length(vec2((q.x - 0.42 - 0.2 * sin(B.w * 7.0)) * len, (q.y - 0.5 - B.w * 0.2) * r)) / 0.055, 2.0));
  return d - (ridge - 0.5) * 0.028 * smoothstep(0.0, 0.05, min(q.x, 1.0 - q.x) * len) - knot * 0.03;
}
float stoneAt(vec3 p, vec4 S, float i){
  float a = i * 2.4; vec3 q = p - vec3(S.x, S.w * 0.42, S.y);
  q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz;
  vec3 r = S.w * vec3(1.12, 0.72 + 0.1 * sin(i * 3.1), 0.9 + 0.12 * cos(i * 5.0));
  float k0 = length(q / r), k1 = length(q / (r * r)), d = k0 * (k0 - 1.0) / k1;
  return d + (noise3(q * 7.0 + i * 3.0) - 0.5) * 0.05 + (noise3(q * 19.0 + i) - 0.5) * 0.012;
}
/** The earth, with the heap of coals in its middle. */
float earthAt(vec3 p){
  float d = length(p.xz * vec2(1.0, 1.1)), heap = 0.13 * smoothstep(0.62, 0.05, d);
  if (p.y > 0.3) return p.y - 0.16;
  float lumps = d < 0.75 ? smoothstep(0.0, 0.32, cracks(p.xz * 7.5)) * 0.055 * smoothstep(0.72, 0.4, d) : 0.0;
  return (p.y - heap - lumps - (noise(p.xz * 6.0) - 0.5) * 0.03) * 0.8;
}
/** What is nearest: x how far, y what it is (0 earth, 1 stone, 2 twig, 3 log), z which one. */
vec3 world(vec3 p){
  vec3 m = vec3(earthAt(p), 0.0, 0.0);
  for (int i = 0; i < ${STONES}; i++) { float d = stoneAt(p, u_stone[i], float(i)); if (d < m.x) m = vec3(d, 1.0, float(i)); }
  for (int i = 0; i < ${TWIGS}; i++) { if (i >= u_twigs) break; float d = cylinder(p, u_ta[i].xyz, u_tb[i].xyz, u_ta[i].w) - 0.004; if (d < m.x) m = vec3(d, 2.0, float(i)); }
  for (int i = 0; i < ${LOGS}; i++) { if (i >= u_logs) break; float d = logAt(p, u_a[i], u_b[i]); if (d < m.x) m = vec3(d, 3.0, float(i)); }
  return m;
}
vec3 facing(vec3 p){
  vec2 e = vec2(0.0035, -0.0035);
  return normalize(e.xyy * world(p + e.xyy).x + e.yyx * world(p + e.yyx).x + e.yxy * world(p + e.yxy).x + e.xxx * world(p + e.xxx).x);
}
vec2 pack(float v){ v = clamp(v, 0.0, 0.9999) * 255.0; return vec2(floor(v) / 255.0, fract(v)); }

/** Grass round the stones, a few blades to a tuft, and a daisy on some. How far away it stands, or 99. */
float grass(vec3 ro, vec3 rd, out vec3 c, out vec3 n){
  float best = 99.0; c = vec3(0.0); n = vec3(0.0, 0.6, 0.8);
  for (int i = 0; i < 17; i++) {
    float k = float(i), turn = k * 2.399 + 0.6, out_ = 1.24 + 0.17 * hash(vec2(k, 2.0)); vec2 at = vec2(cos(turn), sin(turn) * 0.92) * out_;
    float h = (at.y - ro.z) / rd.z; if (h > best) continue;
    vec2 q = (ro + rd * h).xy - vec2(at.x, 0.0); if (abs(q.x) > 0.24 || q.y < -0.02 || q.y > 0.34) continue;
    for (int j = 0; j < 7; j++) {
      float b = float(j), r = hash(vec2(k, b)), tall = 0.10 + 0.17 * hash(vec2(b, k + 5.0)), s = (q.y + 0.03 * abs(b - 3.0) / 3.0 - 0.02) / tall; if (s > 1.0 || s < 0.0) continue;
      float x = (b - 3.0) * 0.016 + ((b - 3.0) * 0.040 + (r - 0.5) * 0.10) * s * s, w = 0.0125 * (1.0 - s * s) + 0.001;
      if (abs(q.x - x) < w) { best = h; c = mix(vec3(0.055, 0.105, 0.030), mix(vec3(0.235, 0.345, 0.105), vec3(0.40, 0.43, 0.17), r), 0.15 + 0.85 * s) * (0.85 + 0.3 * step(0.0, q.x - x)); }
    }
    if (hash(vec2(k, 8.0)) > 0.56) {
      vec2 stem = vec2(0.05 * (hash(vec2(k, 6.0)) - 0.5), 0.19 + 0.08 * hash(vec2(k, 7.0))), e = q - stem; float d = length(e * vec2(1.0, 1.25)), petals = 0.027 + 0.007 * cos(atan(e.y, e.x) * 7.0);
      if (abs(q.x - stem.x * q.y / stem.y) < 0.0065 && q.y > 0.0 && q.y < stem.y) { best = h; c = vec3(0.17, 0.27, 0.085); }
      if (d < petals) { best = h; c = d < 0.011 ? vec3(0.86, 0.58, 0.12) : vec3(0.86, 0.85, 0.80); }
    }
  }
  return best;
}

void main(){
  vec3 ro, rd; ray(gl_FragCoord.xy, ro, rd);
  vec3 blade, up; float g = grass(ro, rd, blade, up);
  float t = 3.8; vec3 m = vec3(1.0, -1.0, 0.0); bool hit = false;
  for (int i = 0; i < 110; i++) {
    m = world(ro + rd * t);
    if (m.x < 0.0012) { hit = true; break; }
    t += m.x * 0.82; if (t > 9.5) break;
  }
  o_color = vec4(0.0); o_face = vec4(0.5, 0.5, 1.0, 1.0); o_more = vec4(0.0, 1.0, 1.0, 0.0);
  if (g < 98.0 && (!hit || g < t)) {
    vec2 oct = up.xy / (abs(up.x) + abs(up.y) + abs(up.z));
    o_color = vec4(sqrt(blade), 1.0); o_face = vec4(oct * 0.5 + 0.5, pack((g - 3.5) / 6.0)); o_more = vec4(0.0, 0.95, 0.75, 0.0); return;
  }
  if (!hit) return;
  vec3 p = ro + rd * t, n = facing(p), c = vec3(0.3);
  float hot = 0.0, solid = 1.0, wood = 0.0, d = length(p.xz);
  float near = smoothstep(0.62, 0.12, length(p - vec3(0.0, 0.34, 0.0)) * 0.86);

  if (m.y < 0.5) {
    // earth: brown, trodden, ash inside the ring, coals in the middle, and a torn edge
    float grain = fbm(p.xz * 9.0), fine = noise(p.xz * 46.0);
    c = mix(vec3(0.20, 0.135, 0.085), vec3(0.36, 0.26, 0.165), grain) * (0.82 + 0.36 * fine);
    float ash = smoothstep(0.86, 0.45, d + (grain - 0.5) * 0.3);
    c = mix(c, mix(vec3(0.20, 0.185, 0.175), vec3(0.50, 0.475, 0.45), noise(p.xz * 17.0)), ash * 0.8);
    float coal = smoothstep(0.66, 0.36, d + (noise(p.xz * 5.0) - 0.5) * 0.24), gap = cracks(p.xz * 7.5);
    c = mix(c, mix(vec3(0.055, 0.045, 0.045), vec3(0.42, 0.39, 0.37), smoothstep(0.5, 0.95, noise(p.xz * 21.0)) * 0.7), coal);
    hot = coal * (smoothstep(0.20, 0.02, gap) + 0.35 * smoothstep(0.55, 0.2, d) * noise(p.xz * 12.0 + 4.0));
    float edge = length(p.xz * vec2(0.86, 1.0)) + (fbm(p.xz * 3.4 + 7.0) - 0.5) * 0.42 + (fine - 0.5) * 0.10;
    solid = smoothstep(1.46, 1.02, edge); c = mix(c, vec3(0.20, 0.23, 0.10), smoothstep(1.02, 1.3, edge) * 0.55);
  } else if (m.y < 1.5) {
    float k = hash(vec2(m.z, 3.3)), g = noise3(p * 9.0 + m.z), s = noise3(p * 34.0);
    c = mix(vec3(0.34, 0.335, 0.35), vec3(0.52, 0.485, 0.44), k) * (0.72 + 0.42 * g) * (0.88 + 0.24 * s);
    c = mix(c, vec3(0.40, 0.44, 0.27), smoothstep(0.58, 0.78, noise3(p * 5.0 + 9.0 + m.z)) * smoothstep(0.2, 0.8, n.y) * 0.6);
    // soot on the side by the fire
    c *= mix(1.0, 0.45, smoothstep(0.3, 1.0, dot(n, normalize(vec3(-p.x, 0.25, -p.z)))));
  } else if (m.y < 2.5) {
    wood = 1.0; int i = int(m.z); float h = onLog(p, u_ta[i].xyz, u_tb[i].xyz).x;
    c = mix(vec3(0.30, 0.20, 0.12), vec3(0.50, 0.36, 0.23), hash(vec2(m.z, 1.0))) * (0.75 + 0.5 * noise(vec2(h * 24.0, m.z)));
    c = mix(c, vec3(0.022, 0.018, 0.018), smoothstep(0.05, 0.5, near)); hot = near * smoothstep(0.55, 0.85, noise(p.xz * 30.0 + p.y * 24.0)) * smoothstep(0.4, 0.1, p.y) * 0.5;
  } else {
    wood = 1.0; int i = int(m.z); vec3 a = u_a[i].xyz, b = u_b[i].xyz, ax = normalize(b - a); float r = u_a[i].w, id = u_b[i].w;
    vec2 q = onLog(p, a, b); float len = length(b - a), along = q.x * len;
    float cap = smoothstep(0.72, 0.9, abs(dot(n, ax)));
    // bark: long ridges, warm on top, dark in the furrows
    float f = noise(vec2(q.y * 4.2 + id * 9.0, along * 5.0 + id * 3.0)) * 0.6 + noise(vec2(q.y * 9.0, along * 11.0 + id)) * 0.4;
    float fine = noise(vec2(q.y * 22.0, along * 26.0 + id * 7.0));
    vec3 bark = mix(vec3(0.155, 0.098, 0.062), vec3(0.47, 0.335, 0.225), smoothstep(0.22, 0.78, f)) * (0.8 + 0.4 * fine);
    bark = mix(bark, vec3(0.56, 0.50, 0.42), smoothstep(0.68, 0.9, f) * 0.35);
    // the cut end: pale wood, year rings, a split or two, and a rim of bark
    vec3 e = p - (q.x < 0.5 ? a : b); e -= ax * dot(e, ax); float rr = length(e) / r;
    float turn = atan(dot(e, normalize(cross(ax, vec3(0.31, 0.2, 0.93)))), dot(e, cross(ax, normalize(cross(ax, vec3(0.31, 0.2, 0.93))))));
    float rings = 0.5 + 0.5 * sin(rr * 30.0 + 2.2 * noise(vec2(turn * 1.4, id * 4.0)) + id);
    vec3 cut = mix(vec3(0.63, 0.44, 0.255), vec3(0.88, 0.70, 0.46), rings * 0.7 + 0.3 * noise(vec2(turn * 6.0, rr * 9.0)));
    cut *= 1.0 - 0.55 * smoothstep(0.05, 0.0, abs(sin(turn * 1.5 + id * 2.0)) * rr) * smoothstep(0.15, 0.4, rr);
    cut = mix(cut, vec3(0.2, 0.13, 0.085), smoothstep(0.84, 0.95, rr));
    c = mix(bark, cut, cap);
    // burnt where it meets the fire: black, checked like a crocodile's back, gray ash on the raised parts
    float patch_ = noise(vec2(q.y * 1.6 + id, along * 4.0 + id * 3.0));
    float burn = clamp(near * 1.5 + (patch_ - 0.5) * 0.7 * step(0.02, near), 0.0, 1.0);
    vec2 cell = vec2(q.y * r * 30.0, along * 15.0) + id * 5.0; cell += (vec2(noise(cell * 0.7), noise(cell * 0.7 + 9.0)) - 0.5) * 0.9;
    float gap = cracks(cell);
    vec3 char_ = mix(vec3(0.012, 0.010, 0.011), vec3(0.062, 0.054, 0.052), smoothstep(0.03, 0.3, gap));
    char_ = mix(char_, vec3(0.34, 0.32, 0.31), smoothstep(0.66, 0.92, noise(cell * 1.7)) * smoothstep(0.45, 0.7, patch_) * 0.5);
    c = mix(c, char_, smoothstep(0.12, 0.62, burn));
    // only some of the cracks are alight, most of them low down
    hot = smoothstep(0.62, 1.0, burn) * smoothstep(0.075, 0.0, gap) * smoothstep(0.42, 0.72, noise(cell * 0.42 + 3.0)) * smoothstep(0.95, 0.25, p.y);
  }

  // corners are darker, and what stands between a thing and the fire keeps its light off it
  float ao = 0.0, w = 1.0; for (int i = 1; i <= 5; i++) { float h = 0.028 * float(i * i) * 0.55; ao += (h - world(p + n * h).x) * w; w *= 0.62; }
  ao = clamp(1.0 - 3.4 * ao, 0.0, 1.0);
  vec3 L = vec3(0.0, 0.52, 0.06) - p; float far = length(L), seen = 1.0, s = 0.05; L /= far;
  for (int i = 0; i < 26; i++) { float h = world(p + n * 0.012 + L * s).x; seen = min(seen, 0.5 + 9.0 * h / s); s += clamp(h, 0.018, 0.12); if (seen < 0.02 || s > far - 0.12) break; }
  seen = smoothstep(0.0, 1.0, clamp(seen, 0.0, 1.0));

  vec2 oct = n.xy / (abs(n.x) + abs(n.y) + abs(n.z)); if (n.z < 0.0) oct = (1.0 - abs(oct.yx)) * vec2(oct.x >= 0.0 ? 1.0 : -1.0, oct.y >= 0.0 ? 1.0 : -1.0);
  o_color = vec4(sqrt(c), solid); o_face = vec4(oct * 0.5 + 0.5, pack((t - 3.5) / 6.0)); o_more = vec4(hot, ao, seen, wood);
}`;

export const FIRE = `#version 300 es
precision highp float;
${CAMERA}
uniform sampler2D u_color, u_face, u_more;
uniform float u_t;
uniform float u_day;                     // 1 by day, 0 by night
uniform float u_tall;                    // how high the flames stand
uniform float u_wide;                    // and how wide
uniform float u_glow;                    // how hot the coals and the light are
out vec4 o;

vec3 straight(vec2 e){ e = e * 2.0 - 1.0; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float k = max(-n.z, 0.0); n.x += n.x >= 0.0 ? -k : k; n.y += n.y >= 0.0 ? -k : k; return normalize(n); }
float smax(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0); return mix(b, a, h) + k * h * (1.0 - h); }

/** How deep a place is inside the flames: under 0 outside, 1 in the heart. Tongues that stand on the
 *  wood, sway, narrow and pull upward, and pieces that tear off the top and shrink as they rise. */
float flames(vec2 p, float seed, float tall, float wide, int torn){
  float y = p.y / tall; if (y < -0.12 || y > 1.75 || abs(p.x) > wide * 1.7 + 0.2) return -1.0;
  // the air inside a fire pulls it about, more the higher it goes
  float up = max(y, 0.0);
  vec2 w = vec2(noise(vec2(p.x * 3.1 + seed, p.y * 2.5 - u_t * 2.5)) - 0.5, noise(vec2(p.x * 3.1 + 40.0 + seed, p.y * 2.5 - u_t * 2.5)) - 0.5);
  vec2 w2 = vec2(noise(vec2(p.x * 7.5 + seed * 3.0, p.y * 5.0 - u_t * 4.4)) - 0.5, 0.0);
  p += (w * vec2(0.30, 0.10) + w2 * 0.09) * (0.10 + 0.9 * min(up, 1.2)) * min(1.0, tall * 1.1);
  float f = -1.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i), r = hash(vec2(k, seed)), r2 = hash(vec2(k + 9.0, seed));
    float beat = 0.5 + 0.5 * sin(u_t * (2.3 + 2.1 * r) + r2 * 6.283), slow = noise(vec2(u_t * 1.1 + k * 7.0, seed));
    float mid = 1.0 - abs(k - 3.0) / 3.6;
    float H = tall * (0.26 + 0.74 * mid * mid + 0.24 * beat * slow) * (0.74 + 0.36 * r);
    float W = wide * (0.27 + 0.14 * r2 + 0.13 * mid * mid) * (0.88 + 0.12 * beat);
    float x0 = wide * ((k - 3.0) / 3.4) * (0.92 + 0.2 * (slow - 0.5)), s = p.y / H;
    if (s > 1.0) continue;
    float s0 = max(s, 0.0);
    // it leans in over the wood, and whips more toward its tip
    float spine = x0 * (1.0 - 0.60 * s0) + wide * 0.30 * s0 * s0 * sin(4.6 * s0 - u_t * (3.6 + r) + r2 * 6.283);
    // a flame's outline: gathered at the wood, fullest a third of the way up, drawn out to a point
    float body = W * (0.60 + 1.95 * s0) * pow(max(1.0 - s0, 0.0), 1.30);
    float g = (1.0 - abs(p.x - spine) / max(body, 0.002)) * min(1.0, body / (W * 0.62) + 0.06);
    g = min(g, (s + 0.10) * 9.0);
    f = smax(f, g, 0.16 * (1.0 - s0) + 0.02);
  }
  // pieces that tear off: narrow, pointed at both ends, longer above, gone soon
  for (int i = 0; i < 4; i++) {
    if (i >= torn) break;
    float k = float(i), rate = 0.95 + 0.4 * hash(vec2(k, seed + 2.0)), c = u_t * rate + hash(vec2(k, seed + 5.0)) * 3.0, l = fract(c), n = floor(c);
    float side = hash(vec2(n, k + seed)) - 0.5, x = wide * side * 0.55, y0 = tall * (0.62 + 0.26 * hash(vec2(k, n)));
    float tail = tall * (0.20 + 0.10 * hash(vec2(n, k + 4.0))) * (1.0 - 0.55 * l), s = (p.y - y0 - tall * 0.52 * l) / tail;
    if (s < 0.0 || s > 1.0) continue;
    float spine = x + wide * 0.16 * sin(s * 3.4 - u_t * 4.0 + k * 2.0) * s;
    float body = wide * 0.30 * smoothstep(0.0, 0.18, l) * pow(1.0 - l, 0.8) * pow(s, 0.62) * pow(1.0 - s, 1.25) * 2.0;
    float g = (1.0 - abs(p.x - spine) / max(body, 0.0015)) * 0.62 * min(1.0, body / (wide * 0.09));
    f = max(f, g);
  }
  return f;
}
/** Painted fire: a few flat tones that meet softly, deep orange at the edge to pale gold in the heart. */
vec4 paint(float f, vec2 p, float seed, float tall){
  if (f < -0.02) return vec4(0.0);
  float up = clamp(p.y / tall, 0.0, 1.3);
  // brush marks that run with the flame
  float brush = noise(vec2(p.x * 17.0 + seed, p.y * 3.4 - u_t * 3.6)) - 0.5;
  float v = f + brush * 0.15 * smoothstep(0.0, 0.2, f) - up * 0.20;
  vec3 c = mix(vec3(0.80, 0.15, 0.03), vec3(0.965, 0.35, 0.045), smoothstep(-0.12, 0.06, v));
  c = mix(c, vec3(1.0, 0.58, 0.09), smoothstep(0.13, 0.20, v));
  c = mix(c, vec3(1.0, 0.80, 0.25), smoothstep(0.31, 0.39, v));
  c = mix(c, vec3(1.0, 0.945, 0.64), smoothstep(0.52, 0.64, v));
  return vec4(c, smoothstep(0.0, 0.07, f) * mix(0.96, 0.78, up));
}

void main(){
  vec2 uv = gl_FragCoord.xy / u_res; vec3 ro, rd; ray(gl_FragCoord.xy, ro, rd);
  vec4 C = texture(u_color, uv), F = texture(u_face, uv), M = texture(u_more, uv);
  float t = 3.5 + 6.0 * (F.z + F.w / 255.0); vec3 p = ro + rd * t, n = straight(F.xy), base = C.rgb * C.rgb;
  bool thing = C.a > 0.0;
  // the fire never holds still, so neither does its light
  float flick = 0.86 + 0.20 * noise(vec2(u_t * 5.1, 3.0)) + 0.10 * noise(vec2(u_t * 13.0, 8.0));
  vec3 rgb = vec3(0.0); float a = 0.0;
  if (thing) {
    vec3 sky = mix(vec3(0.105, 0.125, 0.215) * (0.55 + 0.45 * n.y), vec3(0.50, 0.54, 0.60) * (0.62 + 0.38 * n.y), u_day);
    vec3 sun = mix(vec3(0.10, 0.115, 0.17) * max(dot(n, normalize(vec3(-0.5, 0.75, 0.45))), 0.0), vec3(0.86, 0.80, 0.68) * max(dot(n, normalize(vec3(-0.45, 0.8, 0.4))), 0.0), u_day);
    vec3 lit = (sky + sun) * M.y;
    for (int i = 0; i < 2; i++) {
      vec3 at = vec3(0.09 * (noise(vec2(u_t * 3.0, float(i) * 9.0)) - 0.5), (i == 0 ? 0.30 : 0.62 * u_tall + 0.12), 0.05), L = at - p; float d2 = dot(L, L);
      float face = dot(n, L / sqrt(d2)), wrap = max(face * 0.86 + 0.14, 0.0);
      lit += vec3(1.0, 0.47, 0.145) * wrap * u_glow * flick * (i == 0 ? 0.62 : 0.80) / (0.10 + 0.9 * d2) * mix(0.16, 1.0, M.z) * mix(1.0, 0.55, u_day);
    }
    vec3 c = base * lit;
    // red heat breathes along the cracks
    float breathe = 0.55 + 0.75 * noise(vec2(p.x * 5.0 + u_t * 0.55, p.z * 5.0 + p.y * 4.0 - u_t * 0.35));
    float hot = M.x * breathe * clamp(u_glow * 1.15, 0.0, 1.25);
    c += mix(vec3(0.85, 0.075, 0.01), vec3(1.0, 0.46, 0.09), smoothstep(0.35, 0.95, hot)) * hot * mix(1.35, 1.05, u_day);
    c = c / (1.0 + 0.28 * c); a = C.a; rgb = pow(c, vec3(0.4545)) * a;
  }
  // three sheets of flame, back to front, each behind whatever stands before it
  for (int i = 0; i < 3; i++) {
    float z = i == 0 ? -0.20 : i == 1 ? 0.02 : 0.25, seed = 3.0 + float(i) * 11.0;
    float size = i == 1 ? 1.0 : i == 0 ? 0.88 : 0.42, h = (z - ro.z) / rd.z; vec2 q = (ro + rd * h).xy;
    q.y -= 0.07; q.x -= i == 0 ? 0.07 : i == 2 ? -0.06 : 0.0;
    vec4 k = paint(flames(q, seed, u_tall * size, u_wide * (i == 2 ? 0.72 : 1.0), i == 2 ? 0 : i == 1 ? 4 : 2), q, seed, u_tall * size);
    k.a *= thing ? smoothstep(-0.015, 0.03, t - h) : 1.0;
    rgb = rgb * (1.0 - k.a) + k.rgb * k.a; a = a + k.a * (1.0 - a);
  }
  float roof = smoothstep(0.0, 0.10, 1.0 - uv.y), walls = smoothstep(0.0, 0.09, uv.x) * smoothstep(0.0, 0.09, 1.0 - uv.x) * smoothstep(0.0, 0.05, uv.y);
  rgb *= roof * walls; a *= roof * walls;
  // the air round it is warm
  vec2 g = (ro + rd * (-ro.z / rd.z)).xy - vec2(0.0, 0.34 * u_tall + 0.16); g.y *= 0.82;
  float warm = (exp(-dot(g, g) * 1.7 / (0.35 + u_tall * 0.5)) * 0.34 + exp(-dot(g, g) * 7.0 / (0.35 + u_tall * 0.5)) * 0.20) * u_glow * flick * mix(1.0, 0.5, u_day) * smoothstep(0.0, 0.30, 1.0 - uv.y) * smoothstep(0.0, 0.22, uv.x) * smoothstep(0.0, 0.22, 1.0 - uv.x);
  vec3 air = vec3(1.0, 0.50, 0.16) * warm * (1.0 - 0.55 * a);
  o = vec4(rgb + air, clamp(a + warm * 0.35 * (1.0 - a), 0.0, 1.0));
}`;

/** Sparks: one soft dot each, moved by the engine. */
export const SPARK_VERT = `#version 300 es
in vec4 s; out float v_heat;             // where in the picture, how big, how hot
void main(){ gl_Position = vec4(s.xy, 0.0, 1.0); gl_PointSize = s.z; v_heat = s.w; }`;
export const SPARK_FRAG = `#version 300 es
precision mediump float; in float v_heat; out vec4 o;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = (smoothstep(0.42, 0.18, d) + 0.35 * exp(-d * d * 5.0) * step(d, 1.0)) * min(v_heat * 1.6, 1.0);
  o = vec4(mix(vec3(0.95, 0.27, 0.04), vec3(1.0, 0.86, 0.46), v_heat) * k, k * 0.7); }`;

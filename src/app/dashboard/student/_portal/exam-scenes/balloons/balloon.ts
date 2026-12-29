// A hot-air balloon as light meets it: an envelope sewn from gores that bulge between their tapes, thin enough for
// the sun, or its own burner, to shine through; a skirt, the cables and a wicker basket.

/** Where the parts are, with the envelope one high: its mouth at 0, its crown at 1, the basket's foot below. */
export const FOOT = -0.27;

export const BALLOON = `
uniform vec3 sun, sunlight, above, below, air; uniform float inner;
const float TAU = 6.28318;
// how wide the envelope is at a height: a ball above, a cone below, and one smooth line
float girth(float y){
  float ball = sqrt(max(0.1764 - (y - 0.58) * (y - 0.58), 0.0));
  return y > 0.336 ? ball : 0.100 + 0.720 * max(y, 0.0) - 0.010 * sin(max(y, 0.0) * 9.35);
}
vec3 rgb(float r, float g, float b){ return vec3(r, g, b); }
vec3 dye(float k){
  // cloth that has seen some sun: brick, saffron, cream, teal, navy, rose, moss, plum
  k = mod(k, 8.0);
  return k < 1.0 ? rgb(0.56, 0.085, 0.045) : k < 2.0 ? rgb(0.86, 0.38, 0.035) : k < 3.0 ? rgb(0.86, 0.77, 0.58) : k < 4.0 ? rgb(0.030, 0.27, 0.30)
    : k < 5.0 ? rgb(0.030, 0.065, 0.22) : k < 6.0 ? rgb(0.72, 0.20, 0.20) : k < 7.0 ? rgb(0.17, 0.29, 0.085) : rgb(0.24, 0.055, 0.20);
}
const float GORES = 24.0;
// the pattern sewn into it: gore by gore, row by row
vec3 cloth(float around, float y, vec2 look_){
  float gore = floor(around * GORES), row = floor(y * 17.0), style = floor(look_.x), seed = look_.y;
  vec3 a = dye(seed), b = dye(seed + 2.0 + floor(seed * 0.37)), c = dye(2.0);
  if (abs(seed - 2.0) < 0.5) c = dye(4.0);
  float two = mod(gore, 2.0), half_ = mod(gore, 12.0);
  if (style < 0.5) return y > 0.90 || y < 0.14 ? a : mod(gore, 4.0) < 2.0 ? a : c;                      // broad stripes
  if (style < 1.5) return mod(gore + row, 6.0) < 2.0 ? b : mod(gore + row, 6.0) < 3.0 ? c : a;         // a spiral
  if (style < 2.5) { float z = y * 17.0 + abs(mod(gore, 4.0) - 1.5) * 1.0; return z < 5.0 ? a : z < 7.0 ? c : z < 9.5 ? b : z < 11.0 ? c : a; } // a zigzag belt
  if (style < 3.5) { float z = floor(y * 17.0 / 2.6); return mod(z, 3.0) < 1.0 ? a : mod(z, 3.0) < 2.0 ? b : c; } // rings
  if (style < 4.5) return y > 0.72 ? a : y > 0.66 ? c : two < 0.5 ? c : mix(c, a, 0.82);                  // a cap over fine stripes
  return abs(mod(gore, 6.0) - 2.5) + abs(row - 9.0) < 3.6 ? c : a;                                       // diamonds
}
// the light on one point of the envelope; dot1 is one point of the screen in the balloon's own measure
vec3 sewn(vec3 p, vec3 view, float spin, vec2 look_, float fire, float fine, float dot1){
  float phi = atan(p.x, -p.z) + spin, around = fract(phi / TAU + 4.0), in_ = fract(around * GORES) - 0.5;
  float y = clamp(p.y, 0.0, 1.0), slope = (girth(y + 0.01) - girth(y - 0.01)) / 0.02;
  float row = fract(y * 17.0) - 0.5;
  // each piece of cloth is blown out a little between its tapes, more where it is wide; low down it hangs in folds
  float slack = smoothstep(0.42, 0.02, y);
  float fold = (noise(vec2(around * GORES * 3.0, y * 5.0)) - 0.5) * slack * 1.3 + (noise(vec2(around * GORES * 5.0, y * 26.0)) - 0.5) * 0.35;
  float turn = phi - spin + (in_ * 0.95 + fold * 0.6) * fine;
  vec3 n = normalize(vec3(sin(turn), -slope + row * 0.16 * fine, -cos(turn)));
  // four looks inside one point of the screen, so that no edge between two pieces is a staircase
  float gore = TAU * max(girth(y), 0.03) / GORES * max(-p.z / max(length(p.xz), 0.01), 0.16);
  vec2 step_ = vec2(dot1 / gore / GORES, dot1) * 0.25;
  vec3 c = (cloth(fract(around + step_.x), y + step_.y * 3.0, look_) + cloth(fract(around - step_.x * 3.0 + 1.0), y + step_.y, look_) + cloth(fract(around + step_.x * 3.0), y - step_.y, look_) + cloth(fract(around - step_.x + 1.0), y - step_.y * 3.0, look_)) * 0.25;
  c *= 0.90 + 0.14 * noise(vec2(around * GORES * 1.0, y * 17.0) + look_.y * 7.0);
  float thin = max(dot1 / gore * 0.7, 0.028), tape = smoothstep(0.5 - thin * 1.5, 0.5 - thin * 0.4, abs(in_)) * min(1.0, 0.05 / thin);
  float hem = max(dot1 * 17.0 * 0.7, 0.03);
  c *= (1.0 - 0.5 * tape) * (1.0 - 0.30 * smoothstep(0.5 - hem * 1.5, 0.5 - hem * 0.4, abs(row)) * min(1.0, 0.03 / hem));
  float to = dot(n, sun);
  // the sun on this side; and what comes through both walls from the other, taking color from the cloth
  vec3 light = c * sunlight * max(to, 0.0) * 0.95;
  light += c * mix(vec3(0.75), c, 0.45) * sunlight * (max(-to, 0.0) * 0.62 + 0.13);
  light += c * mix(below, above, 0.5 + 0.5 * n.y) * (0.75 + 0.25 * noise(vec2(around * 9.0, y * 6.0)));
  // nylon has a soft sheen
  vec3 h = normalize(sun + view); light += sunlight * (0.050 * pow(max(dot(n, h), 0.0), 18.0) + 0.05 * pow(1.0 - max(dot(n, view), 0.0), 3.0) * max(to + 0.3, 0.0));
  // the burner inside: bright by the mouth, and the whole envelope a lantern
  vec3 way = vec3(0.0, 0.10, 0.0) - vec3(p.x, y, p.z); float d2 = dot(way, way);
  float shine = 0.055 / (d2 + 0.045) + 0.34 * smoothstep(1.05, 0.35, y);
  vec3 lamp = vec3(1.0, 0.60, 0.24);
  light += inner * fire * (c * 1.15 + 0.05) * lamp * shine * (1.0 - 0.55 * tape) * (0.86 + 0.28 * noise(vec2(around * GORES * 2.0, y * 9.0)));
  return light;
}
// a cable or a rim: how much of a point it covers
float line(vec2 p, vec2 a, vec2 b, float w, float dot1){
  vec2 d = b - a; float k = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0), l = length(p - a - d * k), full = max(w, dot1 * 0.5);
  return smoothstep(full + dot1 * 0.6, full - dot1 * 0.6, l) * min(1.0, w / (dot1 * 0.5));
}
// what a point shows, in the balloon's own measure; dot1 is one point of the screen
vec4 balloon(vec2 q, float tilt, float spin, vec2 look_, float fire, float dot1){
  float fine = smoothstep(0.016, 0.006, dot1);
  vec4 o = vec4(0.0);
  float ct = cos(tilt), st = sin(tilt);
  // the basket hangs straight down; seen from a little below
  float wide = 0.046 * (0.92 + 0.14 * abs(sin(spin * 2.0))), low = ${FOOT.toFixed(3)}, high = low + 0.078;
  if (q.y < 0.06) {
    float ropes = 0.0;
    for (int k = 0; k < 4; k++) { float s = float(k) - 1.5; ropes = max(ropes, line(q, vec2(s * 0.028, high), vec2(s * 0.060, 0.01), 0.0016, dot1)); }
    o = vec4(vec3(0.03, 0.025, 0.02) + above * 0.05, 1.0) * ropes * 0.85;
    // the frame that holds the burners, and people's heads over the rim
    float frame_ = max(line(q, vec2(-0.040, high + 0.052), vec2(0.040, high + 0.052), 0.0035, dot1), max(line(q, vec2(-0.040, high), vec2(-0.040, high + 0.052), 0.0022, dot1), line(q, vec2(0.040, high), vec2(0.040, high + 0.052), 0.0022, dot1)));
    float heads = 0.0;
    for (int k = 0; k < 3; k++) { float s = float(k) - 1.0; vec2 c = vec2(s * 0.024 + 0.004 * sin(look_.y * 9.0 + s * 4.0), high + 0.013 + 0.004 * sin(look_.y * 5.0 + s * 7.0)); heads = max(heads, smoothstep(0.0090 + dot1 * 0.6, 0.0090 - dot1 * 0.6, length((q - c) * vec2(1.0, 0.82)))); }
    vec4 dark = vec4((vec3(0.030, 0.026, 0.026) + sunlight * 0.020 + above * 0.06) + vec3(1.0, 0.5, 0.18) * fire * inner * 0.14, 1.0) * max(frame_, heads); o = dark + o * (1.0 - dark.a);
    vec2 b = vec2(q.x / wide, (q.y - low) / (high - low));
    float box = smoothstep(1.0 + dot1 / wide * 0.6, 1.0 - dot1 / wide * 0.6, abs(b.x) * (1.03 - 0.05 * b.y)) * smoothstep(-dot1 * 7.0, dot1 * 7.0, b.y) * smoothstep(1.0 + dot1 * 7.0, 1.0 - dot1 * 7.0, b.y);
    float weave = 0.5 + 0.5 * sin(b.x * 34.0 + (mod(floor(b.y * 11.0), 2.0)) * 3.14159);
    vec3 cane = mix(vec3(0.17, 0.085, 0.032), vec3(0.40, 0.235, 0.105), mix(0.5, weave * (0.6 + 0.4 * abs(sin(b.y * 34.5))), smoothstep(0.006, 0.002, dot1)));
    cane = mix(cane, vec3(0.07, 0.030, 0.016), smoothstep(0.88, 0.92, b.y) + smoothstep(0.10, 0.06, b.y));
    float side = 0.35 + 0.65 * smoothstep(-1.0, 1.0, b.x * sign(sun.x));
    cane *= sunlight * 0.34 * side * (sun.z < 0.0 ? 1.0 : 0.5) + mix(below, above, 0.45) * 0.8; cane += vec3(1.0, 0.55, 0.2) * fire * inner * 0.05 * b.y;
    o = vec4(cane, 1.0) * box + o * (1.0 - box);
    // the skirt under the mouth, that keeps the wind from the flame
    float hang = smoothstep(-0.052 - dot1 * 0.6, -0.052 + dot1 * 0.6, q.y) * (1.0 - smoothstep(0.0, 0.03, q.y)), brim = 0.084 + 0.30 * (q.y + 0.052);
    float skirt = hang * smoothstep(brim + dot1 * 0.6, brim - dot1 * 0.6, abs(q.x)); float bow = q.x / brim;
    vec3 hem_ = dye(look_.y) * (0.85 + 0.15 * sin(bow * 26.0)) * (sunlight * 0.34 * (0.35 + 0.65 * smoothstep(-1.0, 1.0, bow * sign(sun.x))) + mix(below, above, 0.4)) + dye(look_.y) * vec3(1.0, 0.6, 0.24) * fire * inner * 1.1;
    // the flame
    float f = fire * smoothstep(0.012, 0.0, abs(q.x) - 0.004 * (1.0 - smoothstep(-0.13, 0.02, q.y))) * smoothstep(-0.142, -0.130, q.y) * smoothstep(0.03, -0.06, q.y);
    o = vec4(hem_, 1.0) * skirt + o * (1.0 - skirt);
    o.rgb += mix(vec3(0.5, 0.75, 1.6), vec3(2.6, 1.5, 0.55), smoothstep(-0.13, -0.09, q.y)) * f; o.a = max(o.a, f * 0.6);
  }
  // the way of sight meets the envelope: a few steps are enough for so smooth a thing
  vec3 dir = vec3(0.0, st, ct); vec3 from = vec3(q.x, 0.52, 0.0) + (q.y - 0.52) * vec3(0.0, ct, -st) - dir * 0.75;
  float t = 0.0, close = 1.0; vec3 p = from;
  for (int k = 0; k < 14; k++) {
    p = from + dir * t;
    float bulge = 1.0 + 0.010 * fine * abs(sin((atan(p.x, -p.z) + spin) * GORES * 0.5)) * smoothstep(0.0, 0.4, p.y);
    float d = p.y > 0.336 ? length(p - vec3(0.0, 0.58, 0.0)) - 0.42 * bulge : (length(p.xz) - girth(p.y) * bulge) * 0.80;
    d = max(d, -p.y);
    close = min(close, d); t += d;
    if (t > 1.6) break;
  }
  float cover = smoothstep(dot1 * 0.9, dot1 * 0.1 + 0.0008, close);
  if (cover > 0.0) {
    if (p.y < 0.004) {
      // looking up into the mouth: the inside of the far wall, lit by all that comes through the cloth
      float deep = length(p.xz) / 0.10;
      vec3 in_ = cloth(fract(spin / TAU + p.x), 0.4, look_) * (sunlight * 0.30 + above * 0.3) + vec3(1.0, 0.62, 0.26) * fire * inner * 0.8;
      o = vec4(in_ * mix(1.0, 0.7, deep), 1.0) * cover + o * (1.0 - cover);
    } else {
      vec3 c = sewn(p, -dir, spin, look_, fire, fine, dot1);
      o = vec4(c, 1.0) * cover + o * (1.0 - cover);
    }
  }
  return o;
}`;

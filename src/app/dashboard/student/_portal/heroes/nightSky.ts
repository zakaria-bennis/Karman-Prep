// The night over the Library's observatory: the live site's own sky (founder, 2026-12-23: "I'd prefer that sky ... just a
// little bit more high quality in terms of detail"). Its colors, its Milky Way with the dust lanes, its breathing nebula
// and its stars are the same, each in the same place, wheeling slowly about a pole above the stage. What is finer: the
// dust and the nebula have two more sizes of wisp, two more depths of very faint stars lie behind the three, the Milky
// Way has its grain of stars too small to tell apart, and it is drawn as sharp as the screen, on a canvas of its own
// behind the land (valleyScene.ts).
const COLORS = /* glsl */ `
vec3 nightBase(float y) {
  vec3 c = mix(vec3(0.09, 0.12, 0.31), vec3(0.015, 0.02, 0.09), smoothstep(0.0, 1.0, y));
  return c + vec3(0.10, 0.26, 0.34) * exp(-y * 5.5) * 0.7;        // the last light on the horizon
}
`;

export const NIGHT_FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes, uN, uFocus;
uniform float uTime, uS, uSurge, uReveal, uOpen, uHalfH;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// four sizes of wisp make the live sky; the two finer ones only add detail, and leave its brightness alone
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) { s += a * (noise(p) - (i > 3 ? 0.5 : 0.0)); p = p * 2.03 + 17.1; a *= i > 2 ? 0.7 : 0.5; }
  return s;
}
${COLORS}
vec3 night(vec2 p, float y, vec2 half_, float px) {
  vec3 c = nightBase(y);
  // the whole sky wheels slowly about a pole above the stage
  float a = uTime * 0.006;
  vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * (p - vec2(half_.x * 0.3, half_.y * 1.5));
  // the Milky Way: a band of light with dust lanes through it
  float along = dot(q, vec2(0.8, 0.6));
  float across = dot(q, vec2(-0.6, 0.8)) + 2.1 + 0.4 * sin(along * 0.5);
  float dust = fbm(q * 0.9 + vec2(0.0, uTime * 0.004));
  float lane = fbm(q * 2.3 + 9.0);
  float band = exp(-across * across * 0.9) * (0.4 + dust);
  band *= 1.0 - 0.65 * smoothstep(0.45, 0.75, lane) * exp(-across * across * 2.6);
  float grain = noise(q * 44.0) * noise(q * 97.0 + 5.0) - 0.25;
  c += band * (1.0 + 0.55 * grain) * mix(vec3(0.30, 0.30, 0.66), vec3(0.80, 0.56, 0.62), dust) * (0.6 + 0.12 * uSurge);
  c += vec3(0.14, 0.36, 0.44) * fbm(q * 0.33 + vec2(uTime * 0.012, 4.0)) * 0.2;   // a nebula that breathes
  c += vec3(0.34, 0.16, 0.42) * fbm(q * 0.5 - vec2(uTime * 0.008, 1.0)) * 0.16;
  // stars in five depths: a few bright, very many faint, more of them inside the band
  for (int i = 0; i < 5; i++) {
    float fi = float(i), back = i > 2 ? 0.5 : 1.0;
    float sc = 6.0 + fi * 7.0;
    vec2 g = q * sc + fi * 17.3; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
    float h = hash(id);
    float there = step(0.64 - band * 0.34 - min(fi, 2.0) * 0.05, h);
    vec2 off = (vec2(hash(id + 3.1), hash(id + 5.7)) - 0.5) * 0.72;
    float d = length(f - off) / sc * 6.0;
    float bright = pow(hash(id + 9.2), 3.0 + fi * 1.5);
    float wide = max(mix(0.03, 0.11, bright) * (i > 2 ? 0.7 : 1.0), px * 7.5);   // never finer than the screen can hold
    float core = smoothstep(wide, 0.0, d);
    float glow = exp(-d * 30.0) * bright * 0.7;
    float tw = 0.7 + 0.3 * sin(uTime * (1.2 + h * 3.5) + h * 80.0);
    vec3 tint = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.84, 0.66), hash(id + 7.7));
    c += tint * (core * (0.35 + bright * 1.7) + glow) * tw * there * back;
  }
  return c;
}
void main() {
  vec2 full = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float d = dot(uN, full) - uS;
  if (d < -0.02) { gl_FragColor = vec4(0.0); return; }          // Reading and Writing's half, but for a hair under the seam
  float px = 2.0 * uHalfH / uRes.y;
  vec3 c = night(full * uHalfH, full.y * 0.5 + 0.5, vec2(uHalfH * uRes.x / uRes.y, uHalfH), px);
  c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  // the way in and the way out, as the land has them (valleyLand.ts)
  float shut = uOpen * 4.4 - 0.45;
  float seen = (1.0 - smoothstep(uReveal * 5.0, uReveal * 5.0 + 0.06, abs(d))) * (uOpen <= 0.0 ? 1.0 : smoothstep(shut - 0.45, shut, length(full - uFocus)));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * seen, seen);
}`;

/** The same sky as the land's own water gives it back: only its colors. The land is worked out in light and toned at
 *  the end, so they are taken back through that tone. */
export const NIGHT_IN_WATER = /* glsl */ `
${COLORS}
vec3 nightInWater(vec3 rd) {
  vec3 y = pow(nightBase(clamp(.35 + rd.y * 1.1, 0., 1.)), vec3(2.2));
  vec3 a = 2.43 * y - 2.51, b = .59 * y - .03;
  return (-b - sqrt(b * b - .56 * a * y)) / (2. * a) / 2.6;
}
`;

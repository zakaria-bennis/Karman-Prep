/*
 * How the globe on /sat-prep is painted. Every point of the picture is a ray from the eye: where it meets the ball it
 * takes the painted land (public/globe, made by scripts/dev/globe-bake.mjs), the countries with a page in Karman's
 * coral, the clouds above them with their shadow, and the light of the valley's day or dusk. Where it only passes near,
 * it takes a little of the air around the Earth.
 */
export const MARKS = 8;

export const VERT = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const FRAG = /* glsl */ `
precision highp float;
out vec4 frag;
uniform vec2 uCenter;      // where the ball's middle stands, in the canvas's own pixels, from the bottom left
uniform float uFocal;      // how far the picture lies from the eye, in the same pixels
uniform float uDist;       // how far the eye is from the ball's middle; the ball is 1
uniform mat3 uTurn;        // from the eye's directions to the Earth's
uniform float uTime, uDay, uClear, uNearOn, uQuiet;
uniform sampler2D uWorld, uNear, uClouds, uMarks;
uniform vec4 uPart;        // the finer picture: west, north, width, height
uniform vec4 uBox[${MARKS}];
uniform float uGlow[${MARKS}];
const float PI = 3.14159265;

float luma(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }

/** Where the ray meets a ball of this size, or a negative number. */
float meet(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c;
  return h < 0.0 ? -1.0 : -b - sqrt(h);
}
vec2 place(vec3 e) { return vec2(atan(e.x, e.z), asin(clamp(e.y, -1.0, 1.0))) * 180.0 / PI; }

void main() {
  vec2 q = (gl_FragCoord.xy - uCenter) / uFocal;
  vec3 eye = vec3(0.0, 0.0, uDist);
  vec3 dir = normalize(vec3(q, -1.0));
  vec3 sun = normalize(mix(vec3(-0.66, 0.34, 0.62), vec3(-0.44, 0.62, 0.72), uDay));
  /* how near the ray passes to the ball's middle, and how wide one pixel is there */
  float along = -dot(eye, dir);
  float pass = length(eye + dir * along);
  float px = along / uFocal;
  float ball = clamp((1.0 - pass) / px + 0.5, 0.0, 1.0);

  /* the air: brightest at the edge, on the side of the sun */
  vec3 rimAt = normalize(eye + dir * along);
  float side = smoothstep(-0.75, 0.8, dot(rimAt, sun));
  vec3 air = mix(mix(vec3(0.60, 0.42, 0.78), vec3(1.0, 0.72, 0.56), side), vec3(0.86, 0.95, 1.0), uDay);
  float out1 = max(0.0, pass - 1.0);
  float halo = (exp(-out1 * 26.0) * 0.62 + exp(-out1 * 8.0) * 0.2) * mix(0.35, 1.0, side) * smoothstep(0.2, 0.05, out1);

  float t = meet(eye, dir, 1.0);
  /* on the very edge the ray just misses: take the nearest point of the ball */
  vec3 n = normalize(t > 0.0 ? eye + dir * t : rimAt);
  vec3 e = uTurn * n;
  vec2 at = place(e);
  vec2 dx = dFdx(at), dy = dFdy(at);
  dx.x -= 360.0 * floor(dx.x / 360.0 + 0.5);
  dy.x -= 360.0 * floor(dy.x / 360.0 + 0.5);
  vec2 whole = vec2(1.0 / 360.0, -1.0 / 180.0);
  vec2 uv = vec2(0.5, 0.5) + at * whole;
  vec3 col = textureGrad(uWorld, uv, dx * whole, dy * whole).rgb;
  vec2 fine = vec2(1.0, -1.0) / uPart.zw;
  vec2 nv = (at - uPart.xy) * fine;
  vec2 inside = smoothstep(vec2(0.0), vec2(0.06), nv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - nv);
  float near = inside.x * inside.y * uNearOn;
  if (near > 0.0) col = mix(col, textureGrad(uNear, nv, dx * fine, dy * fine).rgb, near);
  float sea = smoothstep(0.06, 0.3, col.b - col.r);

  /* the countries with a page: the land itself in coral, deeper toward the border, with one pale line round it */
  float ours = 0.0, line = 0.0, lit = 0.0, deep = 0.0;
  for (int i = 0; i < ${MARKS}; i++) {
    vec4 b = uBox[i];
    vec2 p = vec2(at.x - b.x, b.y - at.y) / b.z;
    if (p.x <= 0.0 || p.y <= 0.0 || p.x >= 1.0 || p.y >= 1.0) continue;
    vec2 k = vec2(1.0, -1.0) / b.z * vec2(0.25, 0.5);
    vec2 tile = vec2(float(i % 4), float(i / 4));
    vec3 m = textureGrad(uMarks, (tile + p) * vec2(0.25, 0.5), dx * k, dy * k).rgb;
    ours = max(ours, m.r);
    lit = max(lit, max(m.r, m.b) * uGlow[i]);
    deep = max(deep, m.g);
    line = max(line, m.b * (0.62 + 0.38 * uGlow[i]));
  }
  vec3 coral = mix(vec3(0.98, 0.55, 0.40), vec3(1.0, 0.64, 0.46), lit) * mix(vec3(0.90, 0.98, 1.0), vec3(1.0), uDay);
  float relief = clamp(luma(col) / 0.74, 0.55, 1.22);
  vec3 warm = coral * mix(1.0, relief, 0.6) * mix(1.0, 0.84, deep * (1.0 - 0.5 * lit));
  col = mix(col, warm, ours * mix(0.74, 0.88, lit) * mix(1.0, 0.35 + 0.65 * lit, uQuiet));
  col = mix(col, vec3(1.0, 0.965, 0.9), line * mix(0.8, 0.8 * lit, uQuiet));

  /* the light, gathered into a broad lit side, a soft turn and a cool far side */
  float d = dot(n, sun);
  float day = smoothstep(-0.42, 0.72, d);
  vec3 shade = mix(vec3(0.33, 0.25, 0.52), vec3(0.52, 0.60, 0.84), uDay);
  vec3 light = mix(vec3(1.08, 0.84, 0.74), vec3(1.07, 1.03, 0.97), uDay);

  /* clouds a little above the ground, drifting; they part over our countries and as the eye comes down */
  vec3 toSun = uTurn * sun;
  vec3 east = normalize(vec3(e.z, 0.0, -e.x) + 1e-5);
  vec3 north = cross(e, east);
  float drift = uTime * 0.00045;
  float open = 1.0 - max(uClear, 0.82 * max(ours, lit));
  vec2 cu = uv + vec2(drift, 0.0);
  float lean = 0.0042;
  vec2 off = vec2(dot(toSun, east) / max(0.25, cos(at.y * PI / 180.0)) * 0.5, -dot(toSun, north));
  float under = textureGrad(uClouds, cu + off * lean, dx * whole, dy * whole).r;
  col *= mix(vec3(1.0), mix(vec3(0.66, 0.60, 0.80), vec3(0.70, 0.76, 0.90), uDay), smoothstep(0.1, 0.55, under) * open * 0.75);
  col += sea * pow(max(0.0, dot(reflect(-sun, n), -dir)), 14.0) * mix(vec3(0.42, 0.26, 0.2), vec3(0.24), uDay);
  col *= mix(shade, light, day);

  float tc = meet(eye, dir, 1.013);
  if (tc > 0.0 && open > 0.01) {
    vec3 ce = uTurn * normalize(eye + dir * tc);
    vec2 cat = place(ce);
    vec2 c = vec2(0.5, 0.5) + cat * whole + vec2(drift, 0.0);
    vec2 gx = dFdx(cat), gy = dFdy(cat);
    gx.x -= 360.0 * floor(gx.x / 360.0 + 0.5);
    gy.x -= 360.0 * floor(gy.x / 360.0 + 0.5);
    gx *= whole; gy *= whole;
    float h = textureGrad(uClouds, c, gx, gy).r;
    float toward = textureGrad(uClouds, c + off * 0.0026, gx, gy).r;
    float body = smoothstep(0.1, 0.5, h);
    float bright = clamp(0.62 + (h - toward) * 2.6 + (h - 0.6) * 0.35, 0.0, 1.0);
    vec3 low = mix(vec3(0.56, 0.42, 0.68), vec3(0.72, 0.80, 0.95), uDay);
    vec3 high = mix(vec3(1.0, 0.86, 0.80), vec3(1.0, 0.995, 0.98), uDay);
    vec3 puff = mix(low, high, bright) * mix(mix(vec3(0.62, 0.54, 0.80), vec3(0.72, 0.78, 0.94), uDay), vec3(1.0), day);
    col = mix(col, puff, body * open * 0.94);
  }

  /* the air in front of the far edge */
  float edge = pow(1.0 - max(0.0, dot(n, -dir)), 3.2);
  col = mix(col, air, edge * mix(0.34, 0.8, side) * (1.0 - 0.6 * uClear));

  /* the colors are already multiplied by how solid they are, as the page expects */
  float solid = ball + (1.0 - ball) * halo;
  frag = vec4(col * ball + air * halo * (1.0 - ball), solid);
}
`;

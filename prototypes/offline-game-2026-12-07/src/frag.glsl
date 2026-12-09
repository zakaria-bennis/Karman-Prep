precision highp float;
uniform vec2 uRes; uniform float uTime;
uniform vec3 uCam, uF, uR, uU; uniform vec2 uTan;
uniform vec3 uBall; uniform vec3 uTrail[10];
uniform vec3 uYou, uKar; // x, z, flash
uniform vec3 uCourt; // half width, near row, paddle width
uniform vec4 uRip[8];
uniform vec3 uFlat; // centre x, centre y, pixels per unit (look 2)

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*noise(p); p = p*2.03 + 17.0; a *= 0.5; } return s; }

#if LOOK == 0
// the moon lake: indigo night, a cool moon, mint for you, cream for Karman, a gold ball
const vec3 TOP = vec3(0.020, 0.028, 0.090), MID = vec3(0.060, 0.066, 0.230), LOW = vec3(0.250, 0.180, 0.420);
const vec3 GLOW = vec3(0.50, 0.32, 0.58), DEEP = vec3(0.012, 0.018, 0.060);
const vec3 HILL1 = vec3(0.090, 0.085, 0.230), HILL2 = vec3(0.040, 0.045, 0.130);
const vec3 BALL = vec3(1.0, 0.84, 0.48), YOU = vec3(0.56, 0.90, 0.765), KAR = vec3(0.965, 0.945, 0.906);
const vec3 SUN = vec3(-0.30, 0.20, -0.93); const float SUNSIZE = 0.99975; const vec3 SUNCOL = vec3(1.0, 0.95, 0.86);
const float STARS = 1.0;
#elif LOOK == 1
// the gold dusk: the sun just gone behind the hills, its gold on the water, gold for you
const vec3 TOP = vec3(0.022, 0.026, 0.075), MID = vec3(0.090, 0.060, 0.180), LOW = vec3(0.900, 0.480, 0.220);
const vec3 GLOW = vec3(1.00, 0.62, 0.26), DEEP = vec3(0.016, 0.018, 0.050);
const vec3 HILL1 = vec3(0.230, 0.120, 0.200), HILL2 = vec3(0.075, 0.050, 0.110);
const vec3 BALL = vec3(1.0, 0.95, 0.82), YOU = vec3(1.0, 0.76, 0.34), KAR = vec3(0.965, 0.945, 0.906);
const vec3 SUN = vec3(0.0, 0.012, -1.0); const float SUNSIZE = 0.99965; const vec3 SUNCOL = vec3(1.0, 0.80, 0.48);
const float STARS = 0.55;
#else
const vec3 BALL = vec3(1.0, 0.86, 0.50), YOU = vec3(1.0, 0.80, 0.38), KAR = vec3(0.86, 0.84, 0.92);
#endif

#if LOOK < 2
vec3 sky(vec3 d){
  float up = max(d.y, 0.0);
  float az = atan(d.x, -d.z);
  float saz = atan(SUN.x, -SUN.z);
  vec3 c = mix(LOW, MID, smoothstep(0.0, LOOK == 1 ? 0.16 : 0.24, up));
  c = mix(c, TOP, smoothstep(0.12, 0.7, up));
  float near = exp(-abs(az - saz) * (LOOK == 1 ? 0.9 : 1.6));
  c += GLOW * (LOOK == 1 ? 0.55 : 0.22) * near * exp(-up * (LOOK == 1 ? 7.0 : 9.0));
  // a thin band of cloud, lit from below
  float band = fbm(vec2(az * 2.4 + uTime * 0.004, d.y * 16.0));
  c += GLOW * (LOOK == 1 ? 0.30 : 0.12) * smoothstep(0.55, 0.85, band) * smoothstep(0.02, 0.09, d.y) * smoothstep(0.42, 0.12, d.y) * (0.4 + 0.6 * near);
  // stars
  vec2 uv = vec2(az, asin(clamp(d.y, -1.0, 1.0))) * 46.0;
  vec2 id = floor(uv), f = fract(uv) - 0.5;
  float r = hash(id);
  vec2 off = (vec2(hash(id + 1.7), hash(id + 9.2)) - 0.5) * 0.6;
  float s = step(0.91, r) * smoothstep(0.10 * (0.5 + r), 0.0, length(f + off));
  s *= 0.6 + 0.4 * sin(uTime * (0.7 + r * 2.0) + r * 40.0);
  c += vec3(1.0, 0.93, 0.80) * s * STARS * smoothstep(0.10, 0.5, d.y);
  // moon or sun
  float m = dot(d, normalize(SUN));
  c += SUNCOL * (LOOK == 1 ? 0.35 : 0.10) * pow(max(m, 0.0), LOOK == 1 ? 30.0 : 400.0) + SUNCOL * (LOOK == 1 ? 0.0 : 0.06) * pow(max(m, 0.0), 40.0);
  c = mix(c, SUNCOL * 1.05, smoothstep(SUNSIZE - 0.00004, SUNSIZE, m) * (LOOK == 1 ? 0.0 : 1.0));
  // two rows of hills; the far one takes the sky's haze
  float h1 = 0.035 + 0.075 * fbm(vec2(az * 2.2 + 3.0, 0.5));
  float h2 = 0.012 + 0.050 * fbm(vec2(az * 3.8 + 11.0, 2.5));
  vec3 rim = GLOW * 0.5 * near;
  float e1 = smoothstep(0.0025, -0.0025, d.y - h1);
  float e2 = smoothstep(0.0025, -0.0025, d.y - h2);
  c = mix(c, mix(HILL1, LOW * 0.5, 0.25) + rim * smoothstep(-0.012, 0.0, d.y - h1) * 0.8, e1);
  c = mix(c, HILL2 + rim * 0.5 * smoothstep(-0.008, 0.0, d.y - h2), e2);
  return c;
}

// the distance from a ray to a short segment, and how far along the ray that is
float seg(vec3 ro, vec3 rd, vec3 a, vec3 b, out float t){
  vec3 ba = b - a, w = ro - a;
  float bb = dot(rd, ba), cc = dot(ba, ba), dd = dot(rd, w), ee = dot(ba, w);
  float den = max(cc - bb * bb, 1e-5);
  float s = clamp((ee - bb * dd) / den, 0.0, 1.0);
  vec3 q = a + ba * s;
  t = max(dot(q - ro, rd), 0.0);
  return length(ro + rd * t - q);
}
float pt(vec3 ro, vec3 rd, vec3 p, out float t){ t = max(dot(p - ro, rd), 0.0); return length(ro + rd * t - p); }

// soft lights: the ball, its tail and the two paddles; solid says whether paddles are drawn solid
vec3 lights(vec3 ro, vec3 rd, float px, float solid, inout vec3 base){
  vec3 add = vec3(0.0); float t;
  float on = step(-10.0, uBall.y);
  float d = pt(ro, rd, uBall, t);
  add += on * BALL * (0.022 / (d * d + 0.022) * 0.55 + smoothstep(0.30 + px * t, 0.24, d) * 1.2);
  for (int i = 0; i < 10; i++){
    float k = 1.0 - float(i) / 10.0;
    float di = pt(ro, rd, uTrail[i], t);
    add += on * BALL * 0.12 * k * k * 0.03 / (di * di + 0.03 * k);
  }
  float pw = uCourt.z * 0.5 - 0.22;
  for (int j = 0; j < 2; j++){
    vec3 P = j == 0 ? uYou : uKar;
    vec3 col = j == 0 ? YOU : KAR;
    vec3 a = vec3(P.x - pw, 0.36, P.y), b = vec3(P.x + pw, 0.36, P.y);
    float dp = seg(ro, rd, a, b, t);
    float edge = smoothstep(0.22 + px * t, 0.22 - px * t, dp);
    float shade = 0.82 + 0.18 * smoothstep(0.22, 0.0, dp);
    base = mix(base, col * shade * (1.0 + P.z * 0.6), edge * solid);
    add += col * (0.25 + P.z) * 0.05 / (dp * dp + 0.05) * (1.0 - edge * solid);
  }
  return add;
}

vec3 render(vec3 ro, vec3 rd){
  float px = 2.0 * uTan.y / uRes.y; // a pixel's angle
  vec3 col;
  if (rd.y >= -0.0005){
    col = sky(rd);
  } else {
    float t = -ro.y / rd.y;
    vec3 p = ro + rd * t;
    vec2 q = p.xz;
    float calm = 1.0 / (1.0 + t * 0.04);
    float n0 = fbm(q * 0.42 + vec2(0.0, uTime * 0.22));
    vec2 g = vec2(fbm((q + vec2(0.25, 0.0)) * 0.42 + vec2(0.0, uTime * 0.22)) - n0,
                  fbm((q + vec2(0.0, 0.25)) * 0.42 + vec2(0.0, uTime * 0.22)) - n0) / 0.25;
    for (int i = 0; i < 8; i++){
      vec4 r = uRip[i]; float age = uTime - r.z;
      if (age < 0.0 || age > 3.0) continue;
      vec2 dv = q - r.xy; float dist = length(dv) + 1e-4; float rad = age * 2.6;
      g += dv / dist * sin((dist - rad) * 6.0) * exp(-abs(dist - rad) * 1.7) * exp(-age * 1.2) * r.w * 2.2;
    }
    vec3 N = normalize(vec3(-g.x * 0.3 * calm, 1.0, -g.y * 0.3 * calm));
    vec3 R = reflect(rd, N);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, N), 0.0), 5.0);
    vec3 refl = sky(R);
    vec3 dummy = refl;
    refl += lights(p, R, px * 3.0, 0.0, dummy) * 0.8;
    col = mix(DEEP, refl, clamp(0.3 + fres * 1.4, 0.0, 1.0));
    col += SUNCOL * pow(max(dot(R, normalize(SUN)), 0.0), LOOK == 1 ? 60.0 : 260.0) * (LOOK == 1 ? 0.5 : 1.1);
    // pools of light on the water under the ball and the paddles
    col += step(-10.0, uBall.y) * BALL * 0.16 * exp(-length(q - uBall.xz) * 1.4);
    col += YOU * (0.05 + uYou.z * 0.2) * exp(-length(vec2(max(abs(q.x - uYou.x) - uCourt.z * 0.5, 0.0), q.y - uYou.y)) * 1.6);
    col += KAR * (0.04 + uKar.z * 0.2) * exp(-length(vec2(max(abs(q.x - uKar.x) - uCourt.z * 0.5, 0.0), q.y - uKar.y)) * 1.6);
    // the edges of the court: soft lines of light on the water, fading at both ends
    float along = smoothstep(uCourt.y + 4.0, uCourt.y + 1.0, abs(q.y));
    float w = max(px * t / max(-rd.y, 0.06), 0.02);
    float side = exp(-abs(abs(q.x) - uCourt.x) / w * 0.9) * along;
    float mid = exp(-abs(q.y) / (w * 1.4)) * step(abs(q.x), uCourt.x) * 0.45;
    col += (LOOK == 1 ? vec3(1.0, 0.85, 0.6) : vec3(0.85, 0.85, 1.0)) * (side * 0.30 + mid * 0.16) * calm * 1.6;
    col = mix(col, sky(vec3(rd.x, 0.0, rd.z)), smoothstep(90.0, 420.0, t));
  }
  vec3 base = col;
  vec3 add = lights(ro, rd, px, 1.0, base);
  return base + add;
}
#endif

void main(){
  vec2 fc = gl_FragCoord.xy;
#if LOOK < 2
  vec2 uv = fc / uRes * 2.0 - 1.0;
  vec3 rd = normalize(uF + uv.x * uTan.x * uR + uv.y * uTan.y * uU);
  vec3 col = render(uCam, rd);
  // a little vignette and grain
  col *= 1.0 - 0.25 * pow(length(uv * vec2(0.8, 1.0)) * 0.72, 2.5);
#else
  // straight down onto the night: the court is a strip of sky, framed by stars
  vec2 w = (fc - uFlat.xy) / uFlat.z; w.y = -w.y; // x across, y from Karman (negative) to you
  float pxw = 1.0 / uFlat.z;
  vec2 uv = fc / uRes;
  vec3 col = mix(vec3(0.016, 0.020, 0.060), vec3(0.050, 0.045, 0.150), uv.y);
  float neb = fbm(uv * vec2(2.2, 1.4) + vec2(uTime * 0.006, 0.0));
  float neb2 = fbm(uv * 4.0 + 9.0 - vec2(0.0, uTime * 0.004));
  col += vec3(0.30, 0.14, 0.40) * 0.45 * smoothstep(0.42, 0.85, neb) * (0.5 + neb2);
  col += vec3(0.95, 0.62, 0.30) * 0.10 * smoothstep(0.6, 0.95, neb * neb2 * 1.6);
  for (int layer = 0; layer < 3; layer++){
    float sc = 90.0 + float(layer) * 70.0;
    vec2 sv = fc / uRes.y * sc;
    vec2 id = floor(sv), f = fract(sv) - 0.5;
    float r = hash(id + float(layer) * 31.0);
    vec2 off = (vec2(hash(id + 1.7), hash(id + 9.2)) - 0.5) * 0.6;
    float s = step(0.93, r) * smoothstep(0.16 * (0.4 + r), 0.0, length(f + off));
    s *= 0.6 + 0.4 * sin(uTime * (0.6 + r * 2.0) + r * 50.0);
    col += vec3(1.0, 0.94, 0.84) * s * (1.0 - float(layer) * 0.3);
  }
  // the court: the edges are rows of small stars, the middle a faint dotted line
  float H = uCourt.x, L = uCourt.y + 1.4;
  float inside = step(abs(w.x), H) * step(abs(w.y), L);
  for (int e = 0; e < 2; e++){
    float sx = e == 0 ? -H : H;
    float yy = clamp(floor(w.y / 0.7 + 0.5) * 0.7, -L, L);
    float d = length(w - vec2(sx, yy));
    float tw = 0.75 + 0.25 * sin(uTime * 1.3 + yy * 3.0 + float(e) * 2.0);
    col += vec3(1.0, 0.92, 0.78) * (smoothstep(0.07 + pxw, 0.03, d) * 0.9 + 0.012 / (d * d + 0.012) * 0.10) * tw;
    col += vec3(0.9, 0.85, 1.0) * 0.07 * exp(-abs(w.x - sx) / 0.10) * step(abs(w.y), L);
  }
  float xx = clamp(floor(w.x / 0.5 + 0.5) * 0.5, -H, H);
  col += vec3(0.9, 0.88, 1.0) * smoothstep(0.045 + pxw, 0.01, length(w - vec2(xx, 0.0))) * 0.45;
  // ripples become rings of light
  for (int i = 0; i < 8; i++){
    vec4 r = uRip[i]; float age = uTime - r.z;
    if (age < 0.0 || age > 1.6) continue;
    float d = abs(length(w - r.xy) - age * 2.4);
    col += BALL * 0.5 * r.w * exp(-d / 0.06) * exp(-age * 2.6);
  }
  // paddles: soft rounded bars of light
  for (int j = 0; j < 2; j++){
    vec3 P = j == 0 ? uYou : uKar; vec3 c = j == 0 ? YOU : KAR;
    vec2 dq = vec2(max(abs(w.x - P.x) - (uCourt.z * 0.5 - 0.18), 0.0), w.y - P.y);
    float d = length(dq) - 0.18;
    col = mix(col, c * (1.0 + P.z * 0.5), smoothstep(pxw, -pxw, d));
    col += c * (0.18 + P.z * 0.8) * 0.08 / (max(d, 0.0) * max(d, 0.0) + 0.08);
  }
  // the ball: a small comet with a gold tail
  float on = step(-10.0, uBall.y);
  for (int i = 0; i < 10; i++){
    float k = 1.0 - float(i) / 10.0;
    float d = length(w - uTrail[i].xz);
    col += on * BALL * 0.22 * k * k * 0.02 / (d * d + 0.02 * k);
  }
  float db = length(w - uBall.xz);
  col += on * (BALL * (0.05 / (db * db + 0.05) * 0.5) + vec3(1.0, 0.97, 0.9) * smoothstep(0.24 + pxw, 0.2, db));
  col *= 1.0 - 0.3 * pow(length(uv - 0.5) * 1.2, 2.5);
#endif
  col += (hash(fc + fract(uTime) * 13.0) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}

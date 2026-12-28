/* The marsh: the painting they come out of, and the shallow water on the ledge that shows it all once more. */
import { THREE, V } from "./kit";
import { VERT } from "./form";
import { PRE } from "./paint";
import { HEAD } from "./soft";
import { DOZE } from "./can-paint";
import { POND } from "./crane-flock";

const MARSH = /* glsl */ `${HEAD}
uniform vec3 uOrb;
uniform float uSmall;
const float SEA = 1.60;                        /* where the land ends */
float puffs(vec3 w) { return rough3(w * 1.4) * 0.58 + rough3(w * 3.9 + 3.0) * 0.28 + rough3(w * 10.0) * 0.14; }
/* the air over it: a clear low sun, or a great gold moon */
vec3 air(vec2 p, float clouds) {
  float high = clamp((p.y - SEA) / 1.39, 0.0, 1.0), d = length((p - uOrb.xy) * vec2(0.92, 1.12));
  vec3 day_ = mix(mix(vec3(1.16, 0.74, 0.38), vec3(0.80, 0.72, 0.58), smoothstep(0.0, 0.34, high)), vec3(0.15, 0.33, 0.55), smoothstep(0.12, 0.95, high + 0.14 * smoothstep(0.3, 1.6, d)));
  day_ += vec3(1.0, 0.74, 0.40) * (exp(-d * 2.6) * 0.62 + exp(-d * d * 60.0) * 1.1) + vec3(1.0, 0.90, 0.70) * smoothstep(0.086, 0.076, length(p - uOrb.xy)) * 3.4;
  vec3 dark_ = mix(vec3(0.115, 0.092, 0.082), vec3(0.010, 0.018, 0.046), smoothstep(0.0, 0.62, high));
  dark_ += vec3(0.56, 0.31, 0.10) * (exp(-d * 2.7) * 0.44 + exp(-d * d * 26.0) * 0.40);
  if (uDay < 0.999) {
    float stars = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 g = p * (k == 0 ? 15.0 : 33.0) + float(k) * 5.3, i = floor(g);
      float h = hash(vec3(i, 3.0 + float(k))), h2 = hash(vec3(i, 9.0)); vec2 o = fract(g) - 0.2 - 0.6 * vec2(h2, hash(vec3(i, 17.0)));
      stars += step(k == 0 ? 0.80 : 0.64, h) * exp(-dot(o, o) / (k == 0 ? 0.0011 : 0.0024)) * (k == 0 ? 0.30 + 1.3 * h2 * h2 * h2 : 0.18);
    }
    dark_ += vec3(0.85, 0.90, 1.0) * stars * smoothstep(0.10, 0.45, high) * (1.0 - exp(-d * 2.4));
    vec2 q = (p - uOrb.xy) / 0.150; float r2 = dot(q, q);
    float seas = rough3(vec3(q * 1.6 + 4.0, 2.0)) * 0.6 + rough3(vec3(q * 4.5, 6.0)) * 0.4;
    dark_ = mix(dark_, vec3(1.0, 0.56, 0.19) * (0.62 + 0.62 * smoothstep(0.30, 0.62, seas)) * mix(vec3(1.0, 0.80, 0.62), vec3(1.12, 1.18, 1.35), smoothstep(-0.9, 0.8, q.y)) * 1.12, smoothstep(1.0, 0.95, r2));
  }
  vec3 c = mix(dark_, day_, uDay);
  if (clouds > 0.0) {
    /* long banks of cloud, lit from below and behind */
    vec3 w = vec3(p.x * 0.80 + uTime * 0.010, (p.y - SEA) * 2.5, uTime * 0.008);
    w.xy += 0.5 * (vec2(rough3(w * 1.2 + 2.0), rough3(w * 1.2 + 9.0)) - 0.5);
    float puff = puffs(w), side = clamp((puff - puffs(w + vec3(normalize(uOrb.xy - p + 1e-4) * vec2(0.09, 0.16), 0.0))) * 7.0 + 0.45, 0.0, 1.0);
    float bank = smoothstep(0.50, 0.68, puff + 0.06 * sin(p.x * 2.3 + 1.0)) * smoothstep(0.05, 0.22, high) * smoothstep(1.15, 0.55, high);
    vec3 lit_ = mix(mix(vec3(0.022, 0.026, 0.044), vec3(0.300, 0.215, 0.140), side * exp(-d * 0.9)), mix(vec3(0.46, 0.45, 0.50), vec3(1.30, 1.04, 0.74), side), uDay);
    c = mix(c, lit_, bank * 0.86 * clouds * smoothstep(0.07, 0.20, d));
    /* and thin ones, high up */
    float thin = smoothstep(0.46, 0.80, rough3(vec3(p.x * 1.1 + 0.5 * p.y - uTime * 0.012, p.y * 7.0 + 0.8 * rough3(vec3(p * 2.0, 1.0)), 4.0))) * smoothstep(0.30, 0.75, high);
    c += mix(vec3(0.030, 0.030, 0.040), vec3(0.34, 0.29, 0.24), uDay) * thin * clouds;
  }
  return c;
}
/* reeds, one by one: x across, y up from their foot, k the row; gives how much of a stem is here, and how high on it */
vec2 reeds(vec2 p, float cell, float tall, float k, float wide) {
  vec2 got = vec2(0.0);
  float px = fwidth(p.x) * 0.7;
  for (int j = -2; j <= 2; j++) {
    float i = floor(p.x / cell) + float(j), a = hash(vec3(i, k, 1.0)), b = hash(vec3(i, k, 5.0)), c = hash(vec3(i, k, 9.0)), h = tall * (0.45 + 0.60 * a * a + 0.25 * b) * (0.65 + 0.5 * lump(vec3(i * cell * 3.0, k, 2.0)));
    float t = p.y / h; if (t > 1.05 || t < -0.4 || h < 0.10 * (0.5 + c) + 0.02 * k) continue;
    float t0 = max(t, 0.0), lean = (b - 0.5) * 0.9 + 0.13 * sin(uTime * (0.7 + 0.4 * c) + i * 0.35 + k), x = (i + 0.5 + (c - 0.5) * 0.9) * cell + lean * h * 0.36 * t0 * t0 + (c > 0.62 ? (b - 0.5) * h * 0.9 * pow(max(t - 0.62, 0.0), 1.5) : 0.0);
    float w = wide * (0.7 + 0.6 * b) * (1.0 - 0.85 * t0);
    /* some carry a brown head */
    if (a > 0.86 && k > 1.5) { float e = (t - 0.86) / 0.085; w = max(w * 0.55, abs(e) < 1.0 ? wide * 1.9 * sqrt(1.0 - e * e * e * e) : 0.0); }
    float thin_ = min(1.0, w / (px * 0.8) + 0.25); w = max(w, px * 0.8);
    float on_ = thin_ * smoothstep(w + px, w - px, abs(p.x - x)) * smoothstep(1.02, 0.98, t);
    if (on_ > got.x) got = vec2(on_, t0 + (a > 0.86 && k > 1.5 && abs(t - 0.86) < 0.085 ? 2.0 : 0.0) + 4.0 * floor(b * 7.0));
  }
  return got;
}
void main() {
  vec2 p = vBay.xy;
  vec3 c = air(p, 1.0), haze = mix(vec3(0.120, 0.092, 0.075), vec3(1.02, 0.80, 0.56), uDay);
  /* a far shore: trees, one behind another, in the mist */
  for (int k = 0; k < 3; k++) {
    float f = float(k), h = SEA + 0.010 - 0.012 * f + (0.085 - 0.018 * f) * smoothstep(0.30, 0.75, rough3(vec3(p.x * (1.9 + f) + f * 9.0, f, 1.0))) + 0.022 * rough3(vec3(p.x * (17.0 + 6.0 * f), f, 4.0)) + 0.007 * rough3(vec3(p.x * 70.0, f, 6.0));
    vec3 own = mix(mix(vec3(0.030, 0.034, 0.044), vec3(0.014, 0.018, 0.024), f * 0.5), mix(vec3(0.42, 0.40, 0.36), vec3(0.19, 0.20, 0.13), f * 0.5), uDay);
    own = mix(own, haze, 0.70 - 0.22 * f + 0.25 * smoothstep(0.05, 0.0, p.y - SEA) + 0.25 * exp(-abs(p.x - uOrb.x) * 3.0));
    c = mix(c, own, smoothstep(-0.0025, 0.0025, h - p.y));
  }
  if (p.y < SEA) {
    /* the flat: open water winding through grass, out to the shore */
    float d = SEA - p.y, z = 0.30 / (d + 0.012), x = (p.x + 0.15) * z * 0.42;
    float bed = rough3(vec3(x * 1.25 + 0.55 * sin(z * 0.75) + 5.0, z * 0.78, 3.0)) * 0.72 + rough3(vec3(x * 4.5, z * 2.6, 7.0)) * 0.28;
    float t = uTime * 0.5, rip = (lump(vec3(p.x * 26.0, d * 210.0 / (0.4 + d * 2.4) + t, t * 0.6)) - 0.5) + 0.5 * (lump(vec3(p.x * 60.0, d * 420.0 / (0.4 + d * 2.4) - t, t)) - 0.5);
    vec2 up_ = vec2(p.x + 0.030 * rip * d * 3.0, SEA + d * 1.35 + 0.10 * rip * (0.15 + d));
    vec3 water = air(up_, uSmall > 0.5 ? 0.0 : 0.7) * mix(0.72, 0.80, uDay);
    water = mix(water, mix(vec3(0.020, 0.022, 0.026), vec3(0.20, 0.22, 0.17), uDay), 0.12 + 0.35 * smoothstep(0.1, 0.5, d));
    /* the way of light on it */
    float path = exp(-pow((p.x - uOrb.x) / (0.075 + 0.26 * d), 2.0)), glint = smoothstep(0.10, 0.42, rip + 0.25 * path);
    water += mix(vec3(1.0, 0.62, 0.27) * 1.05, vec3(1.0, 0.80, 0.50) * 1.5, uDay) * path * (0.10 + 0.9 * glint) * (0.45 + 0.55 * exp(-d * 2.0));
    vec3 ground = water * mix(1.0, 0.62, smoothstep(0.455, 0.505, bed));
    /* tussocks, row before row: each stands on its own line and hides the foot of the one behind */
    float s0 = log(d + 0.03) / 0.115;
    for (int j = 0; j < (uSmall > 0.5 ? 4 : 6); j++) {
      float i = floor(s0) + 1.0 + float(j), jit = hash(vec3(i, 2.0, 7.0)), dj = exp((i + 0.5 * jit) * 0.115) - 0.03, di = dj + (0.012 + 0.16 * dj) * (rough3(vec3(p.x * 5.0 / (0.12 + dj), i * 2.3, 6.0)) - 0.5) + 0.006 * (lump(vec3(p.x * 160.0, i, 1.0)) - 0.5), over = di - d;
      if (over < 0.0) continue;
      float zi = 0.30 / (di + 0.012), xi = (p.x + 0.15) * zi * 0.42;
      float bi = rough3(vec3(xi * 1.25 + 0.55 * sin(zi * 0.75) + 5.0, zi * 0.78, 3.0)) * 0.72 + rough3(vec3(xi * 4.5, zi * 2.6, 7.0)) * 0.28 + 0.05 * smoothstep(0.35, 0.0, di) - 0.10 * exp(-pow((p.x - uOrb.x - 0.10 * sin(zi * 1.1)) * (1.4 + 2.0 * di), 2.0) * 3.5);
      float on_ = smoothstep(0.500, 0.560, bi); if (on_ <= 0.0) continue;
      float size = 0.030 + 0.42 * di, sway = 0.02 * sin(uTime * 0.8 + p.x * 4.0 + i), bx = (p.x + (sway + 0.35 * (lump(vec3(p.x * 9.0 / size * 0.2, i, 3.0)) - 0.5)) * over) / size;
      float blade_ = lump(vec3(bx * 46.0, i * 3.7, 1.0)) * 0.6 + lump(vec3(bx * 110.0, i * 3.7, 5.0)) * 0.4, tuft = rough3(vec3(bx * 5.0, i * 1.9, 8.0)), h = size * (0.16 + 0.42 * tuft * on_ + 0.30 * (blade_ - 0.4)) * on_;
      float in_ = smoothstep(0.0, 0.10 * size, h - over); if (in_ <= 0.0) continue;
      float r = clamp(over / max(h, 1e-3), 0.0, 1.0), back = exp(-abs(p.x - uOrb.x) * 1.7);
      vec3 grass = mix(mix(vec3(0.007, 0.008, 0.007), vec3(0.105, 0.070, 0.032) * (0.45 + 1.1 * back), r * (0.35 + 0.8 * blade_)), mix(vec3(0.040, 0.044, 0.014), vec3(0.80, 0.52, 0.15) * (0.42 + 0.85 * back), r * (0.30 + 0.85 * blade_)), uDay);
      grass = mix(grass, haze, 0.62 * exp(-di * 7.0));
      ground = mix(ground, grass, in_);
    }
    c = mix(ground, haze, exp(-d * 13.0) * 0.78);
  }
  /* mist, lying low */
  float fog = exp(-pow((p.y - SEA + 0.02) / 0.075, 2.0)) * (0.35 + 0.65 * rough3(vec3(p.x * 1.6 + uTime * 0.020, p.y * 9.0, uTime * 0.02)));
  c = mix(c, haze * mix(1.15, 1.02, uDay), fog * 0.55);
  /* the reeds before us */
  for (int k = 0; k < 3; k++) {
    float f = float(k), foot = 1.30 - 0.135 * f, y = p.y - foot + 0.035 * sin(p.x * 3.0 + f * 2.0), open_ = smoothstep(0.10, 0.62, abs(p.x - 0.02 + 0.12 * f));
    if ((k == 0 && uSmall > 0.5) || open_ < 0.02) continue;
    vec2 g = reeds(vec2(p.x + f * 3.1, y), 0.0125 + 0.0070 * f, (0.30 + 0.20 * f) * open_, f + 1.0, 0.0016 + 0.0013 * f);
    if (g.x <= 0.0) continue;
    float id = floor(g.y / 4.0) / 7.0, r = g.y - 4.0 * floor(g.y / 4.0); float head_ = step(1.9, r); r -= 2.0 * head_;
    float back = exp(-abs(p.x - uOrb.x) * 1.3);
    vec3 stem = mix(mix(vec3(0.006, 0.007, 0.007), vec3(0.075, 0.050, 0.026) * (0.5 + back), r * (0.4 + id)), mix(vec3(0.040, 0.044, 0.014), vec3(0.72, 0.50, 0.17) * (0.45 + 0.85 * back), clamp(r * (0.5 + 0.8 * id), 0.0, 1.0)), uDay);
    stem = mix(stem, mix(vec3(0.016, 0.010, 0.007), vec3(0.16, 0.080, 0.035), uDay), head_);
    c = mix(c, mix(stem, haze, 0.16 - 0.08 * f), g.x);
  }
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30, under = front - up_;
  vec2 in_ = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, min(in_.x, in_.y)));
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(under, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  give(c, smoothstep(front + 0.03, front - 0.03, up_));
}`;

/** The painting. */
export function painting(stage, orb, few) {
  const pane = new THREE.PlaneGeometry(2.07, 1.875, 32, 1),
    pos = pane.attributes.position,
    uv = pane.attributes.uv,
    tone = new Uint8Array(uv.count * 4).fill(255);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - 0.006;
    pos.setXYZ(i, x, pos.getY(i) + 2.057, 0.007 + (x * x) / 32);
    tone[i * 4] = uv.getX(i) * 255;
    tone[i * 4 + 1] = uv.getY(i) * 255;
  }
  pane.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
  const m = new THREE.Mesh(
    pane,
    new THREE.ShaderMaterial({
      uniforms: {
        ...stage.shared,
        uMove: { value: new THREE.Matrix4() },
        uNear: { value: 0 },
        uSun: { value: V(0, 0, 1) },
        uOrb: orb,
        uSmall: { value: few ? 1 : 0 },
      },
      vertexShader: VERT,
      fragmentShader: MARSH,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  m.frustumCulled = false;
  m.renderOrder = -4;
  m.layers.enable(1);
  stage.group.add(m);
}

const RINGS = 18;
const WATER = /* glsl */ `${PRE}
${DOZE}
uniform sampler2D uRefl;
uniform vec2 uRes;
uniform float uHas;
uniform vec4 uRings[${RINGS}]; /* where, how long ago, how hard */
vec2 slope(vec2 p) {
  vec2 g = vec2(0.0);
  /* a breath of wind */
  float t = uTime;
  g += 0.010 * vec2(cos(p.x * 21.0 + p.y * 9.0 + t * 1.3), 0.8 * cos(p.y * 27.0 - p.x * 6.0 - t * 1.1));
  g += 0.008 * vec2(cos(p.x * 47.0 - p.y * 31.0 - t * 1.9), cos(p.y * 55.0 + p.x * 23.0 + t * 2.1));
  g += 0.030 * (vec2(lump(vec3(p * 16.0, t * 0.5)), lump(vec3(p * 16.0 + 7.0, t * 0.5))) - 0.5);
  for (int i = 0; i < ${RINGS}; i++) {
    float age = uRings[i].z, much = uRings[i].w;
    if (much <= 0.0 || age <= 0.0) continue;
    vec2 o = p - uRings[i].xy; float d = length(o) + 1e-4, front = 0.30 * age, k = (d - front * 0.70) / (0.030 + 0.16 * age);
    g += o / d * cos((d - front) * 105.0 / (1.0 + 0.5 * age)) * exp(-k * k) * much * 0.26 * exp(-age * 1.25) * smoothstep(0.0, 0.06, age);
  }
  return g;
}
void main() {
  vec2 p = vBay.xz;
  vec3 v = normalize(uEyeAt - vAt); vec2 g = slope(p);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float nv = max(dot(n, v), 0.02), f = 0.03 + 0.97 * pow(1.0 - nv, 3.3);
  vec3 back = reflect(-v, n); back.y = abs(back.y);
  /* what stands behind it is the painting: its low bright air, and dark above */
  float deep = vTone.x * 255.0 / 250.0 * 0.05, far_ = smoothstep(1.25, 0.15, p.y);
  float tilt = clamp(far_ + g.y * 7.0 + g.x * 2.0, 0.0, 1.0);
  float woke = smoothstep(0.0, 1.0, uPaneSky.r / mix(0.30, 1.1, uDay));
  vec3 sky = look(normalize(back + vec3(0.0, 0.15, 0.0)), 3.0) * mix(mix(0.24, 0.55, uDay), mix(0.14, 0.16, uDay), woke) + woke * mix(mix(vec3(0.007, 0.011, 0.026), vec3(0.150, 0.092, 0.046), tilt * tilt), mix(vec3(0.085, 0.165, 0.255), vec3(0.86, 0.62, 0.36), tilt * tilt), uDay);
  vec4 r = vec4(0.0);
  if (uHas > 0.5) { vec2 at = gl_FragCoord.xy / uRes; for (int i = 0; i < 3; i++) r += texture2D(uRefl, clamp(at + g * vec2(0.14, 0.34) + vec2(0.0, 0.0022 * (float(i) - 1.0)), 0.002, 0.998)); r /= 3.0; }
  f = mix(f, 1.0, 0.30);
  vec3 c = (r.rgb + sky * (1.0 - r.a)) * f;
  /* the sun, or the moon, laid out over it toward whoever looks: a road of broken light */
  { float k = p.y / max(uEyeAt.z, 0.1), mid = mix(uPaneAt.x, uEyeAt.x, k), w = 0.060 + 0.16 * k, off = (p.x - mid + g.x * 1.6) / w, road = exp(-off * off);
    float wave_ = lump(vec3(p.x * 34.0, p.y * 95.0 - uTime * 0.9, uTime * 0.8)) * 0.6 + lump(vec3(p.x * 80.0, p.y * 210.0 + uTime, uTime)) * 0.4 + 5.0 * g.y;
    float bits = smoothstep(0.80, 0.42, 1.0 - wave_ + 0.62 * (1.0 - road));
    c += uPaneSun * (road * 0.055 + 0.95 * bits * (0.25 + 0.75 * road) * exp(-abs(off) * 0.45)) * mix(0.95, 0.42, uDay); }
  vec3 s = uPaneAt - vBay; float ds = dot(s, s) + 0.3;
  c += uPaneSun / ds * pow(max(dot(reflect(-v, normalize(vec3(-g.x * 2.0, 1.0, -g.y * 2.0))), normalize(s)), 0.0), 400.0) * 3.0 * f;
  c += mix(vec3(1.0, 0.76, 0.46), vec3(1.0, 0.95, 0.88), uDay) * pow(max(dot(reflect(-v, n), normalize(uLamp - vBay)), 0.0), 700.0) * 4.0;
  /* clear at its edge, brown and dark where it is deep */
  float thick = 1.0 - exp(-deep * mix(46.0, 30.0, uDay) / nv * 0.35);
  c += mix(vec3(0.0050, 0.0060, 0.0060), vec3(0.055, 0.058, 0.040), uDay) * (1.0 - f) * thick;
  f *= smoothstep(0.0, 0.004, deep); c *= smoothstep(0.0, 0.004, deep);
  float a = 1.0 - (1.0 - thick) * (1.0 - f), seam, asleep = dozing(seam);
  c *= 1.0 - asleep; a *= 1.0 - asleep;
  gl_FragColor = uRaw > 0.5 ? vec4(c, a) : vec4(clamp(film(c / max(a, 1e-3)) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0) * a, a);
}`;

/* The birds and the painting once more, upside down. The water is seen so flat that only what is low would show in it: the picture is pressed together to K of its height, so whole birds do. */
const K = 0.3;
export function pond(stage, g, clip, few) {
  const rings = { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) },
    refl = { value: null },
    res = { value: new THREE.Vector2(1, 1) },
    has = { value: 0 },
    { shared } = stage;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      defines: {},
      uniforms: { ...shared, uMove: { value: new THREE.Matrix4() }, uRefl: refl, uRes: res, uHas: has, uRings: rings },
      vertexShader: VERT,
      fragmentShader: WATER,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  stage.group.add(m);
  const over = new THREE.Matrix4().set(1, 0, 0, 0, 0, -K, 0, POND * (1 + K), 0, 0, 1, 0, 0, 0, 0, 1),
    cam = new THREE.PerspectiveCamera(),
    inv = new THREE.Matrix4(),
    size = new THREE.Vector4(),
    was = new THREE.Color();
  cam.matrixWorldAutoUpdate = false;
  cam.layers.set(1);
  let rt = null,
    busy = false;
  m.onBeforeRender = (renderer, scene, camera) => {
    if (busy) return;
    /* the floor's own mirror goes without */
    if (stage.group.matrixWorld.determinant() < 0 || shared.uWake.value < 0.02) {
      has.value = 0;
      return;
    }
    const to = renderer.getRenderTarget();
    renderer.getCurrentViewport(size);
    const w = Math.max(8, Math.round(size.z * (few ? 0.4 : 0.6))),
      h = Math.max(8, Math.round(size.w * (few ? 0.4 : 0.6)));
    if (!rt) {
      rt = stage.keep(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
      refl.value = rt.texture;
    } else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const bay = stage.group.matrixWorld;
    cam.projectionMatrix.copy(camera.projectionMatrix);
    cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    cam.matrixWorldInverse.copy(camera.matrixWorldInverse).multiply(bay).multiply(over).multiply(inv.copy(bay).invert());
    cam.matrixWorld.copy(cam.matrixWorldInverse).invert();
    const eye = shared.uEyeAt.value,
      y = eye.y,
      raw = shared.uRaw.value,
      alpha = renderer.getClearAlpha(),
      auto = renderer.autoClear;
    renderer.getClearColor(was);
    busy = true;
    m.visible = false;
    eye.y = 2 * POND - y;
    shared.uRaw.value = 1;
    clip.value = POND + 0.001;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true;
    renderer.render(stage.group, cam);
    renderer.setRenderTarget(to);
    renderer.setClearColor(was, alpha);
    renderer.autoClear = auto;
    if (!to)
      renderer.setViewport(
        size.x / renderer.getPixelRatio(),
        size.y / renderer.getPixelRatio(),
        size.z / renderer.getPixelRatio(),
        size.w / renderer.getPixelRatio()
      );
    else renderer.state?.viewport?.(size);
    eye.y = y;
    shared.uRaw.value = raw;
    clip.value = -9;
    m.visible = true;
    busy = false;
    res.value.set(size.z, size.w);
    has.value = 1;
  };
  return rings.value;
}

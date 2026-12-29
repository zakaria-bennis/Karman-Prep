/* What the robins are covered with: every feather its own blade, thin enough at its edges for the light to come through; and the bare parts, legs, bill and eye. */
import { THREE, V } from "./kit";
import { CAST, VERT } from "./form";
import { PRE } from "./paint";
import { SHOW } from "./can-paint";
import { BONES } from "./bird-body";
import { ARM_POINTS, armFaces } from "./bird-wing";

/* What color a robin is, by the place on its body: written once for the feathers and once, the same, for what lies under them.
   The mother: a dark head, a gray brown back, an orange breast, white under the tail. The chick: brown and freckled, its breast a pale gold. */
const COAT_ = /* glsl */ `
vec3 coat(vec3 p, float young) {
  vec3 h = p - uHeadAt;
  float t = dot(p - uNeckFrom, uNeckWay) / 0.13, x = abs(p.x);
  vec3 back = mix(vec3(0.092, 0.076, 0.061), vec3(0.150, 0.105, 0.066), young), head = mix(vec3(0.012, 0.011, 0.012), vec3(0.105, 0.070, 0.042), young);
  vec3 breast = mix(vec3(0.300, 0.070, 0.017), vec3(0.560, 0.340, 0.140), young), under = mix(vec3(0.74, 0.71, 0.65), vec3(0.72, 0.62, 0.46), young);
  float front = 0.034 - p.y + 0.95 * max(0.0, p.z - 0.110) - 0.10 * x, low = smoothstep(-0.075, -0.165, p.z - 0.25 * p.y) * smoothstep(0.012, -0.012, p.y);
  vec3 c = mix(back, mix(breast, under, low), smoothstep(-0.010, 0.012, front));
  c = mix(c, head, smoothstep(0.70, 1.0, t) * (1.0 - young * 0.6 * smoothstep(0.02, -0.01, h.y)));
  float chin = smoothstep(0.022, 0.006, h.y) * smoothstep(0.035, 0.055, h.z);
  return mix(c, under * 0.9, chin * (0.12 + 0.6 * step(0.0, sin(p.x * 330.0 + 0.6))));
}`;
const ramp = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const blendTo = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function coat(p, young, NE, NB, ND) {
  const h = p.map((v, i) => v - NE[i]),
    t = p.reduce((s, v, i) => s + (v - NB[i]) * ND[i], 0) / 0.13,
    pick = (a, b) => (young ? b : a);
  const under = pick([0.74, 0.71, 0.65], [0.72, 0.62, 0.46]),
    front = 0.034 - p[1] + 0.95 * Math.max(0, p[2] - 0.11) - 0.1 * Math.abs(p[0]),
    low = ramp(p[2] - 0.25 * p[1], -0.075, -0.165) * ramp(p[1], 0.012, -0.012);
  let c = blendTo(
    pick([0.092, 0.076, 0.061], [0.15, 0.105, 0.066]),
    blendTo(pick([0.3, 0.07, 0.017], [0.56, 0.34, 0.14]), under, low),
    ramp(front, -0.01, 0.012)
  );
  c = blendTo(c, pick([0.012, 0.011, 0.012], [0.105, 0.07, 0.042]), ramp(t, 0.7, 1) * (1 - young * 0.6 * ramp(h[1], 0.02, -0.01)));
  const chin = ramp(h[1], 0.022, 0.006) * ramp(h[2], 0.035, 0.055);
  return {
    hue: blendTo(
      c,
      under.map((v) => v * 0.9),
      chin * (Math.sin(p[0] * 330 + 0.6) > 0 ? 0.72 : 0.12)
    ),
    breast: ramp(front, 0, 0.02) * (1 - low) * (1 - ramp(t, 0.9, 1.1)),
  };
}
/** The color of one feather, how pale its edge is, and its drop: dark above nought, pale below. */
function dress(f, young, bird) {
  const c = (f.r * 7.7) % 1,
    pick = (a, b) => (young ? b : a),
    tint = (hue, edge, spot = 0) => ({ hue: hue.map((v) => v * (0.86 + 0.28 * c)), edge, spot });
  switch (f.kind) {
    case "p":
    case "s":
    case "t":
      return tint(pick([0.05, 0.043, 0.037], [0.07, 0.052, 0.037]), f.kind === "t" ? 0.6 : 0.5);
    case "g":
      return tint(pick([0.062, 0.052, 0.044], [0.082, 0.058, 0.04]), 0.75);
    case "c":
      return tint(pick([0.088, 0.073, 0.058], [0.14, 0.098, 0.062]), pick(0.25, 0.45), young && c < 0.6 ? -0.75 : 0);
    case "m":
      return tint(pick([0.094, 0.077, 0.061], [0.15, 0.105, 0.066]), 0.2);
    case "u":
      return tint(pick([0.36, 0.115, 0.036], [0.6, 0.36, 0.14]), 0.1);
    case "r":
      return tint(pick([0.034, 0.031, 0.03], [0.055, 0.044, 0.035]), 0.3);
    case "v":
      return tint(pick([0.7, 0.67, 0.61], [0.68, 0.58, 0.43]), 0);
    case "b":
      return tint(pick([0.09, 0.075, 0.061], [0.14, 0.1, 0.064]), 0.25);
    default: {
      const { hue, breast } = coat(f.p, young ? 1 : 0, bird.NE, bird.NB, bird.ND),
        high = f.p[1] > 0.05 && f.p[2] < 0.1;
      return tint(hue, pick(0.08 + 0.1 * breast, 0.08), young ? (breast > 0.3 ? (c < 0.34 ? 0.85 : 0) : high && c < 0.3 ? -0.7 : 0) : 0);
    }
  }
}

/* how light falls on plumage, in the hall and in the painting alike */
const LIGHT = /* glsl */ `
uniform float uYoung;
vec3 plumed(vec3 n, vec3 v, vec3 base, vec3 thru, float r, float ao, float soft) {
  vec3 f0 = vec3(0.035), c, l = uLamp - vBay;
  float d2 = dot(l, l), shut = unshaded(vBay, n), open_ = mix(ao, 1.0, 0.25);
  l = normalize(l);
  vec3 key = mix(vec3(46.0, 34.0, 21.0), vec3(38.0, 34.0, 28.0), uDay) / d2 * mix(uKey, 1.0, uDay);
  c = lit(n, v, l, key * shut * open_, base, f0, r, soft);
  c += key * thru * shut * max(0.0, -dot(n, l)) * 0.26;
  vec3 e = vec3(-3.2, 3.4, 1.0) - vAt;
  c += lit(n, v, normalize(e), mix(vec3(5.5, 8.0, 13.0), vec3(12.0, 13.0, 14.5), uDay) / dot(e, e) * 1.25 * open_, base, f0, r, soft);
  e = vec3(3.4, 2.1, 3.2) - vAt;
  c += lit(n, v, normalize(e), mix(vec3(7.0, 4.6, 2.6), vec3(8.0, 7.2, 6.2), uDay) / dot(e, e) * 1.2 * open_, base, f0, r, soft);
  c += base * see(normalize(n + vec3(0.0, 0.25, 0.3)), 0.92) * ao * 0.95;
  float nv = max(dot(n, v), 0.0);
  c += (f0 + (1.0 - r) * 0.5 * pow(1.0 - nv, 5.0)) * see(reflect(-v, n), r) * ao * 0.6;
  c *= uDim;
  if (uPaneSky.z > 0.0) {
    c += paneOn(vBay, n, v, base, f0, r, ao);
    /* the sun, or the moon, stands behind them: it comes through the feathers, and burns along their edges */
    vec3 s = uPaneAt - vBay; float ds = 0.9 + 0.32 * dot(s, s); s = normalize(s);
    float glare = pow(max(0.0, dot(-v, s)), 6.0);
    c += thru * (uPaneSun * (0.34 * max(0.0, 0.15 - dot(n, s)) + 0.75 * glare) / ds * mix(1.9, 1.0, uDay) + uPaneSky * 0.14 * max(0.0, 0.4 - dot(n, normalize(vec3(0.0, 0.2, -1.0)) * -1.0)));
    c += base * uPaneSun * pow(1.0 - nv, 3.0) * smoothstep(-0.3, 0.6, dot(n, s)) * mix(1.6, 0.45, uDay) / ds;
  }
  return c;
}
vec3 inside(vec3 c, vec3 n, vec3 v, vec3 base, vec3 thru, float ao) {
  if (vDeep <= 0.0) return c;
  vec3 s = normalize(vec3(uPaneAt.xy - vBay.xy, -0.55)), sky = mix(vec3(0.080, 0.105, 0.165), vec3(0.72, 0.76, 0.80), uDay);
  float to_ = max(0.0, dot(n, s)), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 own = base * sky * mix(0.62, 1.0, exp(-vDeep / 9.0)) * (0.35 + 0.75 * max(0.0, n.y * 0.5 + 0.5)) * mix(0.55, 1.0, ao) * 1.15 + uPaneSun * (base * to_ * 0.34 + rim * to_ * 0.30 * (base + 0.03)) + uPaneSun * thru * max(0.0, -dot(n, s)) * 0.42;
  own = mix(mix(vec3(0.230, 0.290, 0.410), vec3(0.66, 0.76, 0.86), uDay), own, 0.30 + 0.70 * exp(-vDeep / 34.0));
  return mix(c, own, smoothstep(0.0, 1.2, vDeep));
}
void hidden() {
  if (vDeep > 0.0 && (abs(vBay.x + 0.006) > 1.035 || abs(vBay.y - 2.057) > 0.9375)) discard;
}
void done(vec3 c, vec3 n, vec3 v) {
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

/* one blade, bent and cupped */
const FEATHER_VERT = /* glsl */ `
attribute vec4 a0, a1, a2, b0, b1; /* root, length; way, half width; face, bend; spot, slot, lean, chance; big, how pale its edge, hand, camber */
attribute vec3 hue;
varying vec3 vHue;
varying vec3 vAt, vRest, vN, vWorld, vBay;
varying vec4 vTone, vF, vK, vL;
varying float vDeep;
uniform vec3 uPainter;
uniform vec4 uFit;
#ifdef HELD
uniform vec4 uBones[BONES];
#endif
void main() {
  float x = position.x, y = position.y, L = a0.w, W = a1.w, b = a2.w, big = b1.x, slot = b0.y, lean = b0.z;
  vec3 D = a1.xyz, n = a2.xyz, root = a0.xyz;
#ifdef HELD
  /* a small one of the body: it goes wherever its bone does (a2.w says which) */
  int k = int(b + 0.5) * 3; b = -0.1;
  vec4 one = uBones[k], two = uBones[k + 1], three = uBones[k + 2]; float size = length(one.xyz);
  root = vec3(dot(one, vec4(root, 1.0)), dot(two, vec4(root, 1.0)), dot(three, vec4(root, 1.0)));
  D = vec3(dot(one.xyz, D), dot(two.xyz, D), dot(three.xyz, D)) / size; n = vec3(dot(one.xyz, n), dot(two.xyz, n), dot(three.xyz, n)) / size;
  L *= size; W *= size;
#endif
  vec3 s = cross(n, D) * b1.z;
  float q = clamp((y - mix(0.70, 0.86, big)) / mix(0.30, 0.14, big), 0.0, 1.0), tip = mix(sqrt(max(0.0, 1.0 - q * q)), 1.0 - q * q, slot);
  float w = W * mix(0.35, 1.0, smoothstep(0.0, mix(0.30, 0.22, big), y)) * tip * mix(1.0, mix(1.0, 0.52, smoothstep(0.40, 0.62, y)), slot) * (x < 0.0 ? 1.0 - lean : 1.0 + lean * 0.6);
  float camber = b1.w, up_ = L * b * y * y - camber * W * x * x, back = big * 0.045 * L * y * y * slot, c = 1.0 / sqrt(1.0 + 1.4 * b * b * y * y);
  vec3 at = root + D * L * y * c + n * up_ + s * (x * w + back);
  vN = normalize(n - D * 2.0 * b * y + s * 2.0 * camber * x);
  vF = vec4(x, y, w, L); vK = b0; vL = b1; vHue = hue; vRest = vec3(x * W, y * L, b0.w * 3.0) * 1.6; vTone = vec4(1.0);
  vDeep = -at.z;
  if (at.z < 0.0) at.xy = uPainter.xy + (at.xy - uPainter.xy) * uPainter.z / (uPainter.z - at.z);
  if (at.z < 0.15) at.z = 0.03 + 0.12 / (1.0 + (0.15 - at.z) / 0.12);
  vAt = at; vBay = at * uFit.w + uFit.xyz;
  vec4 world = modelMatrix * vec4(vBay, 1.0);
  vWorld = world.xyz / world.w;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const FEATHER = /* glsl */ `${PRE}
${SHOW}
varying vec4 vF, vK, vL;
varying vec3 vHue;
${LIGHT}
void main() {
  hidden();
  float u = vF.x, y = vF.y, side = abs(u), r0 = vK.w, big = vL.x, dark_ = 1.0 - smoothstep(0.02, 0.20, max(vHue.r, vHue.g));
  /* barbs run forward from the shaft; here and there they have come apart */
  float along = y - side * mix(0.16, 0.10, big);
  if (big > 0.5) for (int i = 0; i < 3; i++) {
    float k = fract(r0 * (7.31 + float(i) * 3.7) + float(i) * 0.37), where_ = 0.35 + 0.55 * k, s_ = fract(k * 13.7) < 0.5 ? -1.0 : 1.0;
    if (u * s_ > 0.45 && abs(along - where_) < 0.0065 * smoothstep(0.45, 1.0, u * s_)) discard;
  }
  /* the small ones have no edge at all: they fray into down */
  else {
    float out_ = max(side, smoothstep(0.62, 1.02, y) * (0.55 + 0.6 * side));
    if (lump(vec3(along * vF.w * 700.0, u * 1.6, r0 * 90.0)) * 0.85 + 0.12 < smoothstep(0.60, 1.0, out_) * (vL.w < 0.025 ? 1.0 : 0.45)) discard;
  }
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  float q = along * vF.w * 900.0, fade = clamp(1.2 - fwidth(q) * 0.35, 0.0, 1.0);
  float streak = lump(vec3(along * vF.w * 260.0, u * 2.0, r0 * 40.0)), broad = lump(vec3(along * vF.w * 60.0, u * 1.3, r0 * 70.0));
  float shaft_w = mix(0.10, 0.055, big) * (1.0 - 0.75 * y), shaft = exp(-u * u / (shaft_w * shaft_w)) * mix(0.35, 1.0, big);
  vec3 base = vHue * (0.80 + 0.30 * streak + 0.16 * broad);
  /* a paler edge, as if worn; on the chick a pale drop along the middle, or a dark one at the tip */
  float rim = smoothstep(0.50, 0.95, big > 0.5 ? max(-u, smoothstep(0.90, 1.0, y) * 0.8) : max(side * 0.9, smoothstep(0.55, 1.0, y)));
  base = mix(base, mix(vHue * 2.6, vec3(0.42, 0.37, 0.30), 0.45) * (0.8 + 0.4 * streak), rim * vL.y);
  float drop_ = smoothstep(0.62, 0.40, length(vec2(u * 0.9, (y - 0.78) * 2.1)) + 0.25 * (streak - 0.5));
  base = mix(base, vK.x > 0.0 ? vec3(0.030, 0.022, 0.017) : vec3(0.52, 0.40, 0.24), drop_ * abs(vK.x));
  base = mix(base, base * mix(0.55, 1.6, dark_), shaft * 0.45);
  n = normalize(n + normalize(cross(n, v) + 1e-4) * mix(0.05, 0.08, big) * sin(q) * fade * (1.0 - shaft));
  /* it lies half under the ones before it */
  float tiny = (1.0 - big) * step(vL.w, 0.025), ao = mix(mix(mix(0.66, 0.90, tiny), 0.40, big), 1.0, smoothstep(0.02, mix(0.75, 0.55, big), y)) * mix(1.0, mix(0.90, 0.72, big), smoothstep(0.15, 1.0, u)) * mix(1.0, mix(0.86, 1.0, tiny), smoothstep(0.75, 1.0, side));
  float one = mix(0.10, 1.0, smoothstep(0.35, 0.95, y)) * mix(0.55, 1.0, big);
  vec3 thru = base * mix(vec3(0.95, 0.80, 0.62), vec3(1.5, 1.05, 0.70), dark_) * one * (1.0 - 0.55 * shaft);
  float r = mix(0.74, 0.60, big) - 0.05 * streak;
  vec3 c = plumed(n, v, base, thru, r, ao, mix(mix(0.55, 0.80, tiny), 0.18, big));
  c = inside(c, n, v, base, thru, ao);
  done(c, n, v);
}`;

/* bill, eye, legs; and the short plumage under the feathers, which is only seen between them */
const BODY = /* glsl */ `${PRE}
${SHOW}
uniform vec3 uNeckFrom, uNeckWay, uHeadAt;
uniform float uBlink;
${LIGHT}
${COAT_}
void main() {
  hidden();
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN), m = n;
  if (dot(n, v) < -0.2) n = -n;
  float ao = vTone.x, dent = vTone.y, r = 0.80, soft = 0.45;
  vec3 h = vRest - uHeadAt, base, thru = vec3(0.0);
  float strand = rough3(vRest * vec3(230.0, 230.0, 70.0));
#ifdef BARE
  if (vRest.y < -0.14) {
    /* the legs: horn brown, plated down the front, the claws darker */
    float plate = smoothstep(0.34, 0.5, abs(fract(vRest.y * 62.0 + 0.4 * sin(vRest.x * 160.0)) - 0.5));
    base = mix(vec3(0.135, 0.070, 0.036), vec3(0.260, 0.150, 0.085), uYoung) * (0.72 + 0.56 * rough3(vRest * 90.0)) * mix(1.0, 0.55, plate * smoothstep(0.030, 0.037, vRest.z));
    r = 0.46; soft = 0.0; m = bumped(n, vRest * 1.6);
  } else {
    vec3 o = vec3(abs(h.x), h.yz) - vec3(0.0590, 0.0500, 0.0490);
    if (length(o) < 0.0185) {
      /* the eye: nearly black, a brown ring only when the light is on it; the lids come from above and below */
      vec3 way_ = normalize(vec3(0.93, 0.06, 0.36)); float off_ = length(o - way_ * dot(o, way_));
      vec3 iris = vec3(0.060, 0.026, 0.012) * (0.6 + 0.8 * rough3(vec3(o.yz * 500.0, 1.0)));
      base = mix(vec3(0.0035), iris, smoothstep(0.0078, 0.0088, off_));
      r = 0.07; soft = 0.0; ao = 1.0; dent = 1.0;
      float shut = step(0.0002, uBlink) * step(1.0 - uBlink * 2.05, abs(o.y / 0.0175 - 0.1));
      if (shut > 0.5) { base = coat(vRest, uYoung) * 1.6 + 0.03; r = 0.7; soft = 0.3; }
    } else {
      /* the bill: warm yellow horn, dusky along the top and at the tip; the chick's is soft and pale at the corners */
      float len = clamp((h.z - 0.075) / 0.105, 0.0, 1.0), grain = rough3(h * vec3(300.0, 300.0, 50.0));
      base = mix(vec3(0.66, 0.335, 0.045), vec3(0.42, 0.220, 0.060), uYoung) * (0.80 + 0.35 * grain);
      base = mix(base, vec3(0.055, 0.036, 0.020), 0.85 * smoothstep(0.78, 1.0, len) + 0.30 * smoothstep(0.036, 0.048, h.y));
      base = mix(base, vec3(0.80, 0.52, 0.12), uYoung * smoothstep(0.30, 0.0, len) * smoothstep(0.004, 0.014, abs(h.x)));
      base *= mix(0.30, 1.0, smoothstep(0.1, 0.7, dent));
      m = normalize(n + 0.05 * (grain - 0.5)); r = 0.34; soft = 0.05; thru = base * 0.12;
    }
  }
#else
  base = coat(vRest, uYoung) * (0.55 + 0.35 * strand); thru = base * 0.1;
  m = normalize(n + 0.5 * (strand - 0.5));
  /* a broken pale ring round the eye */
  { vec3 o = vec3(abs(h.x), h.yz) - vec3(0.0590, 0.0500, 0.0490); float d = length(o); base = mix(base, mix(vec3(0.46, 0.44, 0.40), vec3(0.42, 0.33, 0.20), uYoung), smoothstep(0.0262, 0.0238, d) * smoothstep(0.35, 0.62, abs(o.y) / d)); base = mix(base, vec3(0.012), smoothstep(0.0196, 0.0186, d)); }
#endif
  base *= mix(0.55, 1.0, smoothstep(0.1, 0.85, dent * 0.6 + ao * 0.5));
  vec3 c = plumed(m, v, base, thru, r, ao, soft);
  c = inside(c, m, v, base, thru, ao);
  done(c, m, v);
}`;

const near = (grid) => {
  const [nx, ny] = grid,
    g = new THREE.InstancedBufferGeometry(),
    p = [],
    idx = [];
  for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) p.push((x / nx) * 2 - 1, Math.pow(y / ny, 0.85), 0);
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const a = y * (nx + 1) + x;
      idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
};

/** A robin as the hall draws it. `bird` holds the numbers (bird-body.js); young: the chick's coat. */
export function plumage(stage, bird, [body, bare], { young, painter, few }) {
  const { shared } = stage,
    own = {
      uPainter: painter,
      uYoung: { value: young ? 1 : 0 },
      uStorm: { value: 0 },
      uBlink: { value: 0 },
      uMove: { value: new THREE.Matrix4() },
      uBones: { value: bird.bones },
      uSkin: { value: null },
      uBump: { value: 0.5 },
      uGrain: { value: 120 },
      uGone: { value: 0 },
      uNeckFrom: { value: V(...bird.NB) },
      uNeckWay: { value: V(...bird.ND) },
      uHeadAt: { value: V(...bird.NE) },
    };
  const uniforms = { ...shared, ...own },
    all = [];
  const add = (geometry, vertexShader, fragmentShader, defines) => {
    const make = (f) => {
      const m = new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({ defines: { THROUGH: "", ...defines }, uniforms, vertexShader, fragmentShader: f, side: THREE.DoubleSide })
      );
      m.frustumCulled = false;
      return m;
    };
    const m = make(fragmentShader),
      c = make(CAST);
    m.layers.enable(1);
    stage.group.add(m);
    stage.casters.add(c);
    all.push(m);
    return m;
  };
  add(body, VERT, BODY, { SKIN: "", BONES: BONES * 3 });
  add(bare, VERT, BODY, { SKIN: "", BONES: BONES * 3, BARE: "" });
  /* the flesh of the wings */
  const arm = new THREE.BufferGeometry(),
    n = ARM_POINTS,
    idx = armFaces();
  arm.setAttribute("position", new THREE.BufferAttribute(bird.arms, 3));
  arm.attributes.position.usage = THREE.DynamicDrawUsage;
  arm.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  arm.setAttribute(
    "carry",
    new THREE.BufferAttribute(
      Float32Array.from({ length: n * 6 }, (_, i) =>
        i % 3 === 0 ? 0.12 * Math.sin(i) : i % 3 === 1 ? 0.02 * Math.cos(i * 1.7) : -0.1 + 0.05 * Math.sin(i * 2.3)
      ),
      3
    )
  );
  arm.setAttribute("tone", new THREE.BufferAttribute(new Uint8Array(n * 8).fill(205), 4));
  arm.setIndex([...idx, ...idx.map((i) => i + n)]);
  add(arm, VERT, BODY, { CARRIES: "" });
  /* the feathers: large ones, small ones, and the smallest, which stand still on the body */
  const moving = bird.feathers.length / 12;
  const sets = ["big", "small", "held"].map((which) => {
    const big = which === "big",
      held = which === "held",
      who = bird.info.map((f, i) => [f, i]).filter(([f, i]) => (held ? i >= moving : i < moving && !!f.big === big)),
      g = near(big ? (few ? [2, 7] : [4, 11]) : few ? [2, 3] : [2, 4]),
      buf = new THREE.InstancedInterleavedBuffer(new Float32Array(who.length * 12), 12, 1);
    if (held) bird.down.forEach((d, j) => buf.array.set([...d.p, d.L, ...d.d, d.W, ...d.n, d.bone], j * 12));
    else buf.setUsage(THREE.DynamicDrawUsage);
    ["a0", "a1", "a2"].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    const b0 = new Float32Array(who.length * 4),
      b1 = b0.slice(),
      tints = new Float32Array(who.length * 3);
    who.forEach(([f], j) => {
      const { hue, edge, spot } = dress(f, young, bird);
      tints.set(hue, j * 3);
      b0.set([spot, f.slot, f.lean, f.r], j * 4);
      b1.set([f.big ? 1 : 0, edge, f.hand, f.big ? 0.16 : f.kind === "d" ? 0.02 : f.kind === "m" ? 0.03 : 0.06], j * 4);
    });
    g.setAttribute("b0", new THREE.InstancedBufferAttribute(b0, 4));
    g.setAttribute("b1", new THREE.InstancedBufferAttribute(b1, 4));
    g.setAttribute("hue", new THREE.InstancedBufferAttribute(tints, 3));
    g.instanceCount = who.length;
    add(g, FEATHER_VERT, FEATHER, held ? { HELD: "", BONES: BONES * 3 } : {});
    return { buf, at: held ? [] : who.map(([, i]) => i * 12) };
  });
  return {
    own,
    all,
    show() {
      const o = bird.feathers;
      for (const { buf, at } of sets) {
        if (!at.length) continue;
        const a = buf.array;
        for (let j = 0; j < at.length; j++) {
          const k = at[j];
          for (let i = 0; i < 12; i++) a[j * 12 + i] = o[k + i];
        }
        buf.needsUpdate = true;
      }
      arm.attributes.position.needsUpdate = true;
      arm.computeVertexNormals();
    },
  };
}

/* What the cranes are covered with: every feather its own blade, thin enough at its edges for the light to come through; and the bare parts, legs, bill, crown and eye. */
import { THREE, V, smooth } from "./kit";
import { CAST, VERT } from "./form";
import { PRE } from "./paint";
import { DOZE } from "./can-paint";
import { BONES } from "./crane-bird";
import { ARM_POINTS, armFaces } from "./crane-wing";

/* how light falls on plumage, in the hall and in the painting alike */
const LIGHT = /* glsl */ `
uniform float uClip, uYoung;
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
  vec3 s = normalize(vec3(uPaneAt.xy - vBay.xy, -0.55)), sky = mix(vec3(0.075, 0.082, 0.112), vec3(0.72, 0.66, 0.60), uDay);
  float to_ = max(0.0, dot(n, s)), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 own = base * sky * mix(0.62, 1.0, exp(-vDeep / 9.0)) * (0.35 + 0.75 * max(0.0, n.y * 0.5 + 0.5)) * mix(0.55, 1.0, ao) * 1.15 + uPaneSun * (base * to_ * 0.34 + rim * to_ * 0.30 * (base + 0.03)) + uPaneSun * thru * max(0.0, -dot(n, s)) * 0.42;
  own = mix(mix(vec3(0.055, 0.070, 0.105), vec3(0.95, 0.80, 0.60), uDay), own, 0.35 + 0.65 * exp(-vDeep / 40.0));
  return mix(c, own, smoothstep(0.0, 1.2, vDeep));
}
void hidden() {
  if (vBay.y < uClip) discard;
  if (vDeep > 0.0 && (abs(vBay.x + 0.006) > 1.035 || abs(vBay.y - 2.057) > 0.9375 || vBay.y > mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake))) discard;
}
void done(vec3 c, vec3 n, vec3 v) {
  float seam; float asleep = dozing(seam);
  if (asleep > 0.0) c = mix(c, stone_(n, v), asleep);
  c += seam * vec3(1.0, 0.55, 0.16) * mix(1.7, 1.25, uDay);
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
const vec3 WHITE_ = vec3(0.82, 0.805, 0.775), RUST = vec3(0.150, 0.058, 0.017);
`;

/* the same blade as in wing.js */
const FEATHER_VERT = /* glsl */ `
attribute vec4 a0, a1, a2, b0, b1; /* root, length; way, half width; face, bend; black, slot, lean, chance; big, rust, hand, camber */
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
  vF = vec4(x, y, w, L); vK = b0; vL = b1; vRest = vec3(x * W, y * L, b0.w * 3.0) * 1.6; vTone = vec4(1.0);
  vDeep = -at.z;
  if (at.z < 0.0) at.xy = uPainter.xy + (at.xy - uPainter.xy) * uPainter.z / (uPainter.z - at.z);
  if (at.z < 0.15) at.z = 0.03 + 0.12 / (1.0 + (0.15 - at.z) / 0.12);
  vAt = at; vBay = at * uFit.w + uFit.xyz;
  vec4 world = modelMatrix * vec4(vBay, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const FEATHER = /* glsl */ `${PRE}
${DOZE}
varying vec4 vF, vK, vL;
${LIGHT}
void main() {
  hidden();
  float u = vF.x, y = vF.y, side = abs(u), black = vK.x, r0 = vK.w, big = vL.x;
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
  vec3 white = WHITE_ * (0.90 + 0.10 * streak + 0.06 * broad), dark = vec3(0.0125, 0.0125, 0.0140) * (0.65 + 0.8 * streak);
  vec3 base = mix(white, dark, black);
  float rust = vL.y * smoothstep(0.05, 0.60, y + 0.5 * (broad - 0.5)) * (0.72 + 0.4 * streak);
  base = mix(base, RUST * (0.75 + 0.5 * streak), rust);
  base = mix(base, mix(vec3(0.66, 0.60, 0.50), vec3(0.060, 0.050, 0.042), black), shaft * 0.55);
  n = normalize(n + normalize(cross(n, v) + 1e-4) * mix(0.05, 0.08, big) * sin(q) * fade * (1.0 - shaft));
  /* it lies half under the ones before it */
  float tiny = (1.0 - big) * step(vL.w, 0.025), ao = mix(mix(mix(0.66, 0.90, tiny), 0.40, big), 1.0, smoothstep(0.02, mix(0.75, 0.55, big), y)) * mix(1.0, mix(0.90, 0.72, big), smoothstep(0.15, 1.0, u)) * mix(1.0, mix(0.86, 1.0, tiny), smoothstep(0.75, 1.0, side));
  float one = mix(0.10, 1.0, smoothstep(0.35, 0.95, y)) * mix(0.55, 1.0, big);
  vec3 thru = mix(vec3(0.80, 0.70, 0.54), vec3(0.010, 0.0065, 0.005), max(black, 0.0)) * one * (1.0 - 0.55 * shaft) * (0.80 + 0.35 * streak);
  thru = mix(thru, vec3(0.42, 0.17, 0.05) * one, rust);
  float r = mix(0.72, 0.46, black) - 0.05 * streak;
  vec3 c = plumed(n, v, base, thru, r, ao, mix(mix(mix(0.45, 0.85, tiny), 0.30, big), 0.05, black));
  c = inside(c, n, v, base, thru, ao);
  done(c, n, v);
}`;

/* skin, legs, bill, eye; and the short plumage that lies too close to be feathers one by one */
const BODY = /* glsl */ `${PRE}
${DOZE}
uniform vec3 uNeckFrom, uNeckWay, uHeadAt;
uniform float uBlink;
${LIGHT}
void main() {
  hidden();
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN), m = n;
  if (dot(n, v) < -0.2) n = -n;
  float ao = vTone.x, dent = vTone.y, r = 0.74, soft = 0.30;
  vec3 base = WHITE_, thru = vec3(0.10, 0.08, 0.06), h = vRest - uHeadAt;
  float up_ = dot(vRest - uNeckFrom, uNeckWay) / 0.56;
  /* small feathers, too small to tell apart: soft strokes that lie along the body */
  vec3 q = up_ > 0.0 ? vec3(vRest.x * 240.0, dot(vRest, vec3(0.0, uNeckWay.z, -uNeckWay.y)) * 240.0, up_ * 42.0) : vec3(vRest.x * 170.0, vRest.y * 170.0, vRest.z * 34.0);
  float strand = rough3(q), patch_ = rough3(vRest * vec3(17.0, 17.0, 11.0) + 3.0);
  base *= 0.80 + 0.26 * strand;
  float rust = uYoung * clamp(smoothstep(0.42, 0.80, patch_ * 0.55 + 0.45 * rough3(vRest * vec3(60.0, 60.0, 40.0)) + 0.34 * smoothstep(0.15, 0.95, up_) + 0.16 * smoothstep(0.0, 0.06, vRest.y) * step(up_, 0.2)) + 0.5 * smoothstep(0.75, 1.0, up_), 0.0, 1.0);
  base = mix(base, RUST * (0.55 + 0.8 * strand), rust * 0.90);
  m = normalize(n + 0.30 * (vec3(rough3(q + 0.7), rough3(q + 3.7), rough3(q + 9.1)) - strand) * 2.0);
#ifdef BARE
  if (vRest.y < -0.175) {
    /* the legs: dark, plated down the front */
    float plate = smoothstep(0.35, 0.5, abs(fract(vRest.y * 165.0 + 0.3 * sin(vRest.x * 300.0)) - 0.5));
    base = mix(vec3(0.030, 0.030, 0.033), vec3(0.115, 0.098, 0.082), uYoung) * (0.7 + 0.6 * rough3(vRest * 130.0)) * mix(1.0, 0.45, plate * smoothstep(0.042, 0.050, vRest.z));
    r = 0.42; soft = 0.0; thru = vec3(0.0); m = bumped(n, vRest * 2.0);
  } else if (length(h) < 0.30 && h.z > -0.030 && h.y > -0.050) {
    float rag = (rough3(h * 190.0) - 0.5) * 0.010, x_ = abs(h.x);
    float bill = smoothstep(0.0650, 0.0685, h.z + 0.25 * (h.y - 0.004) * step(0.0, h.y - 0.004) + rag * 0.4);
    /* red above, bare and warty; black from the bill back under the eye */
    float crown = smoothstep(0.0195, 0.0225, h.y + rag * 0.55 + 0.10 * (h.z - 0.03)) * smoothstep(-0.006, 0.004, h.z + rag);
    float face = smoothstep(0.034, 0.044, h.z + rag) * (1.0 - crown), beard = smoothstep(0.0035, -0.0015, h.y + rag * 0.5 - 0.10 * (h.z - 0.03)) * smoothstep(-0.016, -0.009, h.y + rag * 0.4) * smoothstep(0.012, 0.030, h.z + rag);
    float dark_ = max(face, beard) * smoothstep(-0.024, -0.017, h.y);
    vec3 red = mix(vec3(0.33, 0.020, 0.018), vec3(0.58, 0.060, 0.042), rough3(h * 420.0)), old = mix(mix(base, vec3(0.018, 0.016, 0.017) * (0.6 + 0.9 * strand), dark_), red, crown);
    old = mix(old, vec3(0.10, 0.10, 0.11), smoothstep(0.004, -0.012, h.z + rag) * smoothstep(0.004, 0.016, h.y) * 0.75);
    vec3 young_ = mix(WHITE_ * 0.92, RUST * 0.95, smoothstep(0.30, 0.60, rough3(h * 60.0) + 0.35 * smoothstep(0.045, 0.0, h.z))) * (0.72 + 0.45 * strand);
    base = mix(old, young_, uYoung);
    m = normalize(mix(m, bumped(n, h * 3.0), crown * (1.0 - uYoung)));
    r = mix(r, 0.50, crown * (1.0 - uYoung));
    /* the bill: horn, darker to its tip */
    float len = clamp((h.z - 0.066) / 0.135, 0.0, 1.0), grain = rough3(h * vec3(500.0, 500.0, 60.0));
    vec3 horn = mix(mix(vec3(0.40, 0.235, 0.150), vec3(0.30, 0.255, 0.140), smoothstep(0.0, 0.35, len)), vec3(0.105, 0.085, 0.055), smoothstep(0.55, 1.0, len)) * (0.75 + 0.45 * grain) * mix(0.45, 1.0, dent);
    base = mix(base, horn, bill); m = normalize(mix(m, n, bill)); r = mix(r, 0.36, bill); soft *= 1.0 - bill;
    thru *= 1.0 - max(bill, 1.0 - uYoung);
    /* the eye */
    vec3 o = vec3(x_, h.yz) - vec3(0.0225, 0.0160, 0.0410);
    float d = length(o), rad = length(o.yz), eye = smoothstep(0.0080, 0.0074, d) * step(0.0, o.x + 0.001);
    if (eye > 0.0) {
      vec3 iris = mix(vec3(0.80, 0.52, 0.075), vec3(0.25, 0.20, 0.13), uYoung) * (0.65 + 0.6 * rough3(vec3(atan(o.y, o.z) * 6.0, rad * 200.0, 1.0)));
      vec3 e_ = mix(vec3(0.004), iris, smoothstep(0.0029, 0.0033, rad)) * smoothstep(0.0068, 0.0058, rad);
      float lid = smoothstep(uBlink - 0.06, uBlink, (0.0068 - o.y) / 0.0136 * -1.0 + 1.0);
      base = mix(base, mix(e_, base * 0.8, uBlink > 0.02 ? 1.0 - lid : 0.0), eye); r = mix(r, 0.09, eye); m = normalize(mix(m, n, eye)); ao = mix(ao, 1.0, eye); dent = mix(dent, 1.0, eye); soft *= 1.0 - eye;
    }
  }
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

const cloud = (p) => Math.max(0, Math.sin(p[0] * 31 + 1.3) * Math.sin(p[1] * 27 + 0.6) + 0.8 * Math.sin(p[2] * 23 + 2.0) * Math.cos(p[1] * 19) - 0.15);

/** A crane as the hall draws it. `bird` holds the numbers (bird.js); young: rust in its plumage, no red crown. */
export function plumage(stage, bird, [body, bare], { young, painter, clip, few }) {
  const { shared } = stage,
    own = {
      uPainter: painter,
      uClip: clip,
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
      b1 = b0.slice();
    who.forEach(([f, i], j) => {
      let rust = 0;
      if (young) {
        const x = Math.sin(i * 57.3 + 1.3) * 43758.5453,
          c = x - Math.floor(x);
        rust =
          f.kind === "n"
            ? Math.min(0.95, 0.1 * c + smooth(f.neck, 0.15, 0.95) * 0.75 + 0.45 * cloud(f.p))
            : f.kind === "b"
              ? f.p
                ? Math.min(0.95, (0.6 + 0.35 * smooth(f.p[1], 0, 0.05)) * cloud(f.p) + 0.1 + (0.16 + 0.5 * smooth(f.p[1], 0.0, 0.05)) * c)
                : 0.15 + 0.45 * c
              : f.big
                ? f.kind === "t"
                  ? 0.3 + 0.6 * c
                  : f.kind === "s"
                    ? 0.22 * c
                    : 0
                : f.black < 0.5 && f.kind !== "u" && f.kind !== "m"
                  ? c < 0.48
                    ? 1
                    : c < 0.76
                      ? 0.6
                      : 0.12
                  : f.kind === "m"
                    ? c < 0.3
                      ? 0.7
                      : 0.1
                    : 0;
      }
      b0.set([f.black, f.slot, f.lean, f.r], j * 4);
      b1.set([f.big ? 1 : 0, rust, f.hand, f.big ? 0.16 : f.kind === "n" || f.kind === "b" ? 0.02 : f.kind === "m" ? 0.03 : 0.06], j * 4);
    });
    g.setAttribute("b0", new THREE.InstancedBufferAttribute(b0, 4));
    g.setAttribute("b1", new THREE.InstancedBufferAttribute(b1, 4));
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

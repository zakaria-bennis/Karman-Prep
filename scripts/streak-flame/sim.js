/* global window, navigator, GPUTextureUsage, GPUBufferUsage, GPUBuffer, GPUMapMode */
// A small flame as burning gas in 3D, on the graphics chip: fuel leaves a coal, mixes with air, burns where the mix is right, heats up, rises
// and pulls more air in. Light comes only from the burning sheet, added up along the line of sight, so it folds and thins as a real flame does.
const N = [112, 208, 112],
  WG = `@compute @workgroup_size(8, 8, 4)`;
const COMMON = `
struct U { dt: f32, t: f32, r: f32, decay: f32, buoy: f32, vort: f32, stir: f32, push: f32, seed: f32, y0: f32, wide: f32, st: f32, coal: f32, turn: f32, glow: f32, gas: f32, fuel: f32, breath: f32, p1: f32, p2: f32 };
@group(0) @binding(0) var<uniform> u: U; @group(0) @binding(1) var lin: sampler;
const N = vec3f(${N.join(".0,")}.0); const NI = vec3i(${N.join(",")});
fn h3(p: vec3f) -> vec3f { var q = fract(p * vec3f(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx) * 2.0 - 1.0; }
fn n3(p: vec3f) -> vec3f { let i = floor(p); let f = p - i; let w = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3f(1,0,0)), w.x), mix(h3(i + vec3f(0,1,0)), h3(i + vec3f(1,1,0)), w.x), w.y), mix(mix(h3(i + vec3f(0,0,1)), h3(i + vec3f(1,0,1)), w.x), mix(h3(i + vec3f(0,1,1)), h3(i + vec3f(1,1,1)), w.x), w.y), w.z); }
fn curlNoise(p: vec3f) -> vec3f { let e = 0.35; let dx = n3(p + vec3f(e,0,0)) - n3(p - vec3f(e,0,0)); let dy = n3(p + vec3f(0,e,0)) - n3(p - vec3f(0,e,0)); let dz = n3(p + vec3f(0,0,e)) - n3(p - vec3f(0,0,e)); return vec3f(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x) / (2.0 * e); }
/** Fuel: a lumpy shell round the coal, breathing unevenly; thinner while the coal is only catching (u.fuel under 1). */
fn feed(p: vec3f) -> f32 { let c = vec3f(N.x * 0.5, u.y0, N.z * 0.5); let q = (p - c) * vec3f(1.0 / u.wide, 1.35, 1.0 / u.wide); let lump = n3(vec3f(p.xz * 0.11, u.t * 2.1 + u.seed)).x * 0.20 + n3(vec3f(p.xz * 0.23 + 9.0, u.t * 4.3 + u.seed)).y * 0.10; return smoothstep(1.0, 0.72, length(q) / (u.r * (0.45 + 0.55 * u.fuel) * (1.0 + lump))) * smoothstep(0.0, 0.25, u.fuel); }
`;
const tex = (b, n) => `@group(0) @binding(${b}) var ${n}: texture_3d<f32>;`,
  out = (b, n, f) => `@group(0) @binding(${b}) var ${n}: texture_storage_3d<${f}, write>;`;
const PASS = {
  velocity: `${COMMON}${tex(2, "V")}${tex(3, "C")}${out(4, "O", "rgba16float")}
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } let p = vec3f(g) + 0.5;
  let v0 = textureLoad(V, i, 0).xyz; let mid = textureSampleLevel(V, lin, (p - v0 * u.dt * 0.5) / N, 0.0).xyz; var v = textureSampleLevel(V, lin, (p - mid * u.dt) / N, 0.0).xyz;
  let c = textureLoad(C, i, 0); v.y += u.buoy * c.y * u.dt; v += curlNoise(vec3f(p * 0.055 - vec3f(0.0, u.t * 5.0, u.seed * 3.0))) * u.stir * (0.25 + c.y) * u.dt; v += curlNoise(vec3f(p * 0.13 - vec3f(0.0, u.t * 9.0, u.seed * 5.0))) * u.stir * 0.5 * c.y * u.dt;
  let f = feed(p); v = mix(v, vec3f(n3(vec3f(p.xz * 0.12, u.t * 3.0 + u.seed)).xz * u.push * 0.35, u.push).xzy, f * 0.5).xyz;
  // a breath (u.breath): a narrow stream from above and behind, down on the coal and toward us
  let ax = p - vec3f(N.x * 0.5 + 2.0 * sin(u.t * 17.0), u.y0, N.z * 0.5 - 6.0); let way = normalize(vec3f(0.0, 0.92, -0.40)); let along = dot(ax, way); let off = length(ax - way * along); let wide = 7.0 + max(along, 0.0) * 0.10; let jet = smoothstep(wide, wide * 0.35, off) * smoothstep(-6.0, 6.0, along) * smoothstep(95.0, 70.0, along) * u.breath; v = mix(v, -way * 260.0, jet * 0.55);
  // the air at the edge of the box is still
  let e = min(min(p.x, N.x - p.x), min(p.z, N.z - p.z)); v *= mix(0.90, 1.0, smoothstep(0.0, 9.0, e)); textureStore(O, i, vec4f(v, 0.0)); }`,
  curl: `${COMMON}${tex(2, "V")}${out(4, "O", "rgba16float")}
fn v(i: vec3i) -> vec3f { return textureLoad(V, clamp(i, vec3i(0), NI - 1), 0).xyz; }
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } let x = v(i + vec3i(1,0,0)) - v(i - vec3i(1,0,0)); let y = v(i + vec3i(0,1,0)) - v(i - vec3i(0,1,0)); let z = v(i + vec3i(0,0,1)) - v(i - vec3i(0,0,1)); let w = 0.5 * vec3f(y.z - z.y, z.x - x.z, x.y - y.x); textureStore(O, i, vec4f(w, length(w))); }`,
  swirl: `${COMMON}${tex(2, "V")}${tex(3, "W")}${out(4, "O", "rgba16float")}
fn m(i: vec3i) -> f32 { return textureLoad(W, clamp(i, vec3i(0), NI - 1), 0).w; }
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } let d = vec3f(m(i + vec3i(1,0,0)) - m(i - vec3i(1,0,0)), m(i + vec3i(0,1,0)) - m(i - vec3i(0,1,0)), m(i + vec3i(0,0,1)) - m(i - vec3i(0,0,1))); let n = d / (length(d) + 1e-3); textureStore(O, i, vec4f(textureLoad(V, i, 0).xyz + cross(n, textureLoad(W, i, 0).xyz) * u.vort * u.dt, 0.0)); }`,
  spread: `${COMMON}${tex(2, "V")}${tex(3, "C")}${out(4, "O", "r32float")}
fn v(i: vec3i) -> vec3f { return textureLoad(V, clamp(i, vec3i(0), NI - 1), 0).xyz; }
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } let d = 0.5 * (v(i + vec3i(1,0,0)).x - v(i - vec3i(1,0,0)).x + v(i + vec3i(0,1,0)).y - v(i - vec3i(0,1,0)).y + v(i + vec3i(0,0,1)).z - v(i - vec3i(0,0,1)).z);
  // burning gas swells
  let c = textureLoad(C, i, 0); let burn = smoothstep(0.0, u.st, c.x) * smoothstep(1.0, u.st * 1.5, c.x); textureStore(O, i, vec4f(d - burn * 5.0, 0.0, 0.0, 0.0)); }`,
  press: `${COMMON}@group(0) @binding(2) var P: texture_3d<f32>;@group(0) @binding(3) var D: texture_3d<f32>;${out(4, "O", "r32float")}
fn p(i: vec3i) -> f32 { if (any(i < vec3i(0)) || any(i >= NI)) { return 0.0; } return textureLoad(P, i, 0).x; }
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } textureStore(O, i, vec4f((p(i + vec3i(1,0,0)) + p(i - vec3i(1,0,0)) + p(i + vec3i(0,1,0)) + p(i - vec3i(0,1,0)) + p(i + vec3i(0,0,1)) + p(i - vec3i(0,0,1)) - textureLoad(D, i, 0).x) / 6.0, 0.0, 0.0, 0.0)); }`,
  settle: `${COMMON}${tex(2, "V")}@group(0) @binding(3) var P: texture_3d<f32>;${out(4, "O", "rgba16float")}
fn p(i: vec3i) -> f32 { if (any(i < vec3i(0)) || any(i >= NI)) { return 0.0; } return textureLoad(P, i, 0).x; }
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } textureStore(O, i, vec4f(textureLoad(V, i, 0).xyz - 0.5 * vec3f(p(i + vec3i(1,0,0)) - p(i - vec3i(1,0,0)), p(i + vec3i(0,1,0)) - p(i - vec3i(0,1,0)), p(i + vec3i(0,0,1)) - p(i - vec3i(0,0,1))), 0.0)); }`,
  carry: `${COMMON}${tex(2, "V")}${tex(3, "C")}${out(4, "O", "rgba16float")}
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } let p = vec3f(g) + 0.5; let m = textureSampleLevel(V, lin, (p - textureLoad(V, i, 0).xyz * u.dt * 0.5) / N, 0.0).xyz; textureStore(O, i, textureSampleLevel(C, lin, (p - m * u.dt) / N, 0.0)); }`,
  // the second look back keeps the sheets thin instead of letting them blur
  burn: `${COMMON}${tex(2, "V")}${tex(3, "C")}${out(4, "O", "rgba16float")}${tex(5, "F")}
${WG} fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec3i(g); if (any(i >= NI)) { return; } let p = vec3f(g) + 0.5; let v0 = textureLoad(V, i, 0).xyz; let ahead = textureSampleLevel(V, lin, (p + v0 * u.dt * 0.5) / N, 0.0).xyz; let back = textureSampleLevel(F, lin, (p + ahead * u.dt) / N, 0.0); var c = textureLoad(F, i, 0) + 0.5 * (textureLoad(C, i, 0) - back);
  let behind = textureSampleLevel(V, lin, (p - v0 * u.dt * 0.5) / N, 0.0).xyz; let b = vec3i(floor(p - behind * u.dt - 0.5)); var lo = vec4f(9.0); var hi = vec4f(-9.0); for (var k = 0; k < 8; k++) { let s = textureLoad(C, clamp(b + vec3i(k & 1, (k >> 1) & 1, k >> 2), vec3i(0), NI - 1), 0); lo = min(lo, s); hi = max(hi, s); } c = clamp(c, lo, hi);
  let f = feed(p); let z = max(max(c.x - u.decay * u.dt * (0.8 + 0.4 * n3(p * 0.06).y), 0.0), f); let hot = smoothstep(0.0, u.st, z); let T = max(c.y * exp(-2.6 * u.dt), hot); textureStore(O, i, vec4f(z, T, mix(c.z + u.dt, 0.0, f), 1.0)); }`,
};
/** The picture is taken S dots to a step of the box: 2 for the small flame, 4 for the large one on Progress. */
const LOOK = (
  S
) => `${COMMON}${tex(2, "C")}@group(0) @binding(4) var<storage, read_write> o: array<vec4f>;@group(0) @binding(5) var<storage, read_write> o2: array<vec4f>;
fn h1(p: vec3f) -> f32 { return h3(p).x * 0.5 + 0.5; }
fn fbm(p: vec3f) -> f32 { return n3(p).x * 0.5 + n3(p * 2.1 + 5.0).y * 0.27 + n3(p * 4.3 + 9.0).z * 0.15 + n3(p * 8.9 + 2.0).x * 0.08; }
/** Cells in space: how near the crack between two of them, and which cell. */
fn cracks(p: vec3f) -> vec2f { let i = floor(p); let f = p - i; var a = 9.0; var b = 9.0; var id = 0.0; for (var k = 0; k < 27; k++) { let g = vec3f(f32(k % 3), f32((k / 3) % 3), f32(k / 9)) - 1.0; let c = g + 0.5 + 0.42 * h3(i + g) - f; let d = dot(c, c); if (d < a) { b = a; a = d; id = h1(i + g + 7.0); } else if (d < b) { b = d; } } return vec2f(sqrt(b) - sqrt(a), id); }
/** A lump of charcoal, one unit across the middle: broken flat on some sides, rough all over, split by cracks. */
fn lump(q: vec3f) -> f32 { var d = (length(q * vec3f(0.90, 1.12, 1.0)) - 1.0) * 0.8; let cuts = array<vec4f, 9>(vec4f(0.62, 0.70, 0.35, 0.66), vec4f(-0.75, 0.42, 0.50, 0.70), vec4f(0.20, -0.95, 0.22, 0.62), vec4f(0.88, -0.28, 0.38, 0.76), vec4f(-0.62, -0.62, 0.46, 0.72), vec4f(-0.16, 0.93, 0.30, 0.60), vec4f(0.18, 0.10, 0.98, 0.72), vec4f(-0.46, 0.12, 0.88, 0.78), vec4f(0.55, -0.40, 0.73, 0.80));
  for (var k = 0; k < 9; k++) { let n = normalize(cuts[k].xyz); let h = dot(q, n) - cuts[k].w - 0.05 * n3(q * 1.6 + f32(k)).x; let w = max(0.12 - abs(d - h), 0.0) / 0.12; d = max(d, h) + w * w * 0.12 * 0.25; }
  let r = split(q); return d + 0.075 * fbm(q * 2.6) + 0.035 * fbm(q * 9.0) + 0.05 * r.x + 0.02 * r.y; }
/** Splits in the crust: long wandering ones along the grain, and short fine ones across them, neither everywhere. */
fn split(q: vec3f) -> vec2f { let w = q + 0.34 * n3(q * 1.3 + 4.0) + 0.10 * n3(q * 4.0); let long_ = cracks(w * vec3f(1.15, 2.5, 1.5) + 3.1).x; let short_ = cracks((q + 0.2 * n3(q * 2.7)) * vec3f(4.6, 3.4, 4.2)).x; let here = smoothstep(-0.25, 0.35, n3(q * 1.7 + 11.0).x); return vec2f(smoothstep(0.12, 0.0, long_) * (0.35 + 0.65 * here), smoothstep(0.09, 0.0, short_) * here); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let W = ${N[0] * S}u; let H = ${N[1] * S}u; if (g.x >= W || g.y >= H) { return; } var sum = 0.0; var heat = 0.0; var blue = 0.0; let xy = (vec2f(g.xy) + 0.5) / ${S}.0; let at = (H - 1u - g.y) * W + g.x;
  // the coal, from in front
  let mid = vec3f(N.x * 0.5, u.y0 - u.coal * 0.12, N.z * 0.5); var front = -1.0; var ember = vec4f(0.0);
  for (var a = 0; a < 9; a++) { let q0 = vec3f((xy + (vec2f(f32(a % 3), f32(a / 3)) - 1.0) / ${S * 3}.0 - mid.xy) / u.coal, 1.7); if (length(q0.xy) > 1.4) { continue; } var near = -1.0; var s = 0.0; for (var k = 0; k < 90; k++) { let d = lump(q0 - vec3f(0.0, 0.0, s)); if (d < 0.003) { near = 1.7 - s; break; } s += d * 0.75; if (s > 3.4) { break; } }
    if (near > -1.0) { front = max(front, near); let q = vec3f(q0.xy, near); let e = vec2f(0.012, -0.012); let n = normalize(e.xyy * lump(q + e.xyy) + e.yyx * lump(q + e.yyx) + e.yxy * lump(q + e.yxy) + e.xxx * lump(q + e.xxx));
      let ring = 0.55 * vec3f(cos(u.turn * 6.2832), sin(u.turn * 6.2832), 0.0); let r = split(q); let breathe = 0.5 + 0.5 * n3(q * 1.25 + ring.xzy * 0.9 + 3.0).x; let fine = 0.5 + 0.62 * fbm(q * 6.0); let grit = 0.5 + 0.5 * n3(q * 26.0).x;
      // it glows from inside: brightest low down and where the crust is thin, darker where it has cooled, and hottest down in the splits
      let deep = 0.5 - 0.42 * q.y + 0.10 * q.x; let crust = smoothstep(0.50, 0.74, fine * 0.62 + 0.40 * (1.0 - breathe) + 0.20 * q.y); var T = mix(0.50 + 0.36 * breathe + 0.22 * deep, 0.20 + 0.08 * breathe, crust) * (0.86 + 0.22 * grit); T = max(T, r.x * (0.86 + 0.34 * breathe)); T = max(T, r.y * (0.66 + 0.30 * breathe)); T = clamp(T * smoothstep(-0.1, 0.55, n.z + 0.25), 0.12, 1.25) * u.glow;
      let ash = smoothstep(0.50, 0.80, fine * 0.52 + n.y * 0.26 + 0.18 * grit + 0.10) * (1.0 - r.x) * (1.0 - 0.6 * r.y) * 0.85; let light = max(dot(n, normalize(vec3f(-0.4, 0.8, 0.5))), 0.0) * 0.6 + 0.12; ember += vec4f(T, ash, light, 1.0) / 9.0; } }
  let zc = select(-1.0, mid.z + front * u.coal, front > -1.0);
  if (u.gas > 0.0) { for (var k = 0; k < ${N[2] * 2}; k++) { let p = vec3f(xy, (f32(k) + 0.5) * 0.5); if (p.z < zc) { continue; } let c = textureSampleLevel(C, lin, p / N, 0.0); let z = c.x;
    // soot glows on the rich side of the sheet, and burns away at its outer edge; it takes a moment to form, so the flame's foot is clear and a little blue
    let e = smoothstep(u.st * 0.18, u.st * 0.95, z) * (1.0 - 0.80 * smoothstep(u.st * 1.25, u.st * 3.4, z)); let born = smoothstep(0.004, 0.05, c.z) * smoothstep(-0.55, 0.65, (p.y - u.y0) / u.r); sum += e * born; heat += e * born * exp(-c.z * u.st * 14.0) * smoothstep(u.st * 0.5, u.st * 1.6, z); blue += smoothstep(u.st * 0.1, u.st * 0.4, z) * (1.0 - smoothstep(u.st * 0.4, u.st * 1.1, z)) * smoothstep(0.035, 0.0, c.z); } }
  o[at] = vec4f(sum, heat, blue, 0.0) * 0.5; o2[at] = ember; }`;

window.flame = async (o) => {
  const S = o.sharp ?? 2;
  const dev =
    window.dev ??
    (window.dev = await (
      await navigator.gpu.requestAdapter({ powerPreference: "high-performance" })
    ).requestDevice({ requiredFeatures: ["float32-filterable"] }));
  dev.onuncapturederror = (e) => console.log("gpu", e.error.message.slice(0, 500));
  const T = GPUTextureUsage,
    make = (format) =>
      dev.createTexture({
        size: N,
        dimension: "3d",
        format,
        usage: T.TEXTURE_BINDING | T.STORAGE_BINDING | T.COPY_DST,
      });
  let [va, vb] = [make("rgba16float"), make("rgba16float")],
    w = make("rgba16float"),
    [ca, cb, cf] = [0, 0, 0].map(() => make("rgba16float")),
    [pa, pb] = [make("r32float"), make("r32float")],
    d = make("r32float");
  const box = dev.createBuffer({
      size: 80,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }),
    lin = dev.createSampler({
      magFilter: "linear",
      minFilter: "linear",
      addressModeU: "clamp-to-edge",
      addressModeV: "clamp-to-edge",
      addressModeW: "clamp-to-edge",
    });
  const pipe = Object.fromEntries(
    Object.entries({ ...PASS, look: LOOK(S) }).map(([k, code]) => [
      k,
      dev.createComputePipeline({
        layout: "auto",
        compute: { module: dev.createShaderModule({ code }), entryPoint: "main" },
      }),
    ])
  );
  const uses = (k) => ({ ...PASS, look: LOOK(S) })[k];
  const run = (enc, k, binds, groups) => {
    const code = uses(k),
      entries = [];
    const body = code.slice(COMMON.length);
    if (/\bu\.|feed\(/.test(body)) entries.push({ binding: 0, resource: { buffer: box } });
    if (/\blin\b/.test(body)) entries.push({ binding: 1, resource: lin });
    for (const [b, r] of Object.entries(binds))
      entries.push({
        binding: +b,
        resource: r instanceof GPUBuffer ? { buffer: r } : r.createView(),
      });
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe[k]);
    pass.setBindGroup(0, dev.createBindGroup({ layout: pipe[k].getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(...(groups ?? [N[0] / 8, N[1] / 8, N[2] / 4]));
    pass.end();
  };
  const [W, H] = [N[0] * S, N[1] * S],
    coalB = dev.createBuffer({
      size: W * H * 16,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    }),
    seenB = dev.createBuffer({
      size: W * H * 16,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    }),
    readB = dev.createBuffer({
      size: W * H * 32,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
  let t = 0,
    turn = 0;
  const dt = 1 / o.rate;
  // what changes as it burns (relight.mjs); a plain loop burns the same throughout
  let at = 0;
  const step = () => {
    const now = o.story?.[Math.min(at++, o.story.length - 1)] ?? { glow: 1, fuel: 1, breath: 0 };
    t += dt;
    dev.queue.writeBuffer(
      box,
      0,
      new Float32Array([
        dt,
        t,
        o.r,
        o.decay,
        o.buoy,
        o.vort,
        o.stir,
        o.push,
        o.seed,
        o.y0,
        o.wide,
        o.st,
        o.coal,
        turn,
        o.glow * now.glow,
        o.gas,
        now.fuel,
        now.breath,
        0,
        0,
      ])
    );
    const enc = dev.createCommandEncoder();
    run(enc, "velocity", { 2: va, 3: ca, 4: vb });
    run(enc, "curl", { 2: vb, 4: w });
    run(enc, "swirl", { 2: vb, 3: w, 4: va });
    run(enc, "spread", { 2: va, 3: ca, 4: d });
    for (let i = 0; i < 22; i++) {
      run(enc, "press", { 2: pa, 3: d, 4: pb });
      [pa, pb] = [pb, pa];
    }
    run(enc, "settle", { 2: va, 3: pa, 4: vb });
    [va, vb] = [vb, va];
    run(enc, "carry", { 2: va, 3: ca, 4: cf });
    run(enc, "burn", { 2: va, 3: ca, 4: cb, 5: cf });
    [ca, cb] = [cb, ca];
    dev.queue.submit([enc.finish()]);
  };
  const look = async () => {
    const enc = dev.createCommandEncoder();
    run(enc, "look", { 2: ca, 4: seenB, 5: coalB }, [W / 8, H / 8, 1]);
    enc.copyBufferToBuffer(seenB, 0, readB, 0, W * H * 16);
    enc.copyBufferToBuffer(coalB, 0, readB, W * H * 16, W * H * 16);
    dev.queue.submit([enc.finish()]);
    await readB.mapAsync(GPUMapMode.READ);
    const a = new Float32Array(readB.getMappedRange().slice(0));
    readB.unmap();
    return a;
  };
  for (let i = 0; i < (o.gas ? o.warm * o.rate : 1); i++) {
    step();
    if (i % 24 === 0) await dev.queue.onSubmittedWorkDone();
  }
  const frames = [];
  for (let f = 0; f < o.frames; f++) {
    turn = f / o.loop;
    for (let i = 0; i < (o.gas ? Math.round(o.rate / o.fps) : 1); i++) step();
    frames.push(await look());
  }
  for (const x of [va, vb, w, ca, cb, cf, pa, pb, d, seenB, coalB, readB, box]) x.destroy();
  return { W, H, frames };
};

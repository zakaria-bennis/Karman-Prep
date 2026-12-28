/* The two weightlifters. Great golden hands lift the whole bar for the first: he poses, the plates grow, he wastes away. The second does the work, and one
   fingertip comes only when he is stuck. Then the hands go. One bar does not move. The other goes up over his head, and the stone cracks under him. */
import { FPS, MADE, TAU, THREE, V, clamp, ease, mix, row, smooth } from "./kit";
import { VERT } from "./form";
import { Grains } from "./soft";
import { STADIUM } from "./spotter-sky";

const ROBE = { CLOTH: "", ROBE: "" };
/* what they and their things are made of */
const OF = {
  athlete: { defines: { BRONZE: "", CHALK: "" }, base: V(0.52, 0.285, 0.135), deep: V(0.115, 0.06, 0.034), rough: [0.33, 0.56], bump: 0.12, grain: 70 },
  pale: { defines: { MARBLE: "", CHALK: "" }, base: V(0.76, 0.52, 0.375), rough: [0.34, 0.5], bump: 0.12, grain: 120, skin: "marble", scale: 0.8 },
  blue: { defines: ROBE, base: V(0.012, 0.03, 0.1), rough: [0.8, 0.9], bump: 0.3, grain: 190 },
  red: { defines: ROBE, base: V(0.115, 0.01, 0.01), rough: [0.8, 0.9], bump: 0.3, grain: 190 },
  leather: { defines: ROBE, base: V(0.135, 0.062, 0.026), rough: [0.46, 0.6], bump: 0.35, grain: 130 },
  steel: { defines: { BRONZE: "", STEEL: "" }, base: V(0.36, 0.34, 0.315), deep: V(0.075, 0.066, 0.058), rough: [0.3, 0.5], bump: 0.12, grain: 150 },
  weights: {
    defines: { BRONZE: "", STEEL: "", IRON: "" },
    base: V(0.235, 0.222, 0.205),
    deep: V(0.036, 0.034, 0.033),
    rough: [0.36, 0.6],
    bump: 0.55,
    grain: 34,
  },
  hands: { defines: { GOLD: "", GHOST: "" }, base: V(1.0, 0.7, 0.27), deep: V(0.46, 0.21, 0.05), rough: [0.25, 0.46], bump: 0.05, grain: 60 },
};

/* the bones, as they were cast */
const CORE = ["pelvis", "waist", "chest", "neck", "head", "jaw", "brow"],
  SIDE = ["arm", "fore", "hand", "f1", "f2", "f3", "t1", "t2", "thigh", "shin", "foot", "toe"],
  FINGERS = ["f1", "f2", "f3", "t1", "t2"];
const BONES = [...CORE, ..."lr"].flatMap((s) => (s.length > 1 ? [s] : SIDE.map((b) => `${s}_${b}`)));
const HALF = [..."lr"].flatMap((s) =>
  [
    ["chest", "arm"],
    ["arm", "fore"],
    ["fore", "hand"],
    ["pelvis", "thigh"],
    ["thigh", "shin"],
  ].map(([p, c]) => [CORE.includes(p) ? p : `${s}_${p}`, `${s}_${c}`])
);
const KEPT = [...CORE, ...[..."lr"].flatMap((s) => ["arm", "fore", "hand", "thigh", "shin", "foot", "toe"].map((b) => `${s}_${b}`))],
  COUNT = BONES.length + HALF.length;
/* which of the nine numbers says how full the muscles round a bone are */
const FULL = [
  ...BONES.map((n) => {
    if (["pelvis", "waist", "chest", "neck"].includes(n)) return 0;
    const k = { arm: 1, fore: 2, thigh: 3, shin: 4 }[n.slice(2)];
    return n[1] === "_" && k ? k + (n[0] === "r" ? 4 : 0) : -1;
  }),
  ..."lr",
].flatMap((v) => (typeof v === "number" ? [v] : [1, 1, 2, 3, 3].map((k) => k + (v === "r" ? 4 : 0))));

/* small sums with 3x4 matrices, in rows */
const turned = (q, s, out, at = 0) => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1,
    x = q[0] / l,
    y = q[1] / l,
    z = q[2] / l,
    w = q[3] / l;
  out[at] = s * (1 - 2 * (y * y + z * z));
  out[at + 1] = s * 2 * (x * y - z * w);
  out[at + 2] = s * 2 * (x * z + y * w);
  out[at + 4] = s * 2 * (x * y + z * w);
  out[at + 5] = s * (1 - 2 * (x * x + z * z));
  out[at + 6] = s * 2 * (y * z - x * w);
  out[at + 8] = s * 2 * (x * z - y * w);
  out[at + 9] = s * 2 * (y * z + x * w);
  out[at + 10] = s * (1 - 2 * (x * x + y * y));
};
const moved = (out, at, from, to) => {
  for (let r = 0; r < 3; r++) out[at + r * 4 + 3] = to[r] - (out[at + r * 4] * from[0] + out[at + r * 4 + 1] * from[1] + out[at + r * 4 + 2] * from[2]);
};
const times = (A, a, B, b, out, o) => {
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      out[o + r * 4 + c] = A[a + r * 4] * B[b + c] + A[a + r * 4 + 1] * B[b + 4 + c] + A[a + r * 4 + 2] * B[b + 8 + c] + (c === 3 ? A[a + r * 4 + 3] : 0);
};

const BAR = 0.0165,
  FLOOR = 0.62;
/** The rod, with collars and thick sleeves, along x in life meters; nine bones let it bend. */
const JOINTS = 9,
  along = (k) => -0.86 + (1.72 * k) / (JOINTS - 1);
function rod() {
  const line = [
    [-0.865, 0],
    [-0.862, 0.022],
    [-0.852, 0.027],
    [-0.6, 0.027],
    [-0.597, 0.041],
    [-0.575, 0.041],
    [-0.57, BAR],
  ];
  for (let i = 1; i < 24; i++) line.push([-0.57 + (1.14 * i) / 24, BAR]);
  for (const [x, r] of [
    [0.57, BAR],
    [0.575, 0.041],
    [0.597, 0.041],
    [0.6, 0.027],
    [0.852, 0.027],
    [0.862, 0.022],
    [0.865, 0],
  ])
    line.push([x, r]);
  const n = 20,
    p = [],
    idx = [],
    bones = [],
    weights = [],
    tone = [];
  line.forEach(([x, r], i) => {
    for (let j = 0; j <= n; j++) {
      const a = (j / n) * TAU,
        u = clamp(((x + 0.86) / 1.72) * (JOINTS - 1), 0, JOINTS - 1.001),
        k = Math.floor(u);
      p.push(x, r * Math.cos(a), r * Math.sin(a));
      bones.push(k, k + 1, 0, 0);
      const w = Math.round((u - k) * 255);
      weights.push(255 - w, w, 0, 0);
      tone.push(230, r > 0.02 ? 190 : 225, 0, 0);
      if (i && j < n) {
        const q = i * (n + 1) + j,
          o = q - n - 1;
        idx.push(o, o + 1, q, q, o + 1, q + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  for (const [k, a] of [
    ["bones", bones],
    ["weights", weights],
    ["tone", tone],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4));
  g.computeVertexNormals();
  return g;
}
/** Splinters of the rock, each with a bone of its own. */
function chips(n, chance) {
  const p = [],
    bones = [],
    weights = [],
    tone = [];
  for (let i = 0; i < n; i++) {
    const s = 0.007 + 0.017 * chance() * chance(),
      v = [
        [1, 0, -0.5],
        [-1, 0.1, -0.6],
        [0.1, 0.2, 1],
        [0, 0.8, 0],
        [0.1, -0.5, 0.1],
      ].map((q) => q.map((x) => (x + 0.5 * (chance() - 0.5)) * s * (0.7 + 0.6 * chance())));
    for (const f of [
      [0, 3, 1],
      [1, 3, 2],
      [2, 3, 0],
      [0, 1, 4],
      [1, 2, 4],
      [2, 0, 4],
    ])
      for (const k of f) {
        p.push(...v[k]);
        bones.push(i, 0, 0, 0);
        weights.push(255, 0, 0, 0);
        tone.push(210, 200, 0, 0);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
  for (const [k, a] of [
    ["bones", bones],
    ["weights", weights],
    ["tone", tone],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4));
  g.computeVertexNormals();
  return g;
}

export default async function make(stage) {
  const { shape, film } = stage;
  const [body, trunks, belt, beard, hand, rock, plate, run, rig] = await Promise.all([
    ...["body", "trunks", "belt", "beard", "hand", "rock", "plate"].map((k) => shape(`spotter-${k}`)),
    film("spotter-film"),
    film("spotter-rig"),
  ]);
  const { shared } = stage,
    [END, LOOP, FADE, JERK, SLIP, S, G] = rig.end.a,
    home = rig.home.a,
    spots = rig.spots.a,
    B_AT = V(spots[3], spots[4], spots[5]);
  stage.fit(0, 0, 1);
  shared.uSpan.value.set(0.55, 3.02);

  /* ---- the rock */
  const split = { value: new THREE.Vector4(B_AT.x + 0.01, B_AT.z + 0.06, 0, 0) };
  stage.put(rock, "rock", { own: { uSplit: split }, defines: { CRACKED: "" } });

  /* ---- the painting */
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
  const orb = { value: V(-0.9, 2.2, 0) },
    gloom = { value: 0 },
    glory = { value: 0 },
    fires = { value: 0 };
  const mesh = new THREE.Mesh(
    pane,
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: STADIUM,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        ...shared,
        uMove: { value: new THREE.Matrix4() },
        uNear: { value: 0 },
        uSun: { value: V(0, 0, 1) },
        uOrb: orb,
        uGloom: gloom,
        uGlory: glory,
        uFires: fires,
      },
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -4;
  stage.group.add(mesh);

  /* ---- the two of them */
  const chalk = [{ value: 0.35 }, { value: 0.35 }];
  const men = [
    [OF.pale, OF.blue],
    [OF.athlete, OF.red],
  ].map(([skin, cloth], w) => {
    const uBones = { value: new Float32Array(COUNT * 12) },
      uFull = { value: new Float32Array(COUNT) },
      own = { uBones, uFull, uChalk: chalk[w], uHair: { value: 1 } },
      d = { SLIM: "" };
    stage.body(body, skin, own, COUNT, d);
    stage.body(trunks, cloth, own, COUNT, d);
    stage.body(belt, OF.leather, own, COUNT, d);
    if (w) stage.body(beard, OF.athlete, own, COUNT, d);
    return { bones: uBones.value, full: uFull.value };
  });
  /* the fingers between open and closed, each carried by its hand: turned once into the space he was cast in */
  const fin = rig.fin,
    nCurl = fin.dims[0],
    held = new Float32Array(fin.a.length);
  {
    const H = new Float32Array(12),
      I = new Float32Array(12),
      t = new Float32Array(12);
    for (let j = 0; j < 2; j++) {
      const q = rig.hand.a.subarray(j * 7, j * 7 + 4),
        o = rig.hand.a.subarray(j * 7 + 4, j * 7 + 7);
      turned(q, 1, H);
      H[3] = o[0];
      H[7] = o[1];
      H[11] = o[2];
      turned([-q[0], -q[1], -q[2], q[3]], 1, I);
      moved(I, 0, o, [0, 0, 0]);
      for (let c = 0; c < nCurl; c++)
        for (let k = 0; k < 5; k++) {
          const at = ((c * 2 + j) * 5 + k) * 12;
          times(H, 0, fin.a, at, t, 0);
          times(t, 0, I, 0, held, at);
        }
    }
  }
  const at_ = Object.fromEntries(BONES.map((n, i) => [n, i])),
    keptAt = KEPT.map((n) => at_[n]),
    homeOf = (n) => home.subarray(KEPT.indexOf(n) * 3, KEPT.indexOf(n) * 3 + 3);
  const halves = HALF.map(([p, c], i) => ({ i: BONES.length + i, p: KEPT.indexOf(p), c: KEPT.indexOf(c), home: homeOf(c) }));
  const nKept = KEPT.length,
    rot = new Float32Array(run.rot.row),
    at = new Float32Array(run.at.row),
    full = new Float32Array(run.full.row),
    curl = new Float32Array(run.curl.row),
    tmp = new Float32Array(12),
    qh = [0, 0, 0, 0];
  const stand = (w) => {
    const M = men[w].bones,
      R = w * nKept * 4,
      O = w * nKept * 3;
    for (let k = 0; k < nKept; k++) {
      const o = keptAt[k] * 12;
      turned(rot.subarray(R + k * 4, R + k * 4 + 4), S, M, o);
      moved(M, o, home.subarray(k * 3, k * 3 + 3), at.subarray(O + k * 3, O + k * 3 + 3));
    }
    for (let j = 0; j < 2; j++) {
      const s = "lr"[j],
        c = clamp(((curl[w * 2 + j] + 0.3) / 1.3) * (nCurl - 1), 0, nCurl - 1.001),
        i = Math.floor(c),
        f = c - i;
      for (let k = 0; k < 5; k++) {
        const a = ((i * 2 + j) * 5 + k) * 12,
          b = a + 120;
        for (let e = 0; e < 12; e++) tmp[e] = held[a + e] * (1 - f) + held[b + e] * f;
        times(M, at_[`${s}_hand`] * 12, tmp, 0, M, at_[`${s}_${FINGERS[k]}`] * 12);
      }
    }
    for (const h of halves) {
      const a = R + h.p * 4,
        b = R + h.c * 4,
        sg = rot[a] * rot[b] + rot[a + 1] * rot[b + 1] + rot[a + 2] * rot[b + 2] + rot[a + 3] * rot[b + 3] < 0 ? -1 : 1;
      for (let e = 0; e < 4; e++) qh[e] = rot[a + e] + sg * rot[b + e];
      turned(qh, S, M, h.i * 12);
      moved(M, h.i * 12, h.home, at.subarray(O + h.c * 3, O + h.c * 3 + 3));
    }
    for (let k = 0; k < COUNT; k++) men[w].full[k] = FULL[k] < 0 ? 0 : full[w * 9 + FULL[k]];
  };

  /* ---- the bars */
  const steel = rod(),
    bars = [0, 1].map(() => ({
      rod: stage.body(steel, OF.steel, {}, JOINTS),
      plates: [-1, 1].flatMap((side) => [0, 1].map((k) => ({ side, k, m: stage.put(plate, OF.weights, { defines: { SLEEP: "" } }) }))),
    }));
  const bar = new Float32Array(run.bar.row),
    X = V(0, 0, 0),
    E = new THREE.Euler(),
    Qr = new THREE.Quaternion(),
    Z = V(0, 0, 0);
  const sag = (x, bend) => -bend * Math.pow(Math.max(0, (Math.abs(x) - 0.2) / 0.6), 1.6);
  const load = (w) => {
    const [x, y, z, tilt, bend, r] = bar.subarray(w * 6, w * 6 + 6),
      M = bars[w].rod.userData.bones;
    for (let k = 0; k < JOINTS; k++) {
      const a = along(k),
        slope = tilt + (sag(a + 0.02, bend) - sag(a - 0.02, bend)) / 0.04,
        c = Math.cos(slope) * S,
        s = Math.sin(slope) * S,
        o = k * 12;
      M.set([c, -s, 0, x + a * S - c * a, s, c, 0, y + (tilt * a + sag(a, bend)) * S - s * a, 0, 0, S, z], o);
    }
    for (const { side, k, m } of bars[w].plates) {
      const big = r * (k ? 0.8 : 1),
        a = side * (0.6 + 0.15 * r + (k ? 0.15 * r + 0.15 * big + 0.004 : 0)),
        slope = tilt + (sag(a + 0.02, bend) - sag(a - 0.02, bend)) / 0.04;
      E.set((y - FLOOR) * 1.1 + 0.7 * k + side, 0, slope, "ZYX");
      m.material.uniforms.uMove.value.compose(X.set(x + a * S, y + (tilt * a + sag(a, bend)) * S, z), Qr.setFromEuler(E), Z.setScalar(big * S));
    }
  };

  /* ---- the golden hands */
  const gold = rig.gold,
    nMode = gold.dims[0],
    HN = gold.dims[1],
    great = new Float32Array(run.great.row);
  const hands = [0, 1, 2, 3].map((j) => {
    const ghost = { value: new THREE.Vector2(0, 1) },
      bones = { value: new Float32Array(HN * 12) },
      m = stage.body(hand, OF.hands, { uGhost: ghost, uBones: bones }, HN);
    Object.assign(m.material, {
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    m.renderOrder = 3.1;
    /* first only how near it is, so nothing of its far side shows through it as it goes */
    const near = new THREE.Mesh(
      hand,
      new THREE.ShaderMaterial({
        defines: m.material.defines,
        uniforms: m.material.uniforms,
        vertexShader: m.material.vertexShader,
        fragmentShader: m.material.fragmentShader,
        side: THREE.DoubleSide,
        transparent: true,
        colorWrite: false,
      })
    );
    near.frustumCulled = false;
    near.renderOrder = 3;
    stage.group.add(near);
    return { m, near, ghost: ghost.value, bones: bones.value, side: j % 2 ? -1 : 1, halo: stage.halo(0.62), c: V(0, 0, 0), on: 0 };
  });
  const root = new Float32Array(12);
  const pose = (j) => {
    const h = hands[j],
      g = great.subarray(j * 9, j * 9 + 9),
      c = clamp(((g[7] + 1) / 2) * (nMode - 1), 0, nMode - 1.001),
      i = Math.floor(c),
      f = c - i;
    turned(g.subarray(3, 7), G * S, root);
    for (let r = 0; r < 3; r++) {
      root[r * 4] *= h.side;
      root[r * 4 + 3] = g[r];
    }
    for (let k = 0; k < HN; k++) {
      const a = (i * HN + k) * 12,
        b = a + HN * 12;
      for (let e = 0; e < 12; e++) tmp[e] = gold.a[a + e] * (1 - f) + gold.a[b + e] * f;
      times(root, 0, tmp, 0, h.bones, k * 12);
    }
    h.on = g[8];
    h.c.set(root[1] * 0.06 + root[3], root[5] * 0.06 + root[7], root[9] * 0.06 + root[11]);
    h.halo.position.set(root[1] * -0.095 + root[3], root[5] * -0.095 + root[7], root[9] * -0.095 + root[11] + 0.16);
  };

  /* ---- dust, chalk, splinters */
  const dust = new Grains(stage),
    u = () => dust.chance(),
    s = () => u() * 2 - 1;
  const puff = (t, x, z, n, wide, fast, big) => {
    for (let i = 0; i < n; i++) {
      const a = u() * TAU,
        v = fast * (0.3 + 0.7 * u());
      dust.add(
        t + 0.03 * u(),
        [x + Math.cos(a) * wide * u(), FLOOR + 0.012, z + Math.sin(a) * wide * u()],
        [Math.cos(a) * v, 0.1 + 0.55 * fast * u() * u(), Math.sin(a) * v],
        0.9 + 1.3 * u(),
        big * (0.6 + 0.8 * u()),
        0.25,
        2.6,
        0
      );
    }
  };
  /* wherever a bar comes down */
  const n6 = run.bar.row,
    air = (i, w) => (run.bar.a[i * n6 + w * 6 + 1] - FLOOR) / S - run.bar.a[i * n6 + w * 6 + 5];
  for (const w of [0, 1])
    for (let i = 2; i < END * FPS; i++)
      if (air(i, w) < 0.006 && air(i - 1, w) >= 0.006) {
        const x = run.bar.a[i * n6 + w * 6],
          z = run.bar.a[i * n6 + w * 6 + 2],
          v = clamp((air(i - 2, w) - air(i, w)) * FPS * 0.6, 0.2, 1);
        for (const sd of [-1, 1]) puff(i / FPS, x + sd * 0.66 * S, z, Math.round(16 + 22 * v), 0.07, 0.22 + 0.4 * v, 0.045);
      }
  let land = END;
  for (let i = Math.round((JERK + 2) * FPS); i < END * FPS; i++)
    if (air(i, 1) < 0.006) {
      land = i / FPS;
      break;
    }
  for (const sd of [-1, 1]) puff(land, B_AT.x + sd * 0.66 * S, B_AT.z + 0.09, 60, 0.12, 0.95, 0.06);
  for (const t of [17.62, 18.02])
    for (let i = 0; i < 46; i++)
      dust.add(
        t + 0.02 * u(),
        [B_AT.x + 0.03 * s(), FLOOR + 1.27 * S + 0.03 * s(), B_AT.z + 0.27 + 0.03 * s()],
        [0.42 * s(), 0.3 * s() + 0.08, 0.32 * u()],
        0.7 + 1.1 * u(),
        0.022 + 0.03 * u(),
        0.18,
        3.4,
        0
      );
  puff(JERK, B_AT.x, B_AT.z + 0.05, stage.small ? 110 : 190, 0.24, 1.25, 0.062);
  for (let i = 0; i < 40; i++) puff(JERK + 0.05 + 0.4 * u(), B_AT.x + 0.5 * s(), B_AT.z + 0.35 * s(), 1, 0.05, 0.25, 0.09);
  for (let t = 18.7; t < SLIP; t += 0.05) if (u() < 0.4) puff(t, spots[0] + (u() < 0.5 ? -1 : 1) * 0.1, spots[2] + 0.08, 1, 0.03, 0.1, 0.03);
  puff(SLIP + 1.36, spots[0], spots[2] - 0.3, 40, 0.1, 0.42, 0.05);
  for (let i = 0; i < 70; i++) {
    const a = u() * TAU,
      v = 0.4 + 0.9 * u();
    dust.add(
      JERK + 0.02 * u(),
      [B_AT.x + Math.cos(a) * 0.12 * u(), FLOOR + 0.01, B_AT.z + 0.05 + Math.sin(a) * 0.12 * u()],
      [Math.cos(a) * v, 0.7 + 1.3 * u(), Math.sin(a) * v],
      0.5 + 0.7 * u(),
      0.006 + 0.004 * u(),
      3.8,
      0.6,
      1
    );
  }
  dust.done();
  const NC = 34,
    splinters = stage.body(chips(NC, u), { ...MADE.rock }, {}, NC),
    SB = splinters.userData.bones;
  const flights = Array.from({ length: NC }, () => {
    const a = u() * TAU,
      d = 0.05 + 0.2 * u(),
      v = 0.25 + 0.75 * u();
    return {
      x: Math.cos(a) * d,
      z: Math.sin(a) * d * 0.8,
      vx: Math.cos(a) * v * 0.6,
      vz: Math.sin(a) * v * 0.45,
      vy: 0.75 + 1.25 * u(),
      a: V(s(), s(), s()).normalize(),
      w: 6 + 12 * u(),
      r0: u() * 6,
    };
  });
  const M4 = new THREE.Matrix4();
  const fly = (t) => {
    const k = t - JERK;
    splinters.visible = k > 0;
    splinters.userData.caster.visible = k > 0;
    if (k > 0)
      flights.forEach((f, i) => {
        const down = ((2 * f.vy) / 9.8) * 1.9,
          h = Math.min(k, down),
          g = 9.8 / 1.9,
          late = clamp((k - down) / 0.25),
          roll = 1 - (1 - late) * (1 - late),
          y = Math.max(0.004, f.vy * h - 0.5 * g * h * h);
        const e = M4.makeRotationAxis(f.a, f.r0 + f.w * (h + 0.09 * roll)).setPosition(
          B_AT.x + f.x + f.vx * (h + 0.07 * roll),
          FLOOR + y,
          B_AT.z + 0.05 + f.z + f.vz * (h + 0.07 * roll)
        ).elements;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) SB[i * 12 + r * 4 + c] = e[c * 4 + r];
      });
  };

  const c0 = V(0, 0, 0),
    WARM = V(1.0, 0.6, 0.22),
    blaze = stage.halo(1.5);
  return {
    long: END,
    still: 28.3,
    once: true,
    wall: 1.1,
    play(_, day, all, wake) {
      const now = all <= END ? all : END + ((all - END) % LOOP),
        f = now * FPS,
        live = smooth(wake, 0.25, 0.6);
      for (const [k, o] of [
        ["rot", rot],
        ["at", at],
        ["full", full],
        ["curl", curl],
        ["bar", bar],
        ["great", great],
      ])
        row(run[k], f, o);
      for (const w of [0, 1]) {
        stand(w);
        load(w);
      }
      chalk[0].value = mix(0.3, 0.75, smooth(all, 17.4, 18.1));
      chalk[1].value = mix(0.45, 1.0, smooth(all, 17.5, 17.7));
      dust.u.uClock.value = all;
      dust.u.uLive.value = live;
      dust.u.uTall.value = stage.tall;
      fly(all);

      /* the hands: they are gold by day, and the only light by night */
      let onA = 0,
        onB = 0;
      hands.forEach((h, j) => {
        pose(j);
        const on = h.on * live,
          beat = 1 + 0.06 * Math.sin(all * 1.7 + j * 2);
        h.m.visible = h.near.visible = on > 0.004;
        if (h.m.userData.caster) h.m.userData.caster.visible = on > 0.5;
        h.ghost.set(on, mix(0.62, 0.1, day) * beat * on);
        h.halo.visible = on > 0.004;
        h.halo.material.uniforms.uHalo.value.set(1.0, 0.62, 0.25).multiplyScalar(Math.pow(on, 1.8) * beat * mix(0.42, 0.34, day));
        const lit = Math.pow(on, 2.6);
        if (j < 2) onA += lit / 2;
        else onB += lit / 2;
      });
      const crack = smooth(all, JERK, JERK + 0.28),
        hit = all > land ? Math.exp(-(all - land) * 3.0) : 0,
        flare = Math.exp(-Math.max(0, all - JERK) * 2.2) * crack + 0.45 * hit,
        hold = 0.85 + 0.1 * Math.sin(all * 1.3);
      split.value.z =
        0.62 * (0.62 * smooth(all, JERK - 0.01, JERK + 0.09) + 0.38 * smooth(all, JERK + 0.05, JERK + 1.1) + 0.22 * smooth(all, land, land + 0.15));
      split.value.w = crack * live * (hold * mix(1.5, 0.55, day) + 2.2 * flare);
      shared.uGlowAt.value.copy(hands[0].c).add(hands[1].c).multiplyScalar(0.5);
      shared.uGlowAt.value.z += 0.16;
      shared.uGlowIs.value.copy(WARM).multiplyScalar(onA * mix(1.25, 0.28, day));
      /* the other pair's light, and later the light out of the stone */
      const help = hands[2].on > 0.01 || all < FADE + 2;
      if (help) {
        shared.uGlowAt2.value.copy(hands[2].c).lerp(hands[3].c, 0.35);
        shared.uGlowAt2.value.z += 0.12;
        shared.uGlowIs2.value.copy(WARM).multiplyScalar(onB * mix(1.05, 0.24, day));
      } else {
        shared.uGlowAt2.value.set(B_AT.x, FLOOR + 0.05, B_AT.z + 0.3);
        shared.uGlowIs2.value.set(1.0, 0.45, 0.12).multiplyScalar(crack * live * (hold * mix(0.62, 0.22, day) + 1.6 * flare));
      }

      /* the picture */
      gloom.value = smooth(all, FADE - 0.5, FADE + 1.7) * (1 - 0.86 * smooth(all, JERK - 0.12, JERK + 0.45));
      glory.value = smooth(all, JERK - 0.05, JERK + 0.4) * (0.93 + 0.07 * Math.sin(all * 0.8));
      fires.value = smooth(all, JERK, JERK + 1.9);
      const way = clamp(all / JERK),
        past = Math.max(0, all - JERK);
      orb.value.set(
        mix(-1.16, 0.44, ease(way) * 0.35 + way * 0.65) + 0.004 * Math.min(past, 40),
        1.95 + 0.52 * Math.sin(Math.PI * Math.min(1, way * 0.86 + 0.03)),
        0
      );
      const seen = ease((wake - 0.6) / 0.35),
        g = gloom.value,
        w = glory.value;
      shared.uPaneAt.value.copy(orb.value).setZ(0.02);
      c0.set(mix(0.42, 1.0, day), mix(0.58, 0.8, day), mix(0.9, 0.54, day)).multiplyScalar(mix(0.42, 2.7, day) * (1 - mix(0.3, 0.9, day) * g));
      c0.x += w * mix(2.1, 1.3, day);
      c0.y += w * mix(0.86, 0.85, day);
      c0.z += w * mix(0.24, 0.42, day);
      shared.uPaneSun.value.copy(c0).multiplyScalar(seen);
      c0.set(mix(0.1, 0.92, day), mix(0.15, 0.84, day), mix(0.27, 0.74, day)).multiplyScalar(mix(0.9, 1.1, day) * (1 - mix(0.35, 0.72, day) * g));
      c0.x += w * 0.34;
      c0.y += w * 0.13;
      c0.z += w * 0.04;
      shared.uPaneSky.value.copy(c0).multiplyScalar(seen);
      shared.uDim.value = mix(1, mix(0.42, 0.52, day), g * wake);
      shared.uKey.value = mix(1, mix(0.55, 0.3, g), wake);
      blaze.position.set(orb.value.x, orb.value.y, 0.05);
      blaze.visible = w > 0.01;
      blaze.material.uniforms.uHalo.value.set(1.0, 0.6, 0.26).multiplyScalar(w * seen * mix(0.1, 0.3, day));
    },
  };
}

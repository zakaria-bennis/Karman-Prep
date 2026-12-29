/* The watering can. Two gardeners, the same full can, the same seed in bare rock. One tips it all out at once: up it shoots, and dries.
   The other pours a little, goes, and comes back; each time the rock gives a little more, until a great tree stands there. */

import { FPS, MADE, THREE, Tube, V, clamp, ease, mix, row, smooth } from "./kit";
import { VERT } from "./form";
import { DAYS, FILL, GLASS, POOL } from "./can-paint";
import { gush } from "./can-gush";
import { Drops } from "./drops";
import { Few, Foliage, blade } from "./leaves";
import { Grains } from "./soft";

const line = (t, keys) => {
  for (let i = 1; i < keys.length; i++)
    if (t < keys[i][0]) {
      const [a, p] = keys[i - 1],
        [b, r] = keys[i];
      return t <= a ? p : p + (r - p) * ease((t - a) / (b - a));
    }
  return keys.at(-1)[1];
};
MADE.stem = { defines: {}, base: V(0.115, 0.185, 0.045), rough: [0.5, 0.6], bump: 0.2, grain: 60 };
MADE.apple = { defines: { APPLE: "" }, base: V(0.6, 0.04, 0.03), rough: [0.27, 0.62], bump: 0.05, grain: 90 };
MADE.brass = { ...MADE.gold, base: V(0.86, 0.6, 0.27), deep: V(0.3, 0.15, 0.05), rough: [0.22, 0.42] };

export default async function make(stage) {
  const [rockA, tree, roots, sprigs, glass, fill, brass, can, a, b, run, whole, bitten, ...pieces] = await Promise.all([
    stage.shape("water-rock-a"),
    stage.shape("water-tree"),
    stage.shape("water-roots"),
    stage.shape("water-leaves"),
    stage.shape("water-glass"),
    stage.shape("water-fill"),
    stage.shape("water-brass"),
    stage.film("water-can"),
    stage.shape("water-once"),
    stage.shape("water-again"),
    stage.film("water-film"),
    stage.shape("water-apple"),
    stage.shape("water-bitten"),
    ...[0, 1, 2, 3, 4, 5].map((i) => stage.shape(`water-rock-${i}`)),
  ]);
  const { shared } = stage,
    [END, LOOP] = run.end.a,
    [DUMP, DRY, DROOP, , LETGO2] = run.beats.a,
    [, FLOOR] = run.size.a,
    [FALLS, , BITE] = run.eaten.a;
  const POURS = Array.from({ length: run.pours.dims[0] }, (_, i) => [run.pours.a[i * 2], run.pours.a[i * 2 + 1]]),
    FULL = POURS.at(-1)[1];
  const SA = V(...run.seeds.a.slice(0, 3)),
    SB = V(...run.seeds.a.slice(3, 6));
  stage.fit(0.0, 0.02, 0.965);
  const fit = shared.uFit.value;
  const sun = { uSunAt: { value: V(0, 2.4, -1.2) }, uSunIs: { value: V(0, 0, 0) } },
    grow = { value: 0 },
    dig = { value: 0 },
    gust = { value: 0 },
    parts = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) };

  /* ---- the rocks */
  const wetA = { value: new THREE.Vector4(SA.x, SA.z, 0, 0) },
    wetB = { value: new THREE.Vector4(SB.x, SB.z, 0, 0) },
    flowA = { value: 0 },
    flowB = { value: 0 };
  stage.put(rockA, "rock", { own: { uWet: wetA, uFlow: flowA }, defines: { WET: "" } });
  pieces.forEach((g, i) => stage.put(g, "rock", { own: { uWet: wetB, uFlow: flowB, uParts: parts, uPiece: { value: i } }, defines: { WET: "", PART: "" } }));

  /* ---- the tree */
  const pulseT = { value: new THREE.Vector2(0, 0) },
    pulseR = { value: new THREE.Vector2(0, 0) },
    move = { uGust: gust };
  const wood = stage.put(tree, "bark", { own: { uGrow: grow, uPulse: pulseT, ...move }, defines: { GROW: "" } });
  const under = stage.put(roots, "bark", {
    own: { uGrow: dig, uPulse: pulseR, uParts: parts, uPiece: { value: -1 }, uGust: { value: 0 } },
    defines: { GROW: "", PART: "" },
  });
  const glow = { value: 0 },
    flash = { value: 0 },
    light = { ...sun, uGlow: glow, uFlash: flash, uGust: gust };
  const bladeG = blade(0.27, 4);
  for (const k of ["at", "way", "face", "more"]) bladeG.setAttribute(k, new THREE.InstancedBufferAttribute(sprigs.attributes[k].array, 4));
  bladeG.instanceCount = Math.round(sprigs.attributes.at.count * (stage.small ? 0.5 : 1));
  const crown = new Foliage(stage, bladeG, { ...light, uGrow: grow });

  /* ---- its apples: the first is the one that falls. Where they hang are twigs of the tree */
  const HANG = [
      V(run.apple.a[3], run.apple.a[7], run.apple.a[11]),
      V(0.51, 1.815, 0.9),
      V(0.06, 1.925, 0.915),
      V(-0.35, 1.725, 0.67),
      V(-0.59, 1.905, 0.79),
      V(0.12, 2.105, 0.925),
      V(-0.66, 2.025, 0.9),
      V(0.82, 2.125, 0.77),
      V(-0.11, 1.855, 0.845),
    ],
    fruit = HANG.map((_, i) => stage.put(whole, "apple", { own: { uRipe: { value: 0 } } })),
    rest = stage.put(bitten, "apple", { own: { uRipe: { value: 1 } } });
  /* the same wind as in form.js: an apple goes with the twig it hangs from */
  const blown = (at, out) => {
    const h = Math.max(0, at.y - 0.95),
      time = shared.uTime.value,
      far = (h * h * 0.6 + h * 0.1 * Math.hypot(at.x - 0.13, at.z - 0.64)) * (0.007 + 0.03 * gust.value);
    return out.set(
      far * (Math.sin(time * 1.25 + at.y * 1.7 + at.z * 2) + 0.5 * Math.sin(time * 2.9 + at.x * 6)),
      far * 0.45 * Math.sin(time * 2.1 + at.x * 5),
      far * Math.sin(time * 1.6 + at.x * 2.4 + 1)
    );
  };

  /* ---- the quick one: a stem, broad soft leaves, a flower */
  const LINKS = 26,
    LONG = 0.7,
    stem = new Tube(44, 8, (t) => 0.0088 * (1 - 0.62 * t)),
    pts = new Float32Array(LINKS * 3);
  const stalk = stage.put(stem.geometry, "stem"),
    NODES = 15,
    PETALS = 9;
  const broad = new Few(stage, NODES, 0.36, { ...light, uDry: { value: 1 }, uGlow: { value: 0 } }),
    petals = new Few(stage, PETALS, 0.4, {
      ...light,
      uDry: { value: 1 },
      uPetal: { value: 1 },
      uTint: { value: V(0.8, 0.34, 0.05) },
      uTint2: { value: V(0.52, 0.055, 0.035) },
    });

  /* ---- the cans */
  const clear = (geometry, fragmentShader, order, own = {}, defines = {}, side = THREE.DoubleSide) => {
    const m = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        defines,
        uniforms: {
          ...shared,
          ...sun,
          uMove: { value: new THREE.Matrix4() },
          uGone: { value: 0 },
          uBase: { value: V(1, 1, 1) },
          uDeep: { value: V(1, 1, 1) },
          uSpec: { value: V(1, 1, 1) },
          uRough: { value: new THREE.Vector2(0.4, 0.4) },
          uBump: { value: 0 },
          uGrain: { value: 1 },
          uScale: { value: 1 },
          uEmber: { value: 0 },
          uSkin: { value: null },
          ...own,
        },
        vertexShader: VERT,
        fragmentShader,
        side,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    );
    m.frustumCulled = false;
    m.renderOrder = order;
    stage.group.add(m);
    return m;
  };
  const INSIDE = can.inside.a,
    N = can.inside.dims[0],
    heights = new Float32Array(N),
    m4 = new Float32Array(12);
  const cans = [run.can_a, run.can_b].map((track) => {
    const metal = stage.put(brass, "brass"),
      level = { value: 0 },
      slop = { value: 0 };
    const water = [THREE.BackSide, THREE.FrontSide].map((side, i) => clear(fill, FILL, 1 + i * 0.1, { uLevel: level, uSlop: slop }, {}, side));
    const shells = [THREE.BackSide, THREE.FrontSide].map((side, i) => clear(glass, GLASS, i ? 1.4 : 0.9, {}, {}, side));
    return (f, left, stir) => {
      row(track, f, m4);
      for (const m of [metal, ...water, ...shells])
        m.material.uniforms.uMove.value.set(m4[0], m4[1], m4[2], m4[3], m4[4], m4[5], m4[6], m4[7], m4[8], m4[9], m4[10], m4[11], 0, 0, 0, 1);
      for (let i = 0; i < N; i++) heights[i] = m4[4] * INSIDE[i * 3] + m4[5] * INSIDE[i * 3 + 1] + m4[6] * INSIDE[i * 3 + 2];
      heights.sort();
      for (const w of water) w.visible = left > 0.012;
      const x = clamp(left) * (N - 1),
        k = Math.min(N - 2, Math.floor(x));
      level.value = m4[7] + (left > 0.985 ? heights[N - 1] + 1 : heights[k] + (heights[k + 1] - heights[k]) * (x - k));
      slop.value = stir;
    };
  });
  /* how much is left in each: the same at the start, the same at the end */
  const leftA = (t) => 1 - Math.pow(smooth(t, DUMP - 0.05, DRY), 0.8),
    leftB = (t) => {
      let x = 1;
      for (const [p, q] of POURS) x -= 0.2 * clamp((t - p) / (q - p));
      return x;
    };
  const place = (track, t, p, q = new Float32Array(12)) => {
    row(track, t * FPS, q);
    return V(q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3], q[4] * p[0] + q[5] * p[1] + q[6] * p[2] + q[7], q[8] * p[0] + q[9] * p[1] + q[10] * p[2] + q[11]);
  };

  const { CR, CH, RINGS, T0, lip, pour } = gush({ run, can, clear, FLOOR, DUMP, DRY });

  /* ---- drops */
  const drops = new Drops(stage, sun),
    u = () => drops.chance(),
    s = () => u() * 2 - 1,
    low = FLOOR + 0.004;
  for (let i = 1; i < RINGS; i++)
    for (let k = 0; k < 9; k++) {
      const r = lip[i],
        t = r.t + u() * 0.02,
        p = [r.p.x + s() * 0.03, r.p.y + s() * 0.02, r.p.z + s() * 0.04];
      if (k < 4) drops.add(t, p, [r.w.x * (0.75 + 0.6 * u()) + s() * 0.1, r.w.y + s() * 0.1, r.w.z * (0.75 + 0.6 * u()) + s() * 0.12], low);
      /* where it hits, it leaps */ else {
        const w = u() * 6.283,
          v = 0.25 + 0.75 * u(),
          l = [r.p.x + r.w.x * r.life, low, r.p.z + r.w.z * r.life];
        drops.add(
          t + r.life + 0.02 * u(),
          [l[0] + s() * 0.04, low + 0.002, l[2] + s() * 0.04],
          [Math.cos(w) * v * 0.8, 0.45 + 1.15 * u() * u(), Math.sin(w) * v * 0.7],
          low
        );
      }
    }
  /* it runs over the edge of the rock, and drips from it for a while */
  for (let k = 0; k < 230; k++) {
    const x = -1.14 + 0.82 * u(),
      t = 2.45 + 1.9 * u() * u();
    drops.add(t, [x, 0.36 + 0.2 * u(), 1.1 + 0.035 * u()], [s() * 0.05, 0, 0.1 + 0.08 * u()], 0.006);
  }
  /* the last few, shaken out; and later, one single drop */
  for (const t of [3.13, 3.18, 3.43, 3.47])
    for (let k = 0; k < 7; k++) {
      const p = place(run.can_a, t, [s() * 0.05, CH, CR * 0.7]);
      drops.add(t + 0.03 * u(), [p.x, p.y, p.z], [0.12 + 0.2 * u(), -0.2 * u(), s() * 0.1], low);
    }
  {
    const p = place(run.can_a, 8.8, [0, CH, CR * 0.95]);
    drops.add(8.8, [p.x, p.y, p.z], [0.02, 0, 0], low);
  }
  /* the rose: many fine threads, each breaking into drops */
  const [RX, RY, RZ, WX, WY, WZ] = can.rose.a,
    landed = [];
  POURS.forEach(([p0, p1], n) => {
    const step = 1 / 62;
    for (let t = p0; t < p1; t += step) {
      const o = place(run.can_b, t, [RX, RY, RZ]),
        e = place(run.can_b, t, [RX + WX, RY + WY, RZ + WZ])
          .sub(o)
          .normalize(),
        x = place(run.can_b, t, [RX + 1, RY, RZ])
          .sub(o)
          .normalize(),
        y = V(0, 0, 0).crossVectors(e, x),
        full = Math.min(1, (t - p0) / 0.12, (p1 - t) / 0.18 + 0.15);
      for (let k = 0; k < 26 * full; k++) {
        const j = Math.floor(u() * 40),
          a = j * 2.39996,
          r = Math.sqrt((j + 0.5) / 40),
          v = 0.5 + 0.04 * u(),
          q = o
            .clone()
            .addScaledVector(x, Math.cos(a) * r * 0.017)
            .addScaledVector(y, Math.sin(a) * r * 0.017);
        const w = e
            .clone()
            .multiplyScalar(v)
            .addScaledVector(x, Math.cos(a) * r * 0.075)
            .addScaledVector(y, Math.sin(a) * r * 0.075),
          t1 = t + u() * step,
          life = drops.add(t1, [q.x, q.y, q.z], [w.x, w.y, w.z], low);
        if (u() < 0.22) drops.add(t1 + life, [q.x + w.x * life, low + 0.002, q.z + w.z * life], [s() * 0.22, 0.25 + 0.4 * u(), s() * 0.22], low);
        if (landed.length <= n) landed.push(V(q.x + w.x * life, low, q.z + w.z * life));
      }
    }
  });
  for (const t of [FULL + 0.24, FULL + 0.5])
    for (let k = 0; k < 9; k++) {
      const p = place(run.can_b, t, [RX, RY, RZ]);
      drops.add(t + 0.03 * u(), [p.x + s() * 0.015, p.y, p.z + s() * 0.015], [-0.1 * u(), -0.2 * u(), s() * 0.06], low);
    }
  drops.done();

  const pool = { value: new THREE.Vector2(0, 0) },
    flat = new THREE.PlaneGeometry(2.4, 1.3);
  flat.rotateX(-Math.PI / 2);
  flat.translate(-0.6, 0.0, 1.45);
  flat.setAttribute("tone", new THREE.BufferAttribute(new Uint8Array(16).fill(255), 4));
  const puddle = clear(flat, POOL, 0.5, { uPool: pool });
  puddle.material.uniforms.uMove.value.makeTranslation(0, (0.004 - fit.y) / fit.w, 0);

  /* ---- the two of them */
  const who = [
    [a, run.once],
    [b, run.again],
  ].map(([g, t]) => [stage.body(g, "bronze"), t]);

  /* ---- the sky in the frame */
  const pane = stage.pane();
  const orb = { value: V(0, 0, 0) },
    moon = { value: V(0, 0, 0) },
    days = { value: 0 },
    sky = clear(pane, DAYS, -4, { uOrb: orb, uMoon: moon, uDays: days, uNear: { value: 0 }, uSun: { value: V(0, 0, 1) } });
  sky.material.uniforms.uMove.value.identity();
  /* Five mornings, one for each watering: it leaves towards evening and is back at first light. Whole numbers are sunrises. The hours never
     stop or jump; only after the last watering the day comes to rest, a little past noon. */
  const MORNING = 0.13,
    SET = 0.58,
    MOON = [0.62, 0.97],
    REST_ = 0.22,
    noons = POURS.map(([p, q]) => (p + q) / 2);
  const pace = noons.map((_, i) => {
    const a = 1 / (noons[i] - noons[i - 1]),
      b = 1 / (noons[i + 1] - noons[i]);
    return !i ? b : i === noons.length - 1 ? a : (2 * a * b) / (a + b);
  });
  const day_ = (t) => {
    const n = noons.length - 1;
    if (t <= noons[0]) return MORNING + (t - noons[0]) * pace[0];
    if (t >= noons[n]) return n + MORNING + REST_ * (1 - Math.exp((-(t - noons[n]) * pace[n]) / REST_));
    const i = noons.findIndex((x) => t < x) - 1,
      w = noons[i + 1] - noons[i],
      x = (t - noons[i]) / w,
      x2 = x * x,
      x3 = x2 * x;
    return i + MORNING + (3 * x2 - 2 * x3) + (x3 - 2 * x2 + x) * w * pace[i] + (x3 - x2) * w * pace[i + 1];
  };
  /* one round of the sky: up over the lower edge of the painting on the left, down under it on the right */
  const across = (u, out) => {
    /* low over the edge it takes its time, as it seems to; high up it hurries */
    const a = u - (0.48 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);
    const e = a >= 0 && a <= 1 ? Math.sin(Math.PI * a) : a > 1 ? -(a - 1) * Math.PI : a * Math.PI;
    return out.set(-0.74 * Math.cos(Math.PI * clamp(a)), 1.0 + 1.7 * Math.max(e, -0.6), Math.max(e, -0.8));
  };

  /* ---- how it grows: a start at every watering, and the last of the water brings it all */
  const STEPS = [0.045, 0.115, 0.215, 0.36, 1.0],
    from = (i) => POURS[i][0] + 0.55;
  const size = (t) => {
    let g = 0;
    STEPS.forEach((to, i) => {
      const was = i ? STEPS[i - 1] : 0,
        last = i === STEPS.length - 1,
        k = clamp((t - from(i)) / (last ? 4.6 : 1.7));
      g += (to - was) * (last ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 2.4));
    });
    return g + 0.004 * clamp(t / END);
  };
  const WIDE = [0.05, 0.22, 0.45, 0.72, 1.0],
    SPLIT = POURS.map(([p], i) => p + (i ? 0.62 : 0.8));
  const open = (t) => {
    let c = 0;
    WIDE.forEach((to, i) => {
      const x = clamp((t - SPLIT[i]) / 0.16);
      c += (to - (i ? WIDE[i - 1] : 0)) * (1 - Math.pow(1 - x, 3));
    });
    return c;
  };
  const OUT = Array.from({ length: 6 }, (_, i) => run.pieces.a.slice(i * 5, i * 5 + 5)),
    WAY = [
      [0.044, 0.004],
      [0.036, -0.004],
      [0.004, 0],
      [0.004, 0],
      [0.012, 0.006],
      [0.02, 0.012],
    ];

  /* ---- dust and chips when the rock gives; the sparks of what it drank */
  const grains = new Grains(stage);
  SPLIT.forEach((t, i) => {
    if (!i) return;
    const hard = 0.4 + 0.2 * i;
    for (const deg of [-31, 9, 47])
      for (let k = 0; k < 16 * hard; k++) {
        const a = (deg * Math.PI) / 180,
          r = 0.06 + 0.5 * grains.chance(),
          y = r > 0.48 ? FLOOR * grains.chance() : FLOOR + 0.01,
          at = [SB.x + Math.sin(a) * r, y, Math.min(1.16, SB.z + Math.cos(a) * r)],
          c = () => grains.chance(),
          z = () => c() * 2 - 1;
        grains.add(t + 0.05 * c(), at, [z() * 0.25, 0.1 + 0.5 * c() * hard, 0.1 + 0.35 * c()], 0.7 + 0.9 * c(), 0.03 + 0.05 * c() * hard, 0.03, 3.0, 0);
        if (k % 2) grains.add(t + 0.03 * c(), at, [z() * 0.3, 0.3 + 0.8 * c(), 0.15 + 0.4 * c()], 0.5 + 0.7 * c(), 0.006 + 0.007 * c(), 2.6, 1.0, 1);
      }
  });
  for (let k = 0; k < 150; k++) {
    const c = () => grains.chance(),
      w = c() * 6.283,
      r = 0.2 + 0.85 * c();
    grains.add(
      FULL + 1.4 + 3.2 * c(),
      [0.03 + Math.cos(w) * r, 2.25 + Math.sin(w) * r * 0.65, 0.3 + 0.7 * c()],
      [(c() - 0.5) * 0.16, -0.02 - 0.1 * c(), (c() - 0.3) * 0.12],
      2.2 + 2.5 * c(),
      0.005 + 0.007 * c(),
      0.03,
      0.9,
      1
    );
  }
  for (let h = 0; h < run.hits.dims[0]; h++) {
    const [t, x, , z, hard] = run.hits.a.slice(h * 5, h * 5 + 5);
    grains.burst(t, [x, FLOOR + 0.015, z], Math.round(34 * hard), (t0, at, s_, u_) => {
      const w = u_() * 6.283,
        v = 0.2 + 0.7 * u_();
      grains.add(
        t0 + u_() * 0.04,
        [at[0] + s_() * 0.05, at[1], at[2] + s_() * 0.05],
        [Math.cos(w) * v, 0.08 + 0.3 * u_(), Math.sin(w) * v * 0.6],
        0.6 + 0.8 * u_(),
        0.03 + 0.045 * u_(),
        0.02,
        3.2,
        0
      );
    });
  }
  grains.done();

  /* ---- the quick one's life */
  const RISE = 2.62,
    tall = (t) => {
      const x = clamp((t - RISE) / 1.35);
      if (x <= 0) return 0;
      const b = 1.4;
      return 1 + (b + 1) * Math.pow(x - 1, 3) + b * Math.pow(x - 1, 2);
    };
  const bow = (t) =>
    line(t, [
      [0, 0],
      [DROOP, 0],
      [7.6, 0.3],
      [8.9, 0.52],
      [10.25, 0.78],
      [10.8, 0.36],
      [LETGO2 - 0.05, 0.38],
      [LETGO2 + 0.4, 1.0],
      [LETGO2 + 0.75, 0.9],
      [14, 0.99],
      [60, 1.0],
    ]);
  const P = V(0, 0, 0),
    c0 = V(0, 0, 0),
    tip = V(0, 0, 0),
    T = V(0, 0, 0),
    R = V(0, 0, 0),
    Y = V(0, 0, 0),
    F = V(0, 0, 0),
    chance = (i, k) => {
      const x = Math.sin(i * 127.1 + k * 311.7 + 5.3) * 43758.5453;
      return x - Math.floor(x);
    };
  /* when each lets go of it: most of the leaves, one after the other, and all but three of the petals */
  const SHED = [9.1, 99, 12.6, 10.9, 16.9, 99, 14.3, 11.42, 99, 20.6, 15.4, 99, 13.2, 18.6, 99],
    DROP = [8.7, 9.9, 99, 10.6, 11.45, 99, 11.62, 13.8, 99];
  /* the rock's own face: a little hollow round the seed */
  const ground = (x, z) => FLOOR - 0.03 * Math.exp(-((x - SA.x) ** 2 + (z - SA.z) ** 2) / 0.018);
  /* let go at `from`, it rocks its way down through the air, and lies where it came down. Leaves P, Y and F */
  const flutter = (i, from, late, wide) => {
    const w = i * 2.4 + 0.9,
      r = 0.075 + 0.13 * chance(i, 6),
      x = clamp(SA.x + 0.03 + Math.sin(w) * r, SA.x - 0.13, SA.x + 0.1),
      z = clamp(SA.z + 0.08 + Math.cos(w) * r, SA.z - 0.08, SA.z + 0.24),
      y = ground(x, z) + 0.016,
      long = Math.max(0.25, (from.y - y) / 0.36),
      k = clamp(late / long),
      air = Math.sin(Math.PI * k) * Math.min(1, late * 3),
      ang = late * 5.2 + i;
    P.set(
      mix(from.x, x, ease(k)) + wide * Math.sin(ang) * air,
      mix(from.y, y, k) + 0.018 * Math.cos(ang * 2) * air,
      mix(from.z, z, ease(k)) + wide * 0.6 * Math.cos(ang * 0.8) * air
    );
    Y.set(Math.cos(i * 2.1), 0.45 * Math.cos(ang) * (1 - k) - 0.3 * k, Math.sin(i * 2.1)).normalize();
    /* its hollow side down, its tip a little up, as a dry leaf lies */
    F.set(0.5 * Math.sin(ang) * (1 - k * k) + 0.12 * (chance(i, 8) - 0.5), -1, 0.15 * (1 - k)).normalize();
  };
  const at0 = V(0, 0, 0),
    node = Array.from({ length: LINKS }, () => [V(0, 0, 0), V(0, 0, 0)]),
    LEAN = V(0.62, 0, 0.5).normalize();
  /* the stem at a moment */
  const stand = (t) => {
    const h = tall(t),
      b = bow(t),
      sway = 0.05 * Math.sin(t * 1.9) * (1 - b) + (t > RISE && t < 5 ? 0.16 * Math.sin((t - RISE) * 7) * Math.exp(-(t - RISE) * 1.1) : 0);
    c0.set(SA.x, FLOOR - 0.03, SA.z);
    for (let i = 0; i < LINKS; i++) {
      const x = i / (LINKS - 1),
        /* what held it up was water: it gives way high up first, and the head hangs from the crook */
        bend = 0.1 * Math.sin(x * 5.0) + sway * x + b * (0.3 * x + 2.62 * smooth(x, 0.34, 0.98));
      T.set(0, Math.cos(bend), 0).addScaledVector(LEAN, Math.sin(bend));
      if (i) c0.addScaledVector(T, (LONG * Math.max(h, 0.002)) / (LINKS - 1));
      pts.set([c0.x, c0.y, c0.z], i * 3);
      node[i][0].copy(c0);
      node[i][1].copy(T);
    }
    return [h, b];
  };
  const HOLDS = Array.from({ length: NODES }, (_, i) => 0.16 + (0.78 * i) / (NODES - 1)),
    joint = (i) => node[Math.round(HOLDS[i] * (LINKS - 1))];
  /* where each was when it let go */
  const left = SHED.map((t, i) => (stand(Math.min(t, 60)), joint(i)[0].clone())),
    shed = DROP.map((t) => (stand(Math.min(t, 60)), node[LINKS - 1][0].clone()));
  const quick = (t) => {
    const [h, b] = stand(t);
    stalk.visible = stalk.userData.caster.visible = broad.mesh.visible = broad.cast.visible = h > 0.004;
    stem.lay(pts, LINKS, 0);
    tip.copy(node[LINKS - 1][0]);
    for (let i = 0; i < NODES; i++) {
      const x = HOLDS[i],
        [p, d] = joint(i),
        az = i * 2.4 + 0.5,
        o = ease((h - x * 0.75) / 0.42),
        /* the lowest go first */
        begin = DROOP - 0.3 + 1.5 * x + 1.1 * chance(i, 9),
        limp = smooth(t, begin, begin + 2.0),
        dry_ = smooth(t, begin + 0.3, begin + 4.6),
        big = (0.205 - 0.152 * Math.abs(x - 0.42)) * (1 - 0.38 * dry_);
      if (t < SHED[i]) {
        R.set(Math.cos(az), 0, Math.sin(az));
        Y.copy(R)
          .multiplyScalar(1 - 0.72 * limp)
          .addScaledVector(d, 0.55 * (1 - limp));
        Y.y -= 1.5 * limp * (0.7 + 0.5 * chance(i, 1));
        Y.normalize();
        F.set(0, 1 - 0.8 * limp, 0)
          .addScaledVector(R, 1.1 * limp - 0.2)
          .normalize();
        broad.set(i, p, Y, F, big, o, chance(i, 2), dry_);
      } else {
        flutter(i, left[i], t - SHED[i], 0.045);
        broad.set(i, P, Y, F, big, 1, chance(i, 2), dry_);
      }
    }
    broad.done();
    const o = smooth(t, 3.75, 4.5),
      spent = smooth(t, 9.0, 13.5),
      end = node[LINKS - 1][1]
        .clone()
        .add(at0.set(0.12, 0, 0.75 * (1 - b)))
        .normalize(); /* its face to whoever looks */
    petals.mesh.visible = petals.cast.visible = o > 0.004;
    R.crossVectors(end, F.set(0.2, 0.1, 1)).normalize();
    F.crossVectors(R, end).normalize();
    const e1 = R.clone(),
      e2 = F.clone();
    for (let i = 0; i < PETALS; i++) {
      const w = (i / PETALS) * 6.283 + (i % 2) * 0.1,
        late = t - DROP[i],
        big = 0.092 + 0.018 * chance(i, 4),
        lay = (i % 2 ? 0.98 : 0.66) * o * (1 - 0.35 * b) * (1 - 0.5 * spent);
      if (late < 0) {
        T.copy(e1).multiplyScalar(Math.cos(w)).addScaledVector(e2, Math.sin(w));
        Y.copy(T).multiplyScalar(Math.sin(lay)).addScaledVector(end, Math.cos(lay)).normalize();
        F.copy(end).multiplyScalar(Math.sin(lay)).addScaledVector(T, -Math.cos(lay)).normalize();
        petals.set(i, tip, Y, F, big * (1 - 0.3 * spent), o, chance(i, 3), spent);
      } else {
        const pale = smooth(late, 1.5, 9);
        flutter(i + 20, shed[i], late, 0.035);
        petals.set(i, P, Y, F, big * (1 - 0.25 * pale), 1, chance(i, 3), 0.9 * pale);
      }
    }
    petals.done();
  };

  const seedling = stage.halo(0.5),
    at3 = V(0, 0, 0);
  const put = (m, p, r, g, b_, k) => {
    m.position.set(p.x * fit.w + fit.x, p.y * fit.w + fit.y, p.z * fit.w + fit.z);
    m.material.uniforms.uHalo.value.set(r, g, b_).multiplyScalar(k);
  };
  const wind = V(0, 0, 0),
    small = new THREE.Matrix4(),
    mA = new Float32Array(12),
    RIPE = FULL + 2.9;
  const bear = (all, f) => {
    row(run.apple, f, mA);
    fruit.forEach((m, i) => {
      const born = RIPE + 0.17 * ((i * 4) % HANG.length),
        k = 1 - Math.pow(1 - clamp((all - born) / 1.5), 3),
        move = m.material.uniforms.uMove.value;
      m.visible = m.userData.caster.visible = k > 0.01 && (i > 0 || all < BITE);
      if (!m.visible) return;
      m.material.uniforms.uRipe.value = smooth(all, born + 0.5, born + 2.3);
      if (!i) {
        /* it hangs, falls, and is caught: its film knows where */
        move.set(mA[0], mA[1], mA[2], mA[3], mA[4], mA[5], mA[6], mA[7], mA[8], mA[9], mA[10], mA[11], 0, 0, 0, 1);
        blown(HANG[0], wind).multiplyScalar(1 - smooth(all, FALLS, FALLS + 0.25));
        move.elements[12] += wind.x;
        move.elements[13] += wind.y;
        move.elements[14] += wind.z;
        if (k < 1) move.multiply(small.makeScale(k, k, k));
        return;
      }
      blown(HANG[i], wind).add(HANG[i]);
      move.makeRotationY(i * 1.9).multiply(small.makeRotationZ(0.12 * Math.sin(i * 5)));
      move.multiply(small.makeScale(k, k, k)).setPosition(wind);
    });
    rest.visible = rest.userData.caster.visible = all >= BITE;
    if (rest.visible) rest.material.uniforms.uMove.value.set(mA[0], mA[1], mA[2], mA[3], mA[4], mA[5], mA[6], mA[7], mA[8], mA[9], mA[10], mA[11], 0, 0, 0, 1);
  };
  return {
    long: END + 0.6,
    still: END - 0.4,
    framed: { size: 0.7, x: 0, y: 1.82 },
    once: true,
    wall: 0.5,
    play(t, day, all) {
      const now = all <= END ? all : END + ((all - END) % LOOP),
        f = now * FPS;
      for (const [m, track] of who) row(track, f, m.userData.bones);
      /* the days: the sun until it has set and glowed out, then the one that rises next */
      const d = day_(all),
        c = d - Math.floor(d),
        night_ = (1 + SET) / 2;
      days.value = d;
      across(c < night_ ? c / SET : (c - 1) / SET, orb.value);
      across((c < 0.3 ? c + 1 - MOON[0] : c - MOON[0]) / (MOON[1] - MOON[0]), moon.value);
      const e = orb.value.z,
        sunny = smooth(e, -0.1, 0.3),
        inside = smooth(e, -0.42, 0.16),
        warm = 1 - smooth(e, 0.08, 0.78),
        moony = smooth(moon.value.z, 0.0, 0.4) * (1 - inside),
        hold = mix(0.5, 1, day);
      /* what falls out of the painting: the sun's own light, or the moon's, and that of the whole sky */
      const from_ = sunny > 0.001 ? orb.value : moon.value;
      shared.uPaneAt.value.set(from_.x, Math.max(1.18, from_.y), 0.02);
      shared.uPaneSun.value.set(1.0, mix(0.9, 0.5, warm), mix(0.76, 0.18, warm)).multiplyScalar(4.6 * sunny * hold);
      if (sunny <= 0.001) shared.uPaneSun.value.set(0.5, 0.7, 1.0).multiplyScalar(0.34 * moony);
      shared.uPaneSky.value
        .set(mix(0.62, 0.95, warm), mix(0.82, 0.52, warm), mix(1.0, 0.36, warm))
        .multiplyScalar(1.7 * inside * hold)
        .add(at3.set(0.05, 0.075, 0.13));
      sun.uSunAt.value.set(from_.x, from_.y, -0.55);
      sun.uSunIs.value
        .set(1.0, mix(0.92, 0.55, warm), mix(0.85, 0.24, warm))
        .multiplyScalar(mix(4.0, 7.5, day) * sunny)
        .add(at3.set(0.55, 0.72, 1.0).multiplyScalar(1.6 * moony));
      const la = leftA(all),
        lb = leftB(all);
      cans[0](f, la, smooth(all, 0.8, 1.4) * (1 - smooth(all, 2.6, 3.2)) + 0.12);
      cans[1](f, lb, 0.14 + 0.5 * POURS.reduce((x, [p, q]) => x + smooth(all, p - 0.3, p) * (1 - smooth(all, q, q + 0.6)), 0));
      pour(all);
      drops.u.uClock.value = grains.u.uClock.value = all;
      drops.u.uLive.value = grains.u.uLive.value = 1;
      drops.u.uTall.value = grains.u.uTall.value = stage.tall;
      /* the flood, and how soon it is gone */
      const ran = clamp((all - T0 - 0.42) / 1.5);
      wetA.value.z = ran > 0 ? 0.04 + 1.25 * Math.pow(ran, 0.62) : -1;
      wetA.value.w = 1 - smooth(all, 4.6, 9.8);
      flowA.value = 1 - smooth(all, 3.0, 5.4);
      pool.value.set(0.62 * smooth(all, 2.5, 4.4) * (1 - smooth(all, 5.2, 11.5)), 1);
      puddle.visible = pool.value.x > 0.01;
      let soak = 0,
        wetness = 0,
        runs = 0;
      POURS.forEach(([p, q], i) => {
        if (all < p + 0.25) return;
        const k = smooth(all, p + 0.2, q + 0.3);
        soak = 0.05 + 0.17 * k + 0.02 * i;
        wetness = 1 - 0.75 * smooth(all, q + 1.0, q + 3.0);
        runs = 1 - smooth(all, q, q + 1.3);
      });
      wetB.value.z = soak || -1;
      wetB.value.w = wetness;
      flowB.value = runs;
      /* the tree */
      const g = size(all),
        w = open(all);
      grow.value = g;
      dig.value = clamp(Math.pow(g, 0.72) * 1.02);
      wood.visible = wood.userData.caster.visible = under.visible = under.userData.caster.visible = crown.mesh.visible = crown.cast.visible = g > 0.003;
      OUT.forEach(([sx, cz], i) => {
        const [far, lift] = WAY[i],
          shake = SPLIT.reduce((x, t0) => x + (all > t0 ? Math.exp(-(all - t0) * 9) * Math.sin((all - t0) * 70) : 0), 0) * 0.0016;
        parts.value[i].set(sx * far * w + shake, cz * far * w, lift * w + shake * 0.6, 0);
      });
      let gold = 0,
        wave = 0,
        burst = 0;
      POURS.forEach(([p], i) => {
        const x = all - p - 0.35;
        if (x > 0) {
          wave = x / 1.5;
          gold = (0.55 + 0.13 * i) * Math.exp(-Math.max(0, x - 0.7) / (i === 4 ? 2.2 : 0.8));
          burst = Math.exp(-Math.max(0, x - 0.4) / 0.6) * Math.min(1, x / 0.3);
        }
      });
      const last = smooth(all, FULL + 0.2, FULL + 1.6),
        done = smooth(all, FULL + 2.6, FULL + 4.2);
      const stay = 2.6 * done * (1 - day) * (1 - 0.7 * inside) * (0.85 + 0.15 * Math.sin(all * 1.1));
      pulseR.value.set(wave * 1.1, gold * mix(1.25, 0.95, day) + stay);
      pulseT.value.set(Math.max(0, wave - 0.35) * Math.max(g, 0.2) * 1.3, gold * mix(1.1, 0.75, day) + stay * 0.22);
      gust.value = 0.1 + 0.5 * burst * (0.3 + 0.7 * g) + 0.38 * last * (1 - done) + 0.05 * Math.sin(all * 0.7);
      glow.value = (1 - day) * (1 - 0.7 * inside) * (0.3 + 0.15 * gold + 1.5 * done);
      flash.value = (0.1 + 0.5 * last * (1 - done)) * mix(1.0, 0.18, day);
      bear(all, f);
      /* the quick one */
      const wilt = smooth(all, DROOP - 0.2, 12.2);
      quick(all);
      stalk.material.uniforms.uBase.value.set(mix(0.115, 0.33, wilt), mix(0.185, 0.245, wilt), mix(0.045, 0.115, wilt));
      put(seedling, at3.set(SB.x, FLOOR + 0.03, SB.z), 1.0, 0.62, 0.18, gold * mix(0.55, 0.3, day));
      shared.uGlowAt.value.set(SB.x, FLOOR + 0.02, SB.z + 0.05);
      shared.uGlowIs.value.set(1.0, 0.58, 0.18).multiplyScalar(gold * mix(0.55, 0.4, day));
      shared.uGlowAt2.value.set(0.05, 2.25, 1.35);
      shared.uGlowIs2.value.set(0.8, 0.85, 0.36).multiplyScalar((1 - day) * (1 - 0.7 * inside) * (0.05 + 0.16 * done + 0.2 * last) * Math.pow(g, 1.2));
      shared.uKey.value = 0.62;
    },
  };
}

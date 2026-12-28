/* Close the book. A sun rises out of each book; both books shut, both suns go out. One opens it again, and again.
   The other keeps it shut and builds the sun from memory: a spark, a few pieces that fall, half of it, all of it. */

import { FPS, MADE, THREE, V, ease, mix, row } from "./kit";
import { AIR, CORONA, SHARDS, SUN, SUN_VERT } from "./book-paint";
import { VERT } from "./form";
import { Cloth, Grains } from "./soft";

MADE.leather = { defines: {}, base: V(0.2, 0.05, 0.026), rough: [0.42, 0.5], bump: 0.55, grain: 210 };
MADE.leather2 = { defines: {}, base: V(0.03, 0.062, 0.115), rough: [0.42, 0.5], bump: 0.55, grain: 210 };
MADE.paper = { defines: {}, base: V(0.72, 0.62, 0.44), rough: [0.9, 0.9], bump: 0.5, grain: 260 };

/* A great book that opens and shuts: two halves that swing on the spine, and leaves that fan between them. */
const LEAVES = 5,
  ACROSS = 12;
function tome(stage, parts, pages, hide, [BW, BH, TH]) {
  const sleep = { SLEEP: "" },
    mk = (g, kind, o = {}) => stage.put(g, kind, { defines: sleep, ...o });
  const halves = [-1, 1].map((e) => [e, mk(parts.cover, hide), mk(parts.leaves, "paper")]),
    spine = mk(parts.spine, hide);
  const own = () => ({ uSkin: { value: pages } });
  const leaf = (u0, u1) => {
    const p = new THREE.PlaneGeometry(BW, BH, ACROSS, 1),
      uv = p.attributes.uv,
      tone = new Uint8Array(uv.count * 4);
    for (let i = 0; i < uv.count; i++) tone.set([(u0 + (u1 - u0) * uv.getX(i)) * 250, uv.getY(i) * 250, 0, 0], i * 4);
    p.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
    return [p, mk(p, "picture", { own: own(), casts: false })];
  };
  const lay = (p, angle, curl, off) => {
    const a = p.attributes.position,
      n = p.attributes.normal,
      R = ACROSS + 1,
      W = BW - 0.012,
      H = BH / 2 - 0.006;
    let x = 0,
      z = 0;
    for (let i = 0; i <= ACROSS; i++) {
      const t = angle + curl * (i / ACROSS - 0.35);
      if (i) {
        x += (Math.cos(t) * W) / ACROSS;
        z += (Math.sin(t) * W) / ACROSS;
      }
      for (const [k, y] of [
        [i, H],
        [i + R, -H],
      ]) {
        a.setXYZ(k, x - Math.sin(t) * off, y, z + Math.cos(t) * off);
        n.setXYZ(k, -Math.sin(t), 0, Math.cos(t));
      }
    }
    a.needsUpdate = n.needsUpdate = true;
  };
  const right = leaf(0.5, 1),
    left = leaf(0.5, 0),
    loose = Array.from({ length: LEAVES }, (_, i) => leaf(...(i % 2 ? [0.5, 1] : [0.5, 0])));
  const all = [right, left, ...loose],
    frame = new THREE.Matrix4(),
    part = new THREE.Matrix4();
  let was = 1;
  const book = { at: V(0, 0, 0), up: V(0, 1, 0), across: V(1, 0, 0), open: 1 };
  book.pose = (now, day, wake, light, dt) => {
    const [a, b, c, x, d, e, f, y, g, h, i, z, open] = now,
      th = ((90 - 78 * open) / 180) * Math.PI;
    frame.set(a, b, c, x, d, e, f, y, g, h, i, z, 0, 0, 0, 1);
    book.at.set(x, y, z);
    book.up.set(c, f, i).normalize();
    book.across.set(a, d, g).normalize();
    book.open = open;
    for (const [s, cover, block] of halves) {
      const co = Math.cos(th),
        si = Math.sin(th);
      part.set(s * co, 0, -s * si, 0, 0, 1, 0, 0, si, 0, co, 0, 0, 0, 0, 1);
      part.premultiply(frame);
      cover.material.uniforms.uMove.value.copy(part);
      block.material.uniforms.uMove.value.copy(part);
    }
    spine.material.uniforms.uMove.value.copy(part.makeTranslation(0, 0, -0.006 - TH * Math.cos(th))).premultiply(frame);
    lay(right[0], th, 0, 0.0016);
    lay(left[0], Math.PI - th, 0, -0.0016);
    /* the leaves between them come after the covers, and bend with the wind of it */
    const speed = (open - was) / Math.max(dt, 1 / 120);
    was = open;
    book.fan = (book.fan ?? 0) + (Math.max(-1, Math.min(1, speed * 0.35)) - (book.fan ?? 0)) * Math.min(1, dt * 14);
    const stir = Math.min(1, Math.abs(book.fan) * 1.6) * Math.sin(Math.PI * Math.min(1, Math.max(0, open)));
    loose.forEach(([p, m], k) => {
      const u = (k + 1) / (LEAVES + 1),
        side = u < 0.5 ? 0 : 1,
        rest = side ? Math.PI - th - 0.012 * (LEAVES - k) : th + 0.012 * (k + 1);
      const mid = th + (Math.PI - 2 * th) * u;
      lay(p, rest + (mid - rest) * stir, (side ? 1 : -1) * stir * 0.9 * Math.sign(book.fan || 1), side ? -0.002 : 0.002);
      m.visible = open > 0.02;
    });
    for (const [, m] of all) {
      m.material.uniforms.uMove.value.copy(frame);
      m.material.uniforms.uEmber.value = light * mix(1.5, 0.35, day) * wake;
    }
  };
  return book;
}

/* ---------------------------------------------------------------- the suns */
const RA = 0.19,
  RB = 0.275;
function sun(stage, geometry, R) {
  const put = Array.from({ length: SHARDS }, () => new THREE.Vector4(0, 0, 0, 1)),
    spin = Array.from({ length: SHARDS }, () => new THREE.Vector4(0, 0, 0, 1));
  const u = {
    ...stage.shared,
    uMove: { value: new THREE.Matrix4() },
    uPut: { value: put },
    uSpin: { value: spin },
    uLit: { value: 0 },
    uWhole: { value: 1 },
    uSkin: { value: null },
    uBase: { value: V(1, 1, 1) },
    uDeep: { value: V(1, 1, 1) },
    uSpec: { value: V(1, 1, 1) },
    uRough: { value: new THREE.Vector2(0.4, 0.4) },
    uBump: { value: 0 },
    uGrain: { value: 1 },
    uScale: { value: 1 },
    uEmber: { value: 0 },
    uGone: { value: 0 },
  };
  const ball = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SUN_VERT, fragmentShader: SUN, side: THREE.DoubleSide }));
  const flat = new THREE.PlaneGeometry(7, 7),
    tone = new Uint8Array(16),
    uv = flat.attributes.uv;
  for (let i = 0; i < 4; i++) tone.set([uv.getX(i) * 255, uv.getY(i) * 255, 0, 0], i * 4);
  flat.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
  const cu = { ...stage.shared, uMove: { value: new THREE.Matrix4() }, uIs: { value: V(0, 0, 0) } };
  const air = new THREE.Mesh(
    flat,
    new THREE.ShaderMaterial({
      uniforms: cu,
      vertexShader: VERT,
      fragmentShader: CORONA,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  for (const m of [ball, air]) {
    m.frustumCulled = false;
    stage.group.add(m);
  }
  air.renderOrder = 4;
  const e = new THREE.Euler(),
    q = new THREE.Quaternion(),
    one = V(1, 1, 1);
  return {
    put,
    spin,
    at: V(0, 0, 0),
    lit: 0,
    /** where it stands, how big (0 to 1), how bright, how whole, how hard it flashes */
    set(at, size, lit, whole, flash, turn) {
      this.at.copy(at);
      this.lit = lit;
      ball.visible = size > 0.004;
      air.visible = lit * whole > 0.004;
      const r = Math.max(size, 1e-4) * R;
      u.uMove.value.compose(at, q.setFromEuler(e.set(0.12, turn, 0.08)), one.setScalar(r));
      u.uLit.value = 0.35 + 0.65 * Math.min(1, lit) + 0.7 * flash;
      cu.uMove.value.compose(at, q.identity(), one.setScalar(r));
      cu.uIs.value.set(lit * Math.sqrt(whole), whole, flash);
      u.uWhole.value = ease((whole - 0.6) / 0.4);
    },
  };
}

export default async function make(stage) {
  const [ground, a, b, cover, leaves, spine, ball, run, pages] = await Promise.all([
    ...["book-ground", "book-again", "book-recall", "book-cover", "book-leaves", "book-spine", "book-sun"].map(stage.shape),
    stage.film("book-film"),
    stage.picture("book-pages.jpg"),
  ]);
  const { shared } = stage,
    [END, LOOP] = run.end.a,
    SIZE = run.size.a,
    FLOOR = SIZE[4];
  const [B_SHUT, PEEK, NO, , SPARK, TRY1, FALL, TRY2, HALF, , PUSH, WHOLE] = run.beats.a;
  const TOP = V(run.suns.a[3], run.suns.a[4], run.suns.a[5]);
  /* a bone's inside of tone holds which piece it is: it must stay a whole number */
  stage.fit(0.0, 0.02, 0.965);
  shared.uSpan.value.set(0.55, 3.02);
  const fit = shared.uFit.value,
    glows = { value: V(0, 0, 0) };
  stage.put(ground, "rock");
  const pane = new THREE.PlaneGeometry(2.07, 1.875, 32, 1),
    pos = pane.attributes.position,
    uv = pane.attributes.uv,
    tone = new Uint8Array(uv.count * 4).fill(255);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - 0.006,
      y = pos.getY(i) + 2.057;
    pos.setXYZ(i, (x - fit.x) / fit.w, (y - fit.y) / fit.w, (0.007 + (x * x) / 32 - fit.z) / fit.w);
    tone[i * 4] = uv.getX(i) * 255;
    tone[i * 4 + 1] = uv.getY(i) * 255;
  }
  pane.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
  const sa = { value: V(0, 0, 0) },
    sb = { value: V(0, 0, 0) };
  const sky = new THREE.Mesh(
    pane,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uMove: { value: new THREE.Matrix4() }, uNear: { value: 0 }, uSun: { value: V(0, 0, 1) }, uSunA: sa, uSunB: sb, uGlows: glows },
      vertexShader: VERT,
      fragmentShader: AIR,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -4;
  stage.group.add(sky);
  const who = [
    [a, run.again],
    [b, run.recall],
  ].map(([g, t]) => [stage.body(g, "bronze"), t]);
  const wrap = [
    [run.cloth_a, "scarlet"],
    [run.cloth_b, "silk"],
  ].map(([track, kind], i) => {
    const c = new Cloth(track.dims[1]);
    stage.put(c.geometry, kind, { defines: { SLEEP: "" } });
    return (f, t) => c.lay(track, f, t + i);
  });
  const parts = { cover, leaves, spine },
    books = [
      [tome(stage, parts, pages, "leather", SIZE), run.book_a],
      [tome(stage, parts, pages, "leather2", SIZE), run.book_b],
    ];
  const now = new Float32Array(13),
    A = sun(stage, ball, RA),
    B = sun(stage, ball, RB),
    spark = stage.halo(0.9),
    ember = stage.halo(0.75),
    slit = stage.halo(0.8),
    fallen = Array.from({ length: SHARDS }, (_, n) => stage.halo(n < 7 ? 0.42 : 0.34));

  /* the pieces, in the order they come back: first one broken corner of it, then the lower half, then the rest */
  const mids = Array.from({ length: SHARDS }, (_, i) => V(...run.mids.a.slice(i * 3, i * 3 + 3))),
    chance = (i, k) => {
      const x = Math.sin(i * 127.1 + k * 311.7 + 5.3) * 43758.5453;
      return x - Math.floor(x);
    };
  const near = (m) => m.x * -0.25 + m.y * -0.45 + m.z * 0.86,
    FEW = 7,
    SOME = 20;
  const first = [...mids.keys()].sort((i, j) => near(mids[j]) - near(mids[i])).slice(0, FEW);
  const rest = [...mids.keys()].filter((i) => !first.includes(i)).sort((i, j) => mids[i].y + 0.25 * chance(i, 1) - mids[j].y - 0.25 * chance(j, 1));
  const order = [...first, ...rest],
    G = 5.4,
    floor = FLOOR + 0.028;
  const come = order.map((_, n) =>
    n < FEW
      ? [TRY1 - 0.35 + n * 0.1, 0.45]
      : n < SOME
        ? [TRY2 + 0.25 + ((n - FEW) / (SOME - FEW)) * 1.25, 0.62]
        : [PUSH + 0.42 + ((n - SOME) / (SHARDS - SOME)) * 0.72, 0.46]
  );
  /* how a piece falls: down as anything falls, one bounce, a short slide */
  const drop = (n, t) => {
    const i = order[n],
      m = mids[i],
      x0 = TOP.x + m.x * RB,
      y0 = TOP.y + m.y * RB,
      z0 = TOP.z + m.z * RB,
      out = V(x0, y0, z0);
    t = Math.max(0, t - n * 0.045);
    const vx = (n - 3) * 0.115 + (chance(n, 2) - 0.5) * 0.16,
      vz = 0.1 + 0.32 * chance(n, 3),
      vy = 0.25 * chance(n, 4),
      hit = (vy + Math.sqrt(vy * vy + 2 * G * (y0 - floor))) / G;
    const up = 0.7 + 0.5 * chance(n, 5),
      again = (2 * up) / G,
      on = Math.min(t, hit),
      late = Math.max(0, t - hit),
      slide = 0.25 * (1 - Math.exp(-late * 4));
    out.x = Math.min(1.0, x0 + vx * (on + slide * 1.6));
    out.z = Math.min(1.1, z0 + vz * (on + slide));
    out.y = t < hit ? y0 + vy * t - (G * t * t) / 2 : floor + (late < again ? up * late - (G * late * late) / 2 : 0);
    return [out, hit, (on + slide) * (5 + 5 * chance(n, 6))];
  };
  const aura = Array.from({ length: SHARDS }, () => V(0, 0, 0)),
    flies = new Float32Array(SHARDS),
    HANDS = V(run.suns.a[3] + 0.01 - 0.055, FLOOR + SIZE[3] * 1.46, 0.7 + SIZE[3] * 0.45),
    tmp = V(0, 0, 0),
    c = V(0, 0, 0),
    q = new THREE.Quaternion(),
    axis = V(0, 0, 0),
    home = V(0, 0, 0),
    from = V(0, 0, 0);

  /* sparks and dust: known beforehand, all of them */
  const grains = new Grains(stage),
    rec = (t) => row(run.book_a, t * FPS, new Float32Array(13)),
    recB = (t) => row(run.book_b, t * FPS, new Float32Array(13));
  const clap = (t, get, much) => {
    const m = get(t),
      at = [m[3], m[7], m[11]],
      X = V(m[0], m[4], m[8]).normalize(),
      N = V(m[2], m[6], m[10]).normalize(),
      Y = V(m[1], m[5], m[9]).normalize();
    grains.burst(t, at, Math.round(46 * much), (t0, p, s, u) => {
      const e = s(),
        h = 0.05 + 0.09 * u(),
        v = 0.35 + 0.9 * u(),
        k = s();
      grains.add(
        t0 - 0.03 + 0.03 * u(),
        [0, 1, 2].map((w) => p[w] + Y.getComponent(w) * e * 0.085 + N.getComponent(w) * h),
        [0, 1, 2].map((w) => X.getComponent(w) * k * 0.55 + Y.getComponent(w) * e * 0.35 + N.getComponent(w) * v),
        0.35 + 0.75 * u(),
        0.006 + 0.008 * u(),
        1.1,
        3.0,
        1
      );
    });
    grains.burst(t, at, Math.round(16 * much), (t0, p, s, u) => {
      const e = s(),
        k = s();
      grains.add(
        t0,
        [0, 1, 2].map((w) => p[w] + Y.getComponent(w) * e * 0.08 + N.getComponent(w) * 0.12),
        [0, 1, 2].map((w) => X.getComponent(w) * k * 0.4 + N.getComponent(w) * (0.15 + 0.35 * u())),
        0.7 + 0.8 * u(),
        0.03 + 0.03 * u(),
        0.05,
        2.6,
        0
      );
    });
  };
  const OPENS = [...run.a_open.a],
    SHUTS = [...run.a_shut.a];
  SHUTS.forEach((t, i) => clap(t, rec, 0.8 + 0.12 * i));
  clap(B_SHUT, recB, 0.9);
  clap(NO, recB, 0.45);
  for (let h = 0; h < run.hits.dims[0]; h++) {
    const [t, x, , z, hard] = run.hits.a.slice(h * 5, h * 5 + 5);
    grains.burst(t, [x, FLOOR + 0.015, z], Math.round(30 * hard), (t0, at, s, u) => {
      const w = u() * 6.283,
        v = 0.25 + 0.7 * u();
      grains.add(
        t0 + u() * 0.04,
        [at[0] + s() * 0.07, at[1], at[2] + s() * 0.07],
        [Math.cos(w) * v, 0.08 + 0.3 * u(), Math.sin(w) * v * 0.6],
        0.7 + 0.8 * u(),
        0.035 + 0.045 * u(),
        0.02,
        3.2,
        0
      );
    });
  }
  grains.burst(SPARK, [HANDS.x, HANDS.y + 0.04, HANDS.z], 26, (t, at, s, u) => {
    const w = u() * 6.283,
      v = 0.15 + 0.35 * u();
    grains.add(t + u() * 0.12, at, [Math.cos(w) * v, Math.sin(w) * v, s() * 0.2], 0.5 + 0.6 * u(), 0.005 + 0.006 * u(), 0.5, 2.4, 1);
  });
  for (let n = 0; n < FEW; n++) {
    const [, hit] = drop(n, 0),
      [p] = drop(n, hit + n * 0.045),
      t = FALL + n * 0.045 + hit;
    grains.burst(t, [p.x, floor, p.z], 14, (t0, at, s, u) => {
      const w = u() * 6.283,
        v = 0.25 + 0.55 * u();
      grains.add(t0, at, [Math.cos(w) * v, 0.35 + 0.7 * u(), Math.sin(w) * v], 0.4 + 0.6 * u(), 0.006 + 0.007 * u(), 2.4, 1.6, 1);
    });
    grains.burst(t, [p.x, floor, p.z], 5, (t0, at, s, u) => {
      const w = u() * 6.283;
      grains.add(t0, at, [Math.cos(w) * 0.35, 0.12 * u(), Math.sin(w) * 0.25], 0.7 + 0.6 * u(), 0.03 + 0.03 * u(), 0.02, 3.0, 0);
    });
  }
  for (let n = 0; n < SHARDS; n++)
    grains.burst(come[n][0] + come[n][1], [TOP.x + mids[order[n]].x * RB, TOP.y + mids[order[n]].y * RB, TOP.z + mids[order[n]].z * RB], 5, (t, at, s, u) => {
      if (n >= FEW) grains.add(t, at, [s() * 0.35, s() * 0.35, 0.15 * u()], 0.35 + 0.4 * u(), 0.006 + 0.005 * u(), 0.9, 2.4, 1);
    });
  grains.burst(WHOLE, [TOP.x, TOP.y, TOP.z], 210, (t, at, s, u) => {
    const w = u() * 6.283,
      v = 0.5 + 1.25 * u();
    grains.add(
      t + 0.05 * u(),
      [at[0] + RB * Math.cos(w), at[1] + RB * Math.sin(w), at[2] + 0.1 * s()],
      [Math.cos(w) * v, Math.sin(w) * v + 0.1, s() * 0.7],
      0.9 + 1.8 * u(),
      0.006 + 0.009 * u(),
      0.35,
      2.0,
      1
    );
  });
  grains.done();

  /* the first one's sun: there while the book is open, gone when it shuts */
  const alive = (all, opens, shuts) => {
    let k = 0,
      born = 0;
    opens.forEach((o, i) => {
      const slow = i === 0,
        t0 = slow ? 0.5 : o + 0.02,
        d = slow ? 1.05 : 0.4;
      if (all < t0 || all > shuts[i] + 0.05) return;
      const x = Math.min(1, (all - t0) / d),
        s = 1.55;
      born = 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); /* a little past, and back */
      const y = Math.min(1, Math.max(0, (all - shuts[i] + 0.27) / 0.27));
      k = born * (1 - y * y * y);
    });
    return k;
  };
  const rise = (s, book, k, top, turn) => {
    tmp.copy(book.at).addScaledVector(book.up, 0.05);
    c.copy(top).sub(tmp).multiplyScalar(k).add(tmp);
    c.x += 0.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
    const size = Math.min(1.1, Math.max(0, k)) ** 0.8;
    s.set(c, size, Math.min(1.15, k), k > 0.01 ? 1 : 0, 0, turn);
  };
  const smooth = (x, a, b) => ease((x - a) / (b - a)),
    line = (t, keys) => {
      for (let i = 1; i < keys.length; i++)
        if (t < keys[i][0]) {
          const [a, p] = keys[i - 1],
            [b, r] = keys[i];
          return p + (r - p) * ease((t - a) / (b - a));
        }
      return keys.at(-1)[1];
    };
  const SINK = [
    [HALF - 0.05, 0],
    [14.55, -0.13],
    [15.02, -0.31],
    [16.05, -0.38],
    [16.65, -0.13],
    [WHOLE, 0.03],
    [WHOLE + 0.6, 0.015],
    [60, 0.015],
  ];
  const flare = (all) => (all < WHOLE - 0.03 ? 0 : ease((all - WHOLE + 0.03) / 0.1) * Math.exp(-Math.max(0, all - WHOLE - 0.07) / 0.55));
  let before = 0;
  return {
    long: END + 0.6,
    still: END - 0.8,
    once: true,
    wall: 0.42,
    play(t, day, all, wake) {
      const at = all <= END ? all : END + ((all - END) % LOOP),
        f = at * FPS,
        dt = Math.min(0.1, Math.max(0.004, all - before));
      before = all;
      for (const [m, track] of who) row(track, f, m.userData.bones);
      for (const w of wrap) w(f, at);
      const live = ease((wake - 0.7) / 0.3),
        flash = flare(all),
        breathe = 1 + 0.025 * Math.sin(all * 1.7) + 0.015 * Math.sin(all * 4.1);
      const ka = alive(all, OPENS, SHUTS) * live,
        kb = alive(all, [0], [B_SHUT]) * live,
        leak = smooth(all, PEEK + 0.1, PEEK + 0.4) * (1 - smooth(all, NO - 0.12, NO)) * live;
      books.forEach(([book, track], i) => {
        row(track, f, now);
        book.pose(now, day, wake, i ? Math.max(kb, leak * 0.8) : ka, dt);
      });
      const [ba, bb] = [books[0][0], books[1][0]];
      from.set(run.suns.a[0], ba.at.y * 0.4 + 1.6, run.suns.a[2]);
      rise(A, ba, ka, from, all * 0.12);
      /* the second one's: first the page's own, then made of pieces */
      const mine = all > SPARK - 0.1,
        y = line(all, SINK),
        whole = smooth(all, WHOLE - 0.08, WHOLE + 0.04);
      let light = 0;
      if (!mine) {
        for (let i = 0; i < SHARDS; i++) {
          B.put[i].set(0, 0, 0, 1);
          B.spin[i].set(0, 0, 0, 1);
        }
        from.set(TOP.x, TOP.y - 0.11, TOP.z);
        rise(B, bb, kb * (RA / RB), from, all * 0.12);
        B.set(c, Math.max(0, kb) ** 0.8 * (RA / RB), Math.min(1.15, kb), kb > 0.01 ? 1 : 0, 0, all * 0.12);
        light = kb;
      } else {
        const strain = smooth(all, HALF - 0.4, HALF) * (1 - smooth(all, PUSH, PUSH + 0.4));
        home.set(TOP.x + strain * 0.007 * Math.sin(all * 43), TOP.y + y + strain * 0.007 * Math.sin(all * 51 + 1), TOP.z);
        const turn = -0.35 + 0.1 * Math.max(0, all - WHOLE) + 0.05 * Math.sin(all * 0.9);
        const unturn = (v) => v.applyAxisAngle(axis.set(0, 1, 0), -turn);
        for (let n = 0; n < SHARDS; n++) {
          const i = order[n],
            m = mids[i],
            [t0, d] = come[n],
            P = B.put[i],
            Q = B.spin[i];
          let x = Math.min(1, Math.max(0, (all - t0) / d)),
            size = x > 0 ? Math.min(1, 0.35 + x) : 0,
            spun = 0;
          tmp.copy(m).multiplyScalar(0.9); /* where it belongs, in the sun's own measure */
          if (n < FEW && all < FALL + n * 0.045) {
            const e = 1 - Math.pow(1 - x, 3),
              loose = 0.05 + 0.05 * smooth(all, TRY1 + 0.7, FALL);
            tmp.multiplyScalar(1 + 1.6 * (1 - e) + loose * (1 + Math.sin(all * 7 + n * 1.9)));
            spun = (1 - e) * 2.5 + 0.1 * Math.sin(all * 6.1 + n * 2.3);
          } else if (n < FEW) {
            const [p, , turned] = drop(n, all - FALL),
              back = Math.min(1, Math.max(0, (all - TRY2 + 0.45 - n * 0.09) / 0.85)),
              e = back * back * (3 - 2 * back);
            size = 1;
            from.copy(p).sub(home).divideScalar(RB);
            from.y += Math.sin(Math.PI * e) * 0.35;
            unturn(from);
            tmp.lerp(from, 1 - e);
            spun = turned * (1 - e);
          } else if (x < 1) {
            const e = x * x * (2.6 - 1.6 * x),
              w = chance(n, 7) * 6.283 + (1 - e) * 2.4,
              far = (n < SOME ? 2.1 : 3.0) * (1 - e);
            from.set(Math.cos(w) * far, Math.sin(w) * far * 0.8 - (n < SOME ? 1.2 * (1 - e) : 0), 0.7 * far * (chance(n, 8) - 0.2));
            tmp.add(unturn(from));
            spun = (1 - e) * 5;
          }
          /* the last ones in: everything opens a little, and slams together */
          if (all > PUSH && all < WHOLE + 0.3) tmp.addScaledVector(m, 0.1 * smooth(all, WHOLE - 0.35, WHOLE - 0.12) * (1 - smooth(all, WHOLE - 0.1, WHOLE)));
          axis.set(chance(n, 9) - 0.5, chance(n, 10) - 0.5, chance(n, 11) - 0.5).normalize();
          q.setFromAxisAngle(axis, spun);
          Q.set(q.x, q.y, q.z, q.w);
          from
            .copy(m)
            .multiplyScalar(0.9 * size)
            .applyQuaternion(q);
          P.set(tmp.x - from.x, tmp.y - from.y, tmp.z - from.z, size);
          flies[n] = n < FEW ? 0 : Math.min(1, x * 5) * (1 - ease((x - 0.72) / 0.28));
          aura[n]
            .copy(tmp)
            .applyAxisAngle(axis.set(0, 1, 0), turn)
            .multiplyScalar(RB)
            .add(home);
          if (size > 0) light += ((n < FEW && all > FALL ? mix(0.35, 1, smooth(all, TRY2 - 0.3, TRY2 + 0.5)) : 1) * x) / SHARDS;
        }
        const cold = smooth(all, FALL + 0.4, FALL + 1.6) * (1 - smooth(all, TRY2 - 0.5, TRY2 + 0.4));
        B.set(home, 1 + 0.05 * flash, (0.45 + 0.75 * light) * (1 - 0.62 * cold) * breathe, smooth(all, TRY2 + 0.4, HALF) * 0.45 + 0.65 * whole, flash, turn);
      }
      /* the spark: found between the hands, carried up; it is what the pieces gather round */
      const born =
          smooth(all, SPARK - 0.05, SPARK + 0.15) * (1 - smooth(all, FALL + 0.1, FALL + 0.5)) +
          smooth(all, TRY2 - 0.7, TRY2 - 0.3) * (1 - smooth(all, HALF - 0.6, HALF)),
        lift = all < FALL + 0.6 ? smooth(all, SPARK + 0.75, TRY1) : smooth(all, TRY2 - 0.5, TRY2 + 0.1);
      from.set(HANDS.x, all < FALL + 0.6 ? HANDS.y : 1.05, HANDS.z).lerp(home.set(TOP.x, TOP.y + y, TOP.z), lift);
      const tick = 0.8 + 0.2 * Math.sin(all * 23) * Math.sin(all * 9.1);
      const glow = (m, p, r, g, b_, k) => {
        m.position.set(p.x * fit.w + fit.x, p.y * fit.w + fit.y, p.z * fit.w + fit.z);
        m.material.uniforms.uHalo.value.set(r, g, b_).multiplyScalar(k);
      };
      glow(spark, from, 1.0, 0.64, 0.05, born * tick * live * mix(1.5, 0.9, day));
      /* by day each loose piece stands in a little light of its own */
      const loose = mine ? smooth(all, TRY1, TRY1 + 0.6) * (1 - smooth(all, TRY2 + 0.3, HALF)) * live * day : 0;
      fallen.forEach((m, n) => glow(m, aura[n], 1.0, 0.74, 0.34, n < FEW ? loose * 0.26 : mine ? flies[n] * 0.42 * live * day : 0));
      glow(slit, tmp.copy(bb.at).addScaledVector(bb.up, 0.06), 1.0, 0.6, 0.05, leak * mix(0.8, 0.5, day));
      /* above the first one, who tries it once without the book: a breath of light, and that is all that ever comes */
      const faint = smooth(all, 14.45, 14.75) * (0.55 + 0.45 * Math.exp(-Math.max(0, all - 14.8) / 0.5)) * (0.75 + 0.25 * Math.sin(all * 2.3));
      tmp.set(run.suns.a[0] - 0.01, 2.06 + 0.012 * Math.sin(all * 0.9), run.suns.a[2]);
      if (faint > 0.01) A.set(tmp, 0.26 * Math.sqrt(faint) * live, 0.5 + 0.3 * faint, 0.0, 0, all * 0.2);
      glow(ember, tmp, 0.85, 0.46, 0.05, faint * live * mix(0.8, 0.95, day));
      /* their light on everything */
      const sparkle = born * tick * 0.16 * live,
        strongB =
          Math.max(light * (mine ? 1.55 : 1.0) * (mine ? 0.35 + 0.65 * whole + 0.35 * smooth(all, TRY2, HALF) : 1), sparkle * 1.2, leak * 0.25) * breathe +
          1.5 * flash;
      shared.uGlowAt.value.copy(ka > 0.002 ? A.at : ba.at);
      shared.uGlowIs.value.set(1.0, 0.6, 0.24).multiplyScalar(Math.max(0, ka) * wake * mix(5.0, 5.2, day));
      shared.uGlowAt2.value.copy(
        mine ? ((light > 0.02 && all < FALL + 0.2) || all > TRY2 + 0.4 ? B.at : from) : leak > 0.01 ? tmp.copy(bb.at).addScaledVector(bb.up, 0.12) : B.at
      );
      shared.uGlowIs2.value.set(1.0, 0.62, 0.26).multiplyScalar(strongB * wake * mix(3.4, 4.4 - 2.6 * loose, day));
      shared.uKey.value = mix(1, 0.34, wake);
      sa.value.set(A.at.x * fit.w + fit.x, A.at.y * fit.w + fit.y, 0);
      sb.value.set(shared.uGlowAt2.value.x * fit.w + fit.x, shared.uGlowAt2.value.y * fit.w + fit.y, 0);
      glows.value.set(Math.max(0, ka) * 0.62, Math.min(1.25, strongB * 0.62), flash);
      grains.u.uClock.value = all;
      grains.u.uLive.value = live;
      grains.u.uTall.value = stage.tall;
    },
  };
}

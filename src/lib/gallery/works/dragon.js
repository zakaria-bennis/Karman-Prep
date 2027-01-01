/* The knight and the dragon. One spars with a small wooden dragon, is knocked flat, and gets better each time. The other
   goes over the same pages with a marker until all of it is yellow. All that while a dragon circles far off in the painted sky. Then it turns,
   flies out of the picture, lands between them, and fights them both.
   Its moves are the same three. */

import { FPS, MADE, THREE, V, clamp, mix, row, smooth } from "./kit";
import { VERT } from "./form";
import { VALE } from "./dragon-paint";
import { Fire } from "./fire";
import { Cloth, Grains } from "./soft";

MADE.drake = { defines: { BRONZE: "", SCALES: "" }, base: V(0.15, 0.158, 0.092), deep: V(0.026, 0.032, 0.022), rough: [0.36, 0.6], bump: 0.2, grain: 70 };
MADE.wing = { defines: { THIN: "" }, base: V(0.112, 0.04, 0.027), deep: V(0.04, 0.037, 0.026), rough: [0.46, 0.58], bump: 0.16, grain: 48 };
MADE.oak = { defines: { WOOD: "" }, base: V(0.84, 0.72, 0.62), rough: [0.5, 0.6], bump: 0.1, grain: 60 };
/* the same steel: one suit has been hit, one never */
MADE.steel = { defines: { BRONZE: "", STEEL: "" }, base: V(0.46, 0.43, 0.39), deep: V(0.115, 0.1, 0.085), rough: [0.36, 0.58], bump: 0.22, grain: 75 };
MADE.bright = { defines: { GOLD: "", MIRROR: "" }, base: V(0.95, 0.93, 0.89), deep: V(0.5, 0.46, 0.41), rough: [0.11, 0.25], bump: 0, grain: 30 };
MADE.wool = { defines: { CLOTH: "" }, base: V(0.42, 0.04, 0.026), rough: [0.92, 0.95], bump: 0.5, grain: 160 };
MADE.velvet = { defines: { CLOTH: "" }, base: V(0.036, 0.075, 0.26), rough: [0.8, 0.85], bump: 0.2, grain: 160 };
MADE.tome = { defines: { TOME: "" }, base: V(0.2, 0.045, 0.028), rough: [0.5, 0.9], bump: 0.12, grain: 90 };
MADE.marker = { defines: { PEN: "" }, base: V(1.0, 0.78, 0.01), deep: V(0.03, 0.03, 0.035), rough: [0.25, 0.4], bump: 0, grain: 60 };

export default async function make(stage) {
  const [rock, scales, skin, oakS, oakW, a, aWorn, b, bWorn, plateA, plateB, shieldA, tome, sword, marker, run] = await Promise.all([
    ...[
      "knight-rock",
      "dragon",
      "dragon-wings",
      "toy",
      "toy-wings",
      "knight-a",
      "knight-a-worn",
      "knight-b",
      "knight-b-worn",
      "plate-a",
      "plate-b",
      "shield-a",
      "tome",
      "sword",
      "marker",
    ].map(stage.shape),
    stage.film("knight-film"),
  ]);
  const { shared } = stage,
    [END, LOOP] = run.end.a,
    [, FLOOR] = run.size.a;
  const JOINTS = run.great.dims[1],
    [TURNS, , OUT, OVER, ROAR, BURN0, BURN1, BITE2, TAIL2, FIRE0, FIRE1, BOW2] = run.beats.a,
    [, B2, B3, T2, T3, P0, P1] = run.first.a,
    LANDS = OVER - 0.42;
  const m12 = (track, t, q = new Float32Array(12)) => row(track, t * FPS, q),
    on = (q, x, y, z) => V(q[0] * x + q[1] * y + q[2] * z + q[3], q[4] * x + q[5] * y + q[6] * z + q[7], q[8] * x + q[9] * y + q[10] * z + q[11]);
  const way = (q, x, y, z) => V(q[0] * x + q[1] * y + q[2] * z, q[4] * x + q[5] * y + q[6] * z, q[8] * x + q[9] * y + q[10] * z).normalize();

  stage.put(rock, "rock");
  /* ---- the great one: far off in the painting first, and then in the hall */
  const eyes = { value: new THREE.Vector4(1, 0, 0.16, 6.5) },
    storm = { value: 0 },
    painter = { value: V(...run.eye0.a) };
  const great = [
    stage.body(scales, "drake", { uEyes: eyes, uStorm: storm, uPainter: painter }, JOINTS, { THROUGH: "", EYES: "" }),
    stage.body(skin, "wing", { uStorm: storm, uPainter: painter }, JOINTS, { THROUGH: "", CARRIES: "" }),
  ];
  const toy = [stage.body(oakS, "oak", {}, JOINTS), stage.body(oakW, "oak", {}, JOINTS, { CARRIES: "" })];

  /* ---- the two of them */
  const spark = { uSpark: { value: V(0, 2, 1) }, uSparkIs: { value: V(0, 0, 0) } },
    coal = { uChar: { value: new THREE.Vector2(0, 0) } },
    his = { ...spark, ...coal },
    CHAR = { CHAR: "" };
  const who = [
    stage.person(
      [
        [a, "bronze"],
        [aWorn, "bronze"],
        [plateA, "steel"],
      ],
      run.trained,
      run.soft_a
    ),
    stage.person(
      [
        [b, "bronze", coal, CHAR],
        [bWorn, "bronze", coal, CHAR],
        [plateB, "bright", his, CHAR],
      ],
      run.reader,
      run.soft_b
    ),
  ];
  const marks = { value: 0 };
  const held = [
    [shieldA, "steel", run.shield_a],
    [sword, "steel", run.sword],
    [tome, "tome", run.tome, { ...coal, uMarks: marks }],
    [marker, "marker", run.marker, coal],
  ].map(([g, k, t, own]) => [stage.put(g, k, { own: own ?? {}, defines: own ? CHAR : {} }), t]);
  const capes = [
    [run.cloth_a, "wool"],
    [run.cloth_b, "velvet"],
  ].map(([track, k], i) => {
    const c = new Cloth(track.dims[1]);
    stage.put(c.geometry, k, { own: i ? coal : {}, defines: i ? CHAR : {} });
    return (f, t) => c.lay(track, f, t + i);
  });

  /* ---- the painting */
  const pane = stage.pane();
  const burn = { value: 0 },
    orb = { value: V(-0.6, 2.4, 0) };
  const sky = new THREE.Mesh(
    pane,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uMove: { value: new THREE.Matrix4() }, uNear: { value: 0 }, uSun: { value: V(0, 0, 1) }, uStorm: storm, uBurn: burn, uOrb: orb },
      vertexShader: VERT,
      fragmentShader: VALE,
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

  /* ---- fire */
  const fire = new Fire(stage),
    u = () => fire.chance(),
    s = () => u() * 2 - 1;
  const MOUTH = [0, -0.03, 0.4];
  /* at the one it parts on the shield; round the other it closes */
  const breathe = (from, to_, held_, y, round) => {
    for (let t = from; t < to_; t += 1 / 430) {
      const q = m12(run.head, t),
        o = on(q, ...MOUTH),
        h = m12(held_, t),
        c = on(h, 0, y, 0.07),
        n = c
          .clone()
          .sub(o)
          .normalize()
          .multiplyScalar(-1)
          .lerp(way(h, 0, 0, 1), round ? 0.3 : 1)
          .normalize();
      const full = Math.min(1, (t - from) / 0.18, (to_ - t) / 0.35);
      if (u() > full) continue;
      const aim = c.clone().sub(o),
        v = 3.4 + 0.8 * u();
      aim
        .normalize()
        .add(V(s(), s() + 0.05, s()).multiplyScalar((round ? 0.2 : 0.13) * Math.sqrt(u())))
        .normalize();
      const hit = Math.max(0.05, c.clone().addScaledVector(n, 0.05).sub(o).dot(n) / Math.min(-0.2, aim.dot(n))),
        at = o.clone().addScaledVector(aim, hit),
        off = at.clone().sub(c),
        wide = off.length();
      let to;
      if (wide < 0.17 || round) {
        /* the shield: out to every side of it, and a little back; or on, all round him */
        off.addScaledVector(n, -off.dot(n));
        if (off.lengthSq() < 1e-6) off.set(s(), u(), s());
        to = off
          .normalize()
          .multiplyScalar(round ? 0.8 + 0.7 * u() : 1.7 + 1.1 * u())
          .addScaledVector(n, round ? -0.5 - 1.1 * u() : 0.1 + 0.35 * u())
          .add(V(s() * 0.3, 0.15 + 0.3 * u(), s() * 0.3));
      } else
        to = aim
          .clone()
          .multiplyScalar(1.5)
          .add(V(s() * 0.4, 0.2 + 0.3 * u(), s() * 0.4));
      fire.list.push([
        t,
        o.x + s() * 0.01,
        o.y + s() * 0.01,
        o.z + s() * 0.01,
        ...aim.multiplyScalar(v).toArray(),
        hit / v,
        ...to.toArray(),
        hit / v + 0.34 + 0.55 * u() * u(),
        0.062 + 0.05 * u(),
        u(),
        0.8 + 0.25 * u(),
        u() * 6.283,
      ]);
    }
  };
  breathe(BURN0, BURN1, run.tome, 0.05, true);
  breathe(FIRE0, FIRE1, run.shield_a, 0.07, false);
  /* he smokes for a good while */
  const some = (t, k, x, y, z) => {
    const q = new Float32Array(run.reader.row);
    row(run.reader, t * FPS, q);
    return on(q.subarray(k * 12, k * 12 + 12), x, y, z);
  };
  for (let t = BURN1 - 0.1; t < END - 1.5; t += 1 / (26 * Math.exp(-(t - BURN1) / 4.5) + 3)) {
    const k = [3, 3, 1, 0][Math.floor(u() * 4)],
      p = some(t, k, 0, 0, 0);
    fire.list.push([
      t,
      p.x + s() * 0.05,
      p.y + 0.06 + 0.06 * u(),
      p.z + s() * 0.05,
      0,
      0.14 + 0.1 * u(),
      0,
      0.3,
      s() * 0.05,
      0.02,
      s() * 0.04,
      1.5 + 0.9 * u(),
      0.05 + 0.045 * u(),
      u(),
      0,
      u() * 6.283,
    ]);
  }
  fire.done();

  /* ---- dust, chips, sparks */
  const grains = new Grains(stage),
    g = () => grains.chance(),
    z = () => g() * 2 - 1;
  for (let h = 0; h < run.hits.dims[0]; h++) {
    const [t, x, , y, hard] = run.hits.a.slice(h * 5, h * 5 + 5);
    for (let i = 0; i < 46 * hard; i++) {
      const w = g() * 6.283,
        v = 0.25 + 0.75 * g();
      grains.add(
        t + g() * 0.04,
        [x + z() * 0.1, FLOOR + 0.015, y + z() * 0.06],
        [Math.cos(w) * v, 0.08 + 0.35 * g(), Math.sin(w) * v * 0.6],
        0.6 + 0.9 * g(),
        0.032 + 0.05 * g(),
        0.02,
        3.2,
        0
      );
    }
  }
  /* it comes out of the picture, and the mist of the valley comes with it */
  const N = run.spine.row / 3,
    back = new Float32Array(N * 3);
  const body_ = (t, i) => {
    row(run.spine, t * FPS, back);
    return [back[i * 3], back[i * 3 + 1], back[i * 3 + 2]];
  };
  for (let i = 0; i < 420; i++) {
    const t = OUT - 0.1 + 1.1 * g(),
      p = body_(t, Math.floor(g() * N)),
      a = g() * 6.283,
      w = 0.1 + 0.35 * g();
    if (p[2] < -0.5 || p[2] > 0.5) continue;
    grains.add(
      t,
      [p[0] + Math.cos(a) * w, p[1] + Math.sin(a) * w * 0.8, 0.1],
      [Math.cos(a) * 0.35, Math.sin(a) * 0.3, 0.7 + 1.3 * g()],
      0.9 + 1.0 * g(),
      0.05 + 0.08 * g(),
      0.02,
      2.2,
      0
    );
  }
  /* its wings press the air down, and the dust runs from under it */
  for (let t0 = OUT + 0.6; t0 < LANDS; t0 += 0.3)
    for (let i = 0; i < 34; i++) {
      const w = g() * 6.283,
        d = 0.15 + 0.5 * g(),
        v = 0.7 + 0.8 * g();
      grains.add(
        t0 + 0.25 * g(),
        [Math.cos(w) * d * 1.4, FLOOR + 0.02, 0.74 + Math.sin(w) * d * 0.6],
        [Math.cos(w) * v, 0.06 + 0.22 * g(), Math.sin(w) * v * 0.7],
        0.6 + 0.8 * g(),
        0.03 + 0.045 * g(),
        0.02,
        2.6,
        0
      );
    }
  /* and it lands */
  for (let i = 0; i < 130; i++) {
    const w = g() * 6.283,
      v = 0.5 + 0.9 * g();
    grains.add(
      LANDS + 0.06 * g(),
      [0.18 + Math.cos(w) * 0.12, FLOOR + 0.02, 0.66 + Math.sin(w) * 0.2],
      [Math.cos(w) * v, 0.1 + 0.4 * g(), Math.sin(w) * v * 0.7],
      0.7 + 0.9 * g(),
      0.03 + 0.05 * g(),
      0.02,
      2.8,
      0
    );
  }
  /* embers off the one who only read */
  for (let i = 0; i < 170; i++) {
    const t = BURN0 + 0.4 + 3.2 * g() * g(),
      p = some(t, [0, 1, 1, 3][i % 4], 0, 0, 0);
    grains.add(
      t,
      [p.x + z() * 0.1, p.y + z() * 0.1, p.z + z() * 0.1],
      [z() * 0.25, 0.35 + 0.6 * g(), z() * 0.25],
      0.8 + 1.1 * g(),
      0.005 + 0.007 * g(),
      -0.12,
      1.3,
      1
    );
  }
  /* the roar */
  for (let i = 0; i < 100; i++) {
    const t = ROAR + 0.65 * g(),
      q = m12(run.head, t),
      o = on(q, ...MOUTH),
      d = way(q, z() * 0.45, -0.05 + z() * 0.4, 1);
    grains.add(t, o.toArray(), d.multiplyScalar(2.2 + 1.4 * g()).toArray(), 0.5 + 0.5 * g(), 0.03 + 0.04 * g(), 0.02, 2.2, 0);
  }
  /* it blows sawdust, the small one: it can do no better */
  for (let i = 0; i < 330; i++) {
    const t = P0 + (P1 - P0) * g(),
      q = m12(run.head_w, t),
      o = on(q, 0, -0.03, 0.42),
      c = on(m12(run.shield_a, t), 0, 0.07, 0.06),
      d = c
        .sub(o)
        .normalize()
        .add(V(z(), z(), z()).multiplyScalar(0.2));
    grains.add(
      t,
      o.toArray(),
      d.multiplyScalar(1.6 + 1.0 * g()).toArray(),
      0.5 + 0.9 * g(),
      i % 3 ? 0.03 + 0.035 * g() : 0.006 + 0.006 * g(),
      0.25,
      3.0,
      i % 3 ? 0 : 1
    );
  }
  /* teeth on steel; wood on steel; the tail along the ground */
  const ring = (t, n, what, hard) => {
    const c = on(m12(run.shield_a, t), 0.02, 0.09, 0.08),
      f = way(m12(run.shield_a, t), 0, 0, 1);
    for (let i = 0; i < n; i++)
      grains.add(
        t + 0.05 * g(),
        c.toArray(),
        [f.x * 0.5 + z() * hard, f.y * 0.5 + z() * hard + 0.2, f.z * 0.5 + z() * hard],
        0.35 + 0.6 * g(),
        what ? 0.005 + 0.007 * g() : 0.02 + 0.03 * g(),
        what ? 2.6 : 0.3,
        1.2,
        what
      );
  };
  ring(BITE2 + 0.02, 80, 1, 1.5);
  ring(BITE2 + 0.02, 24, 0, 0.7);
  for (const t of [B2, B3]) ring(t + 0.02, 16, 0, 0.6);
  for (let i = 0; i < 150; i++) {
    const x = g(),
      t = TAIL2 - 0.22 + 0.44 * x;
    grains.add(
      t,
      [0.35 - 1.45 * x + z() * 0.1, FLOOR + 0.02, 0.86 + 0.25 * x + z() * 0.08],
      [-0.9 - 0.6 * g(), 0.1 + 0.4 * g(), 0.15 + 0.5 * z()],
      0.7 + 0.9 * g(),
      0.035 + 0.05 * g(),
      0.02,
      2.8,
      0
    );
  }
  for (const t0 of [T2, T3])
    for (let i = 0; i < 40; i++) {
      const w = g() * 6.283;
      grains.add(
        t0 + 0.3 * z(),
        [0.0 + Math.cos(w) * 0.4, FLOOR + 0.015, 0.74 + Math.sin(w) * 0.3],
        [-Math.sin(w) * 0.7, 0.05 + 0.2 * g(), Math.cos(w) * 0.5],
        0.5 + 0.6 * g(),
        0.024 + 0.03 * g(),
        0.02,
        3.2,
        0
      );
    }
  grains.done();

  const lamps = [stage.halo(0.3), stage.halo(0.3)],
    blaze = stage.halo(1.9),
    at = V(0, 0, 0),
    q = new Float32Array(12),
    one = new Float32Array(1),
    h = new Float32Array(12);
  return {
    long: END + 0.6,
    still: END - 0.6,
    once: true,
    wall: 0.8,
    play(t, day, all) {
      const now = all <= END ? all : END + ((all - END) % LOOP),
        f = now * FPS;
      for (const m of great) row(run.great, f, m.userData.bones);
      for (const m of toy) row(run.small, f, m.userData.bones);
      for (const w of who) w(f);
      for (const [m, track] of held) {
        row(track, f, q);
        m.material.uniforms.uMove.value.set(...q, 0, 0, 0, 1);
      }
      for (const lay of capes) lay(f, all);
      grains.u.uClock.value = fire.u.uClock.value = all;
      grains.u.uLive.value = fire.u.uLive.value = 1;
      grains.u.uTall.value = fire.u.uTall.value = stage.tall;
      fire.mesh.visible = all > BURN0;
      /* its eyes: a blink now and then, wide when it roars, soft in the end */
      const blink = [18.75, 23.35, 31.0].reduce((x, b0) => x * (1 - smooth(all, b0, b0 + 0.08) * (1 - smooth(all, b0 + 0.11, b0 + 0.22))), 1),
        rest = smooth(all, BOW2 + 0.2, BOW2 + 1.3);
      const open = 0.95 * blink * (1 - 0.42 * rest),
        hot = 1 + 0.7 * smooth(all, ROAR - 0.1, ROAR) * (1 - smooth(all, ROAR + 0.2, ROAR + 1.0)),
        out_ = smooth(all, OUT, OUT + 0.3);
      eyes.value.x = open;
      eyes.value.y = mix(3.2, 1.7, day) * hot;
      eyes.value.z = mix(0.1, 0.3, rest);
      row(run.head, f, q);
      [-1, 1].forEach((x, i) => {
        const e = on(q, x * 0.0735, 0.076, 0.18),
          n = way(q, x, 0.12, 0.35),
          see = clamp(n.dot(at.copy(shared.uEyeAt.value).sub(e).normalize()) * 2.2);
        lamps[i].position.copy(e.addScaledVector(n, 0.05));
        lamps[i].material.uniforms.uHalo.value.set(1.0, 0.42, 0.06).multiplyScalar(open * out_ * see * hot * mix(0.75, 0.16, day));
      });
      spark.uSpark.value.copy(on(q, 0, 0.076, 0.21));
      /* what burns */
      const first = all < BURN1 + 0.5,
        A0 = first ? BURN0 : FIRE0,
        A1 = first ? BURN1 : FIRE1,
        flame = smooth(all, A0, A0 + 0.2) * (1 - smooth(all, A1 - 0.05, A1 + 0.35)),
        flick = 0.86 + 0.14 * Math.sin(all * 31) * Math.sin(all * 17.3 + 1);
      spark.uSparkIs.value
        .set(1.0, 0.48, 0.1)
        .multiplyScalar(open * out_ * 7 * hot)
        .add(at.set(3.5, 1.5, 0.3).multiplyScalar(flame * flick));
      row(first ? run.tome : run.shield_a, f, h);
      marks.value = row(run.marks, f, one)[0];
      /* and what the fire leaves of him */
      coal.uChar.value.set(
        smooth(all, BURN0 + 0.25, BURN1 + 0.1),
        smooth(all, BURN0 + 0.3, BURN0 + 0.7) * (0.12 + 0.88 * Math.exp(-Math.max(0, all - BURN1) / 1.7)) * (1 - smooth(all, BURN1 + 6, BURN1 + 10))
      );
      const mouth = on(q, ...MOUTH),
        c = on(h, 0, 0.07, 0.1),
        mid = mouth.clone().lerp(c, 0.62);
      blaze.position.copy(mid);
      blaze.position.z += 0.05;
      blaze.material.uniforms.uHalo.value.set(1.0, 0.36, 0.07).multiplyScalar(flame * flick * mix(0.62, 0.2, day));
      shared.uGlowAt.value.copy(mid);
      shared.uGlowAt.value.z += 0.12;
      shared.uGlowIs.value.set(1.0, 0.42, 0.1).multiplyScalar(flame * flick * mix(4.4, 1.7, day));
      /* the weather */
      const dark = smooth(all, TURNS + 0.6, OUT + 0.6) * (1 - smooth(all, FIRE1 + 0.6, BOW2 + 1.2));
      storm.value = dark;
      burn.value = flame * flick * (1 - 0.6 * day) * (first ? 0.4 : 1);
      const clear_ = 1 - 0.8 * dark,
        won = smooth(all, BOW2 - 0.6, BOW2 + 1.4);
      shared.uPaneAt.value.copy(orb.value).setZ(0.02);
      shared.uPaneSun.value.set(mix(0.5, 1.0, day), mix(0.68, 0.74, day), mix(1.0, 0.44, day)).multiplyScalar(mix(0.42, 3.2, day) * clear_ * (1 + 0.35 * won));
      shared.uPaneSky.value.set(mix(0.1, 1.0, day), mix(0.15, 0.8, day), mix(0.27, 0.58, day)).multiplyScalar(mix(0.9, 1.15, day) * clear_);
      shared.uKey.value = 0.7 * mix(1, 0.55, Math.max(0.6 * dark, flame) * (1 - day));
    },
  };
}

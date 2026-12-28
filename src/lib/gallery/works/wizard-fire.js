/* Every flame of the wizards: thrown, fed, put out, and the hat that smokes on. */
import { FPS, TAU, THREE, V, clamp, row, smooth } from "./kit";
import { Fire } from "./fire";
import { FLAME_FRAG, FLAME_VERT } from "./wizard-paint";

export function flamesOf({ stage, run, END, LOOP, FLOOR, SMALL, SHOTS, HE, SHE, TA, TB, HANDS, m12, palm, arcs, beats }) {
  const { shared } = stage;
  const { FIRE1, FIRE2, WATER2, MELT0, MELT1, BLAZE, MORE0, MORE1, POUR0, POUR1, FOG, F1, F2, F3, S1, S2 } = beats;
  /* ---- fire */
  const fire = new Fire(stage),
    u = () => fire.chance(),
    s = () => u() * 2 - 1;
  const jet = (track, t0, t1, aim, rate, big = 1, up = 1) => {
    for (let t = t0; t < t1; t += 1 / rate) {
      const o = palm(track, t),
        full = Math.min(1, (t - t0) / 0.06 + 0.3, (t1 - t) / 0.1);
      if (u() > full) continue;
      const to = aim(t)
          .clone()
          .add(V(s() * 0.05, s() * 0.09, s() * 0.05)),
        d = to.sub(o),
        far = d.length(),
        v = 2.7 + 0.9 * u();
      d.normalize();
      const w = u() * TAU,
        out = V(d.x * 0.25 + Math.cos(w) * 0.55, (0.25 + 0.75 * u()) * up, d.z * 0.25 + Math.sin(w) * 0.45);
      fire.list.push([
        t,
        o.x + s() * 0.012,
        o.y + s() * 0.012,
        o.z + s() * 0.012,
        ...d.multiplyScalar(v).toArray(),
        far / v,
        ...out.toArray(),
        far / v + 0.2 + 0.42 * u() * u(),
        (0.046 + 0.036 * u()) * big,
        u(),
        0.85 + 0.25 * u(),
        u() * TAU,
      ]);
    }
  };
  /* flames that stand on the ground: much(t) how many, tall(t) how high */
  const blaze = (t0, t1, rate, spot, tall) => {
    for (let t = t0; t < t1; t += 1 / rate) {
      const h = tall(t);
      if (h <= 0.02 || u() > Math.min(1, 0.35 + h)) continue;
      const p = spot(t);
      if (!p) continue;
      fire.list.push([
        t,
        p.x,
        FLOOR + 0.01,
        p.z,
        s() * 0.05,
        0.3 * h + 0.1,
        s() * 0.05,
        0.08,
        s() * 0.16,
        (0.75 + 0.65 * u()) * h,
        s() * 0.14,
        0.32 + 0.42 * u() * (0.6 + 0.5 * h),
        (0.075 + 0.06 * u()) * (0.55 + 0.45 * h),
        u(),
        0.46 + 0.3 * u(),
        u() * TAU,
      ]);
    }
  };
  const chest = (p, h) => () => V(p.x, FLOOR + h, p.z);
  SHOTS.forEach((t, i) => {
    const both = i === SHOTS.length - 1;
    for (const k of both ? [0, 1] : [i % 2]) jet(HANDS[k], t - 0.02, t + 0.26, chest(TA, 0.17), both ? 260 : 380, 0.9 + 0.04 * i);
  });
  jet(HANDS[2], FIRE1 - 0.02, FIRE1 + 0.42, chest(TB, 0.17), 380);
  jet(HANDS[2], FIRE2 - 0.02, FIRE2 + 0.26, chest(TB, 0.12), 380);
  /* the flames he is given: they double when he feeds them, and shrink under the water */
  const POT = 4.45,
    small_ = (t) => smooth(t, POT, POT + 0.35) * (0.62 + 0.75 * smooth(t, FIRE2 + 0.16, FIRE2 + 0.45)) * (1 - smooth(t, WATER2 + 0.42, WATER2 + 0.95));
  blaze(
    POT,
    WATER2 + 1.0,
    60,
    () => {
      const w = u() * TAU,
        r = 0.1 * Math.sqrt(u());
      return V(TB.x + Math.cos(w) * r, 0, TB.z + Math.sin(w) * r);
    },
    small_
  );
  /* the wild ice: both do the same */
  for (const [k, t1] of [
    [0, MELT1],
    [1, MELT1],
    [2, MELT1 + 0.06],
    [3, MELT1 + 0.06],
  ]) {
    const me = k < 2 ? 0 : 1,
      arc = arcs[me],
      sweep = (t) => {
        const i = clamp((0.5 + 0.45 * Math.sin((t - MELT0) * 4.6 + k)) * 14, 0, 14),
          p = arc[Math.round(i)];
        return V(p.x, FLOOR + 0.25 + 0.32 * p.u, p.z);
      };
    jet(HANDS[k], t1 - (MELT1 - MELT0) - 0.02, t1, sweep, 330, 1.15);
  }
  /* the wild fire. The one feeds it. For the other it goes out where the water has been */
  const onArc = (k, wide = 0.05) => {
    const p = arcs[k][Math.floor(u() * 15)],
      me = k ? SHE : HE;
    return V(p.x + s() * wide + (p.x - me.x) * 0.1, 0, clamp(p.z + s() * wide, 0.2, 1.15));
  };
  const fed = (t) =>
    smooth(t, BLAZE, BLAZE + 0.6) *
    (0.72 + 1.05 * smooth(t, MORE0 + 0.35, MORE1 - 0.1) - 0.6 * smooth(t, MORE1 + 1.0, FOG)) *
    (1 - smooth(t, FOG - 0.1, FOG + 0.75));
  const doused = (t) => smooth(t, BLAZE, BLAZE + 0.6) * 0.72 * (1 - smooth(t, POUR0 + 0.55, POUR1 - 0.1));
  blaze(BLAZE, FOG + 0.8, SMALL ? 80 : 120, (t) => onArc(0, 0.05 + 0.05 * smooth(t, MORE0, MORE1)), fed);
  blaze(BLAZE, POUR1, SMALL ? 60 : 90, () => onArc(1), doused);
  for (const k of [0, 1])
    jet(
      HANDS[k],
      MORE0 - 0.02,
      MORE1 - 0.12,
      (t) => {
        const p = arcs[0][Math.round(clamp((0.5 + 0.4 * Math.sin((t - MORE0) * 6 + k * 2)) * 14, 0, 14))];
        return V(p.x, FLOOR + 0.16, p.z);
      },
      330,
      1.2
    );
  /* fire into fog: it goes nowhere */
  const into = (track, t0, long) => {
    const q = m12(track, t0 + 0.05),
      o = palm(track, t0 + 0.05),
      d = V(-q[2], -q[6] * 0.3, -q[10]).normalize();
    jet(track, t0 - 0.02, t0 + long, () => o.clone().addScaledVector(d, 0.52), 340, 1.05, 0.4);
  };
  into(HANDS[0], F1, 0.26);
  into(HANDS[1], F2, 0.26);
  into(HANDS[0], F3, 0.3);
  into(HANDS[1], F3, 0.3);
  /* and then there is none left: one weak lick, a puff of smoke */
  jet(HANDS[0], S1, S1 + 0.1, (t) => palm(HANDS[0], t).add(V(-0.14, 0.02, 0.07)), 170, 0.5, 0.3);
  const smoke = (t, p, up, big, life) =>
    fire.list.push([t, p.x + s() * 0.012, p.y + s() * 0.012, p.z + s() * 0.012, 0, up, 0, 0.3, s() * 0.04, 0.02, s() * 0.04, life, big, u(), 0, u() * TAU]);
  for (let i = 0; i < 16; i++) smoke(S1 + 0.08 + 0.3 * u(), palm(HANDS[0], S1 + 0.15), 0.12 + 0.1 * u(), 0.05 + 0.03 * u(), 1.2 + 0.6 * u());
  for (let i = 0; i < 26; i++) smoke(S2 + 0.02 + 0.4 * u(), palm(HANDS[1], S2 + 0.1), 0.12 + 0.12 * u(), 0.06 + 0.04 * u(), 1.4 + 0.8 * u());
  /* his hat burns for a moment, and smokes for a long time */
  const hatAt = (track, t, q = new Float32Array(3)) => {
    row(track, (t <= END ? t : END + ((t - END) % LOOP)) * FPS, q);
    return V(...q);
  };
  for (let t = MORE1 + 0.1; t < MORE1 + 2.2; t += 1 / 80) {
    const p = hatAt(run.tip_a, t);
    fire.list.push([
      t,
      p.x + s() * 0.02,
      p.y + s() * 0.02,
      p.z + s() * 0.02,
      0,
      0.12,
      0,
      0.05,
      s() * 0.05,
      0.42,
      s() * 0.05,
      0.24 + 0.2 * u(),
      0.04 + 0.026 * u(),
      u(),
      0.9,
      u() * TAU,
    ]);
  }
  for (let t = MORE1 + 1.8; t < END + 60; t += 1 / (22 * Math.exp(-(t - MORE1 - 1.8) / 5) + 6))
    smoke(t, hatAt(run.tip_a, t), 0.13 + 0.08 * u(), 0.034 + 0.026 * u(), 1.5 + 0.8 * u());
  fire.done();
  const burn = { value: new THREE.Vector4() },
    tongues = { spot: [], how: [], corner: [], idx: [] };
  const tongue = (x, z, wide, tall, who_, along) => {
    const at = tongues.spot.length / 4,
      ch = u();
    for (const [cx, cy] of [
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ]) {
      tongues.spot.push(x, FLOOR, z, wide);
      tongues.how.push(ch, tall, who_, along);
      tongues.corner.push(cx, cy);
    }
    tongues.idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  };
  const back = [];
  arcs.forEach((arc, k) =>
    arc.forEach((p) => {
      const me = k ? SHE : HE;
      for (let j = 0; j < 2; j++)
        back.push([
          p.x + (p.x - me.x) * 0.12 + s() * 0.05,
          clamp(p.z + s() * 0.07, 0.2, 1.14),
          0.11 + 0.06 * u(),
          (0.44 + 0.34 * u()) * (0.75 + 0.5 * p.u),
          k,
          1 - p.u,
        ]);
    })
  );
  for (let j = 0; j < 7; j++) back.push([TB.x + s() * 0.085, TB.z + s() * 0.07, 0.095 + 0.04 * u(), 0.4 + 0.18 * u(), 2, 0]);
  back.sort((p, q) => p[1] - q[1]).forEach((p) => tongue(...p));
  const fg = new THREE.BufferGeometry();
  fg.setAttribute("position", new THREE.BufferAttribute(new Float32Array((tongues.spot.length / 4) * 3), 3));
  for (const [k, n] of [
    ["spot", 4],
    ["how", 4],
    ["corner", 2],
  ])
    fg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(tongues[k]), n));
  fg.setIndex(tongues.idx);
  const flames = new THREE.Mesh(
    fg,
    new THREE.ShaderMaterial({
      uniforms: { uFit: shared.uFit, uDay: shared.uDay, uRaw: shared.uRaw, uBurn: burn, uClock: fire.u.uClock, uLive: fire.u.uLive },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  flames.frustumCulled = false;
  flames.renderOrder = 4.8;
  stage.group.add(flames);

  return { fire, flames, burn, fed, doused, small_ };
}

/* The stairway to the moon. One leaps at it, twice, and sits down. The other lays one step after another, and gets there. */
import { FPS, MADE, THREE, V, ease, mix, row } from "./kit";
import { VERT } from "./form";
import { Cloth, Grains } from "./soft";
import { CLOUD, MOON, SKY } from "./stairs-paint";

/* a warmer, darker stone than the hall, so the steps stand out from it by day */
/* the one who gives up wears the older metal */
MADE.scarlet = { ...MADE.gold, base: V(0.92, 0.36, 0.17), deep: V(0.3, 0.07, 0.03), rough: [0.46, 0.6], bump: 0, grain: 4 };
MADE.silk = { ...MADE.gold, base: V(1.0, 0.66, 0.22), rough: [0.46, 0.6], bump: 0, grain: 4 };
const SAND = { ...MADE.stone, base: V(0.8, 0.58, 0.38) };

export default async function make(stage) {
  const [ground, ball, a, b, run, s0, s1, s2, c, n, far, bank, lone] = await Promise.all([
    ...["moon-ground", "moon-ball", "moon-leaper", "moon-climber"].map(stage.shape),
    stage.film("moon-film"),
    ...["moon-step0", "moon-step1", "moon-step2"].map(stage.shape),
    ...["moon-c.jpg", "moon-n.jpg", "moon-far.webp", "moon-bank.webp", "moon-lone.webp"].map(stage.picture),
  ]);
  const { shared } = stage,
    AT = V(-0.3, 2.08, 0.62),
    [END, LOOP] = run.end.a,
    STEPS = run.steps.dims[0];
  stage.fit(0.03, 0.02, 0.96);
  shared.uSpan.value.set(0.55, 3.02);
  shared.uGlowAt.value.copy(AT);
  const near = { value: 0 },
    flare = { value: 0 },
    since = { value: -1 },
    sun = { value: V(1, 0, 0) };
  const clear = (geometry, fragmentShader, own, order) => {
    if (!geometry.attributes.tone) {
      const uv = geometry.attributes.uv,
        tone = new Uint8Array(uv.count * 4).fill(255);
      for (let i = 0; i < uv.count; i++) {
        tone[i * 4] = uv.getX(i) * 255;
        tone[i * 4 + 1] = uv.getY(i) * 255;
      }
      geometry.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
    }
    const m = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { ...stage.shared, uMove: { value: new THREE.Matrix4() }, uNear: near, uSun: sun, uMoonAt: { value: AT }, ...own },
        vertexShader: VERT,
        fragmentShader,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: order === 0,
        side: order === 0 ? THREE.FrontSide : THREE.DoubleSide,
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
  stage.put(ground, "rock");
  const moon = clear(ball, MOON, { uGround: { value: c }, uFacing: { value: n }, uFlare: flare }, 0);
  moon.material.uniforms.uMove.value.makeTranslation(AT);
  /* the opening of the hall's own frame, in the bay's meters; the wall behind it is a little round */
  const pane = new THREE.PlaneGeometry(2.07, 1.875, 32, 1),
    pos = pane.attributes.position,
    fit = shared.uFit.value;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - 0.006,
      y = pos.getY(i) + 2.057;
    pos.setXYZ(i, (x - fit.x) / fit.w, (y - fit.y) / fit.w, (0.007 + (x * x) / 32 - fit.z) / fit.w);
  }
  clear(pane, SKY, { uSince: since }, -4);
  /* clouds, back to front: how wide, how tall, where; how solid, how far off, how much it curls, how bright; how it drifts, how it makes way */
  const FRAME = new THREE.Vector4(-1.04, 1.121, 1.028, 2.993);
  const clouds = [
    [far, 2.44, 0.61, 0.02, 1.5, 0.06, -3, [0.94, 0.62, 0.01, 0.95], 0.03, 0, -0.05],
    [bank, 2.6, 0.91, 0.02, 1.28, 0.12, -2, [1.0, 0.12, 0.008, 1.0], -0.045, 0, -0.1],
    [lone, 1.02, 0.43, 0.62, 2.62, 0.09, -2.5, [0.96, 0.3, 0.012, 0.98], 0.05, 0.1, 0.03],
    [lone, 0.92, 0.36, -0.5, 1.9, 1.06, 3, [0.8, 0.0, 0.016, 1.0], 0.05, -0.42, -0.02],
  ].map(([t, wide, tall, x, y, z, order, how, slip, part, sink], i) => {
    const m = clear(
        new THREE.PlaneGeometry(wide, tall),
        CLOUD,
        { uPuff: { value: t }, uHow: { value: new THREE.Vector4(...how) }, uFrame: { value: FRAME } },
        order
      ),
      solid = how[0];
    return (all, up, there) => {
      m.material.uniforms.uMove.value.makeTranslation(
        x + slip * Math.sin(all * 0.11 + i) * 1.4 + part * ease(up * 0.7 + 0.3 * there),
        y + sink * up + 0.006 * Math.sin(all * 0.31 + x),
        z
      );
      m.material.uniforms.uHow.value.x = solid * (order > 0 ? 1 - ease((up - 0.55) / 0.4) : 1);
    };
  });
  const leaper = stage.body(a, "bronze"),
    climber = stage.body(b, "bronze");
  const steps = Array.from({ length: STEPS }, (_, i) => stage.put([s0, s1, s2][(i * 2 + (i % 5 === 0 ? 1 : 0)) % 3], SAND, { defines: { SLEEP: "" } }));
  const wrap = [run.cloth_l, run.cloth_c].map((track, i) => {
    const c = new Cloth(track.dims[1]);
    stage.put(c.geometry, i ? "silk" : "scarlet", { defines: { SLEEP: "" } });
    return (f, t) => c.lay(track, f, t + i);
  });
  const halo = stage.halo(2.3),
    spark = stage.halo(0.62),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    one = V(1, 1, 1),
    at = V(0, 0, 0);
  const land = run.land.a,
    foot = run.foot.a,
    place = run.steps.a;
  const [JOY] = run.joy.a,
    SLIPS = run.slip.a[0];
  /* a stone lies in the rubble; called, it swings up round the outside of the stair, turning, and hangs before the hand that sets it */
  const lie = (i, k, out) => {
    const w = i * 4,
      yaw = (place[w + 3] * Math.PI) / 180,
      x = place[w] - 0.42,
      z = place[w + 2] - 0.76,
      l = Math.hypot(x, z) || 1,
      off = 0.24 * Math.sin(Math.PI * Math.min(1, k * 1.0)) + 0.16 * (1 - k);
    const hx = place[w] + 0.1 * Math.sin(yaw),
      hz = place[w + 2] + 0.1 * Math.cos(yaw),
      hy = place[w + 1] + 0.115;
    return out.set(hx + (x / l) * off, 0.6 + (hy - 0.6) * (1 - Math.pow(1 - k, 2.2)) + 0.05 * Math.sin(Math.PI * k), Math.max(0.16, hz + (z / l) * off));
  };
  const long = (i) => foot[i] - (foot[i - 1] ?? foot[i] - 1.2);
  const FLY = 0.62,
    start = (i) => land[i] - long(i) * 0.52 - FLY;
  const grains = new Grains(stage),
    tmp = V(0, 0, 0);
  for (let i = 1; i < STEPS; i++) {
    for (let k = 0; k < 16; k++) {
      const u = (k + grains.chance()) / 16;
      lie(i, ease(u), tmp);
      grains.add(
        start(i) + u * FLY,
        [tmp.x, tmp.y, tmp.z],
        [0, 1, 2].map(() => (grains.chance() - 0.5) * 0.1),
        0.5 + 0.6 * grains.chance(),
        0.007 + 0.006 * grains.chance(),
        0.35,
        2.0,
        1
      );
    }
    grains.burst(land[i], [place[i * 4], place[i * 4 + 1], place[i * 4 + 2]], 18, (t, at, s, u) => {
      const a = u() * 6.283,
        v = 0.25 + 0.45 * u();
      grains.add(
        t,
        [at[0] + 0.06 * Math.cos(a), at[1], at[2] + 0.04 * Math.sin(a)],
        [Math.cos(a) * v, 0.1 + 0.45 * u(), Math.sin(a) * v],
        0.45 + 0.6 * u(),
        0.006 + 0.007 * u(),
        1.6,
        1.8,
        1
      );
    });
  }
  const chips = foot[SLIPS] + 0.08;
  grains.burst(chips, [place[SLIPS * 4], place[SLIPS * 4 + 1] - 0.03, place[SLIPS * 4 + 2]], 26, (t, at, s, u) =>
    grains.add(
      t + u() * 0.35,
      [at[0] + s() * 0.07, at[1], at[2] + s() * 0.04],
      [s() * 0.12, -0.1 * u(), s() * 0.12],
      0.9 + 0.5 * u(),
      0.007 + 0.006 * u(),
      2.2,
      0.8,
      1
    )
  );
  for (let h = 0; h < run.hits.dims[0]; h++) {
    const [t, x, , z, hard] = run.hits.a.slice(h * 5, h * 5 + 5);
    grains.burst(t, [x, 0.635, z], Math.round(10 + 34 * hard), (t0, at, s, u) => {
      const a = u() * 6.283,
        v = (0.25 + 0.95 * u()) * (0.35 + 0.65 * hard),
        wide = hard > 0.6 ? 0.2 : 0.02;
      grains.add(
        t0 + u() * 0.05,
        [at[0] + s() * wide, at[1], at[2] + s() * 0.05],
        [Math.cos(a) * v, (0.1 + 0.45 * u()) * (0.3 + 0.7 * hard), Math.sin(a) * v * 0.6],
        0.6 + (0.5 + 1.1 * u()) * Math.min(1.2, 0.4 + hard),
        0.035 + 0.055 * u() * (0.4 + 0.6 * hard),
        0.1,
        3.2,
        0
      );
    });
  }
  /* a finger's width short: the moon only sheds a little of its dust */
  const [nt, nx, ny, nz] = run.near.a;
  grains.burst(nt, [nx, ny, nz], 40, (t, at, s, u) =>
    grains.add(
      t - 0.25 + u() * 0.7,
      [at[0] + 0.03 + s() * 0.05, at[1] + 0.02 + s() * 0.05, at[2] + s() * 0.05],
      [-0.1 + s() * 0.12, 0.05 * u(), 0.1 + s() * 0.1],
      0.9 + 1.1 * u(),
      0.005 + 0.007 * u(),
      0.3,
      1.4,
      2
    )
  );
  for (let k = 0; k < run.moonfeet.dims[0]; k++)
    grains.burst(foot[STEPS + k], [...run.moonfeet.a.slice(k * 3, k * 3 + 3)], 12, (t, at, s, u) =>
      grains.add(t, [at[0], at[1] - 0.02, at[2]], [s() * 0.22, 0.08 + 0.18 * u(), s() * 0.22], 1.2 + u(), 0.005 + 0.007 * u(), 0.12, 1.2, 2)
    );
  grains.burst(JOY + 0.18, [AT.x, AT.y, AT.z], 170, (t, at, s, u) => {
    const a = u() * 6.283,
      v = 0.35 + 0.85 * u();
    grains.add(
      t + 0.25 * u(),
      [at[0] + 0.45 * Math.cos(a), at[1] + 0.45 * Math.sin(a), at[2] + 0.12 * s()],
      [Math.cos(a) * v, Math.sin(a) * v + 0.1, s() * 0.4],
      1.6 + 2.2 * u(),
      0.006 + 0.009 * u(),
      0.1,
      1.5,
      u() < 0.45 ? 1 : 2
    );
  });
  grains.done();
  const peak = (all) => (all < JOY ? 0 : ease((all - JOY - 0.1) / 0.35) * (0.35 + 0.65 * Math.exp(-(all - JOY - 0.45) / 1.6)));
  return {
    long: END + 0.6,
    still: END - 0.6,
    once: true,
    play(t, day, all, wake) {
      const now = all <= END ? all : END + ((all - END) % LOOP),
        f = now * FPS;
      row(run.leaper, f, leaper.userData.bones);
      row(run.climber, f, climber.userData.bones);
      for (const w of wrap) w(f, now);
      const slip = run.slip.a[1 + Math.min(run.slip.dims[0] - 2, Math.round(f))];
      let up = 0,
        best = 0;
      spark.material.uniforms.uHalo.value.set(0, 0, 0);
      for (let i = 0; i < STEPS; i++) {
        const u = steps[i].material.uniforms,
          d = long(i),
          fly = i ? Math.min(1, Math.max(0, (all - start(i)) / FLY)) : 1;
        const x = i ? Math.min(1, Math.max(0, (all - land[i] + d * 0.4) / (d * 0.4))) : 1,
          come = x * x * (3 - 2 * x),
          born = i ? ease((all - start(i)) / 0.16) : 1;
        const lit = i ? (all < land[i] ? 0.75 * born : Math.exp(-(all - land[i]) / 1.7)) : wake * Math.exp(-Math.max(0, all) / 1.7);
        const knock = i && all > land[i] ? 0.01 * Math.exp(-(all - land[i]) * 7) * Math.sin((all - land[i]) * 34) : 0;
        const press = Math.exp(-Math.pow((all - foot[i] - 0.1) / 0.13, 2)) * 0.009;
        const drift = 0.0028 * Math.sin(all * 1.1 + i * 1.9),
          w = i * 4,
          yaw = (place[w + 3] * Math.PI) / 180,
          spin = 1 - fly;
        e.set(
          spin * spin * 7 + (1 - come) * 0.16 + (i === SLIPS ? slip * 3 : 0),
          yaw + spin * spin * 5,
          spin * 3 + (1 - come) * (i % 2 ? 0.16 : -0.16) + 0.006 * Math.sin(all * 0.8 + i) + (i === SLIPS ? slip * 5 : 0),
          "YXZ"
        );
        lie(i, ease(fly), at);
        at.set(
          at.x + (place[w] - at.x) * come,
          at.y + (place[w + 1] - at.y) * come - press - knock + drift + (i === SLIPS ? slip : 0),
          at.z + (place[w + 2] - at.z) * come
        );
        u.uMove.value.compose(at, q.setFromEuler(e), one);
        u.uGone.value = 1 - born;
        u.uEmber.value = (lit * mix(3.4, 1.5, day) + mix(0.3, 0.0, day) * born) * wake;
        steps[i].visible = steps[i].userData.caster.visible = born > 0.001;
        if (i && lit > best) {
          best = lit;
          spark.position.set(at.x * fit.w + fit.x, at.y * fit.w + fit.y, at.z * fit.w + fit.z);
          spark.material.uniforms.uHalo.value.set(1.0, 0.56, 0.17).multiplyScalar(lit * wake * mix(0.46, 0.18, day));
        }
        up += ease((all - land[i]) / 0.7) / STEPS;
      }
      const there = peak(all);
      flare.value = there;
      since.value = all - JOY;
      near.value = up;
      /* night after night: half a moon when they begin, nearly full when they arrive */
      const turn = (90 - 46 * up) * (Math.PI / 180);
      sun.value.set(Math.sin(turn) * 0.96, 0.28, Math.cos(turn)).normalize();
      const strong = wake * (1 - day) * (0.3 + 1.0 * up + 1.5 * there);
      shared.uGlowIs.value.set(0.7, 0.82, 1.0).multiplyScalar(strong);
      halo.position.set(AT.x * 0.96 + 0.03, AT.y * 0.96 + 0.02, 0.3);
      halo.material.uniforms.uHalo.value.set(0.55, 0.68, 0.95).multiplyScalar(wake * ((1 - day) * (0.05 + 0.2 * up + 0.42 * there) + day * 0.1 * there));
      for (const c of clouds) c(all, up, ease((all - JOY) / 2));
      grains.u.uClock.value = all;
      grains.u.uLive.value = ease((wake - 0.7) / 0.3);
      grains.u.uTall.value = stage.tall;
    },
  };
}

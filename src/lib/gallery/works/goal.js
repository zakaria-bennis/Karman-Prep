/* Two goalkeepers. One gets the same shot every time, and never misses. The other gets them from everywhere: he misses, touches one, turns one away,
   holds one. Then the ground behind them fills, and one ball comes, the same for both, where the first has never had one. He dives where it always went. */
import { FPS, THREE, V, clamp, mix, row, smooth } from "./kit";
import { VERT } from "./form";
import { GROUND } from "./goal-sky";
import { bar, net } from "./goal-net";
import { Grains } from "./soft";

const ROBE = { CLOTH: "", ROBE: "" };
const OF = {
  skin: { defines: { BRONZE: "" }, base: V(0.6, 0.35, 0.185), deep: V(0.155, 0.085, 0.049), rough: [0.34, 0.56], bump: 0.12, grain: 70 },
  rust: { defines: ROBE, base: V(0.36, 0.085, 0.022), rough: [0.86, 0.9], bump: 0.28, grain: 170 },
  blue: { defines: ROBE, base: V(0.024, 0.062, 0.215), rough: [0.86, 0.9], bump: 0.28, grain: 170 },
  leather: { defines: ROBE, base: V(0.5, 0.42, 0.3), rough: [0.55, 0.7], bump: 0.3, grain: 130 },
  boots: { defines: ROBE, base: V(0.04, 0.034, 0.03), rough: [0.42, 0.6], bump: 0.2, grain: 130 },
  enamel: { defines: { PEN: "" }, base: V(0.82, 0.8, 0.75), deep: V(0.1, 0.1, 0.1), rough: [0.24, 0.4], bump: 0, grain: 60 },
  ball: { defines: { BALL: "" }, base: V(0.84, 0.8, 0.71), deep: V(0.028, 0.026, 0.028), rough: [0.42, 0.5], bump: 0.1, grain: 240 },
  turf: { defines: { BLADES: "" }, base: V(0.135, 0.235, 0.045), deep: V(0.03, 0.062, 0.014), rough: [0.62, 0.7], bump: 0, grain: 1 },
};

/** The turf: thousands of small blades, mown in bands, with the chalk still on them. */
function turf(n, { line, aside, wide, floor }) {
  const p = new Float32Array(n * 9),
    N = new Float32Array(n * 9),
    tone = new Uint8Array(n * 12);
  let k = 0;
  const chance = () => {
    const x = Math.sin(++k * 127.1 + 3.7) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < n; i++) {
    const x = -1.365 + 2.73 * chance(),
      z = 0.06 + 1.165 * chance(),
      a = chance() * Math.PI,
      out = Math.max(0, Math.abs(x) - 1.33, z - 1.19) / 0.035,
      h = (0.0125 + 0.0105 * chance()) * (1 + 0.5 * out),
      w = 0.0017 + 0.0011 * chance(),
      band = Math.floor((x + 1.4) / 0.28) % 2 ? 1 : -1,
      bx = band * 0.0035 + 0.011 * (chance() - 0.5) + Math.sign(x) * 0.012 * out,
      bz = 0.004 + 0.011 * (chance() - 0.5) + (z > 1.19 ? 0.014 * out : 0),
      y = floor - 0.007 - 0.045 * Math.min(1, out * 0.6) ** 2,
      c = Math.cos(a) * w,
      s = Math.sin(a) * w;
    const chalk =
      Math.abs(z - line) < 0.012 ||
      (Math.abs(z - 1.02) < 0.012 && Math.abs(Math.abs(x) - aside) < wide * 0.8) ||
      (z > line && z < 1.03 && Math.abs(Math.abs(Math.abs(x) - aside) - wide * 0.8) < 0.0095);
    p.set([x - c, y, z - s, x + c, y, z + s, x + bx, y + h, z + bz], i * 9);
    const nx = -s * 160 + band * 0.25,
      nz = c * 160 * (chance() < 0.5 ? 1 : -1) + 0.25;
    for (let j = 0; j < 3; j++) {
      N.set([nx, 1.5, nz], i * 9 + j * 3);
      tone.set([j < 2 ? 70 : 255, 60 + 190 * chance(), band > 0 ? 200 : 60, chalk ? 255 : 0], i * 12 + j * 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  g.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
  g.name = "turf";
  return g;
}

export default async function make(stage) {
  const [rock, skin, kit, gloves, boots, run] = await Promise.all([
    ...["goal-rock", "goal-skin", "goal-kit", "goal-gloves", "goal-boots"].map(stage.shape),
    stage.film("goal-film"),
  ]);
  const { shared, small } = stage,
    [END, LOOP] = run.end.a,
    [M0, M1, FINAL, WON] = run.beats.a,
    [LINE, ASIDE, WIDE, HIGH, LOW, TOP, R, S, FLOOR] = run.goal.a,
    hits = Array.from({ length: run.hits.dims[0] }, (_, i) => [...run.hits.a.subarray(i * 5, i * 5 + 5)]);

  stage.fit(0.06, 0, 0.9);

  /* ---- the ground */
  stage.put(rock, "rock", { defines: { SOD: "" } });
  const size = { line: LINE, aside: ASIDE, wide: WIDE * S, high: HIGH * S, low: LOW * S, top: TOP * S, floor: FLOOR };
  await stage.breathe();
  stage.put(turf(small ? 26000 : 76000, size), OF.turf, { casts: false });
  await stage.breathe();

  /* ---- the goals */
  const nets = [-1, 1].map((s) => {
    const x = s * ASIDE,
      [w, h, r] = [size.wide + 0.014, FLOOR + size.high + 0.014, 0.0155];
    for (const [a, b] of [
      [V(x - w, FLOOR - 0.03, LINE), V(x - w, h, LINE)],
      [V(x + w, FLOOR - 0.03, LINE), V(x + w, h, LINE)],
      [V(x - w, h, LINE), V(x + w, h, LINE)],
    ])
      stage.put(bar(a, b, r), OF.enamel);
    /* thin irons that hold the net out */
    for (const q of [-1, 1]) {
      stage.put(bar(V(x + q * w, h, LINE), V(x + q * w, h, LINE - size.top), 0.006, 8), OF.enamel);
      stage.put(bar(V(x + q * w, h, LINE - size.top), V(x + q * w, FLOOR - 0.01, LINE - size.low), 0.006, 8), OF.enamel);
    }
    stage.put(bar(V(x - w, h, LINE - size.top), V(x + w, h, LINE - size.top), 0.006, 8), OF.enamel);
    return net(stage, { ...size, x, cell: 0.0475 });
  });

  /* ---- the two of them */
  const who = [
    ["rust", run.first],
    ["blue", run.other],
  ]
    .map(([cloth, track]) =>
      [
        [skin, OF.skin],
        [kit, OF[cloth]],
        [gloves, OF.leather],
        [boots, OF.boots],
      ]
        .map(([g, k]) => stage.body(g, k))
        .map((m) => [m.userData.bones, track])
    )
    .flat();

  /* ---- the balls */
  const round = new THREE.IcosahedronGeometry(R * S, small ? 6 : 9),
    n = run.balls.dims[1];
  round.setAttribute("tone", new THREE.BufferAttribute(new Uint8Array(round.attributes.position.count * 4).fill(255), 4));
  round.name = "ball";
  const balls = Array.from({ length: n }, () => stage.put(round, OF.ball)),
    q = new THREE.Quaternion(),
    at = V(0, 0, 0),
    one = V(1, 1, 1),
    now_ = new Float32Array(run.balls.row);

  /* ---- the painting */
  const orb = { value: V(-0.62, 2.62, 0) },
    full = { value: 0 },
    cheer = { value: 0 };
  const sky = new THREE.Mesh(
    stage.pane(),
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: GROUND,
      side: THREE.DoubleSide,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...shared, uMove: { value: new THREE.Matrix4() }, uNear: { value: 0 }, uSun: { value: V(0, 0, 1) }, uOrb: orb, uFull: full, uCheer: cheer },
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -4;
  stage.group.add(sky);

  /* ---- what flies up where he lands */
  const dust = new Grains(stage);
  for (const [t, x, z] of [
    [run.beats.a[4], run.beats.a[5], 1],
    [run.beats.a[6], run.beats.a[7], 1],
    [run.beats.a[8], run.beats.a[9], 1],
    [run.beats.a[10], run.beats.a[11], 0],
  ])
    dust.burst(t, V((z ? 1 : -1) * ASIDE + x * S, FLOOR + 0.02, LINE + 0.2), small ? 14 : 26, (t_, p, d1, d0) =>
      dust.add(
        t_ + 0.05 * d0(),
        [p.x + 0.12 * d1(), p.y, p.z + 0.06 * d1()],
        [0.35 * d1(), 0.2 + 0.3 * d0(), 0.25 * d0()],
        0.6 + 0.5 * d0(),
        0.02 + 0.018 * d0(),
        1.2,
        4.0,
        0
      )
    );
  dust.done();

  const netZ = (y) => LINE - (size.low + (size.top - size.low) * clamp((y - FLOOR) / size.high));
  return {
    long: END + LOOP,
    still: FINAL,
    once: true,
    play(t, day, all) {
      const now = all <= END ? all : END + ((all - END) % LOOP),
        f = now * FPS;
      for (const [bones, track] of who) row(track, f, bones);
      row(run.balls, f, now_);
      const deep = [0, 0];
      nets.forEach((u) => (u.uBall.value.w = 0));
      balls.forEach((m, i) => {
        const seen = now >= run.born.a[i];
        m.visible = m.userData.caster.visible = seen;
        if (!seen) return;
        at.fromArray(now_, i * 7);
        q.fromArray(now_, i * 7 + 3).normalize();
        m.material.uniforms.uMove.value.compose(at, q, one);
        /* the net gives as far as the ball is in it */
        const g = i < n / 2 ? 0 : 1,
          into = netZ(at.y) + R * S * 0.96 - at.z;
        if (Math.abs(at.x - (g * 2 - 1) * ASIDE) < size.wide && into > deep[g]) {
          deep[g] = into;
          nets[g].uBall.value.set(at.x, at.y, 0, into);
        }
      });
      nets.forEach((u, g) => {
        /* and swings after it */
        const h = hits.filter((x) => x[0] === g && x[3] < now).at(-1);
        u.uPush.value.set(0, 0, now * 1.3, 0);
        if (!h) return;
        const s = now - h[3];
        if (!deep[g]) u.uBall.value.set((g * 2 - 1) * ASIDE + h[1] * S, FLOOR + h[2] * S, 0, 0);
        u.uPush.value.x = 0.03 * h[4] * Math.exp(-2.6 * s) * smooth(s, 0, 0.12);
        u.uPush.value.y = s * 15;
      });
      dust.u.uClock.value = now;
      dust.u.uTall.value = stage.tall;
      dust.u.uLive.value = 1;

      /* the ground fills; and it goes wild when he has it */
      full.value = smooth(all, M0, M1 + 0.3);
      cheer.value =
        smooth(all, FINAL + 0.05, FINAL + 0.5) * (0.45 + 0.55 * Math.max(smooth(all, WON - 0.3, WON + 0.4), 1 - smooth(all, FINAL + 1.2, FINAL + 2.4)));
      const f_ = full.value;
      shared.uPaneAt.value.set(mix(orb.value.x, 0, f_), mix(orb.value.y, 2.7, f_), 0.04);
      shared.uPaneSun.value.set(mix(0.5, 1.0, day), mix(0.68, 0.86, day), mix(1.0, 0.66, day)).multiplyScalar(mix(mix(0.45, 1.3, f_), mix(2.3, 1.9, f_), day));
      shared.uPaneSky.value.set(mix(0.1, 0.8, day), mix(0.15, 0.86, day), mix(0.27, 0.86, day)).multiplyScalar(mix(mix(0.9, 1.7, f_), 1.0, day));
      shared.uDim.value = 1;
    },
  };
}

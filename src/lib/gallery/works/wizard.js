/* The one-spell wizard. Two young wizards, back to back. One throws fire at ice, over and over. The other gets something different each time and has to
   choose. Then the picture behind them goes wild, the same for both: ice, fire, fog, darkness. One has a single answer. The other has four. */

import { FPS, MADE, TAU, THREE, V, clamp, ease, mix, row, smooth } from "./kit";
import { VERT } from "./form";
import { Drops } from "./drops";
import { Fire } from "./fire";
import { Few } from "./leaves";
import { Wisps } from "./mist";
import { Cloth } from "./soft";
import { streams } from "./stream";
import { airOf } from "./wizard-air";
import { flamesOf } from "./wizard-fire";
import { icemaker } from "./wizard-ice";
import { LAKE } from "./wizard-paint";
import { robes } from "./wizard-robes";

const span = (t, a, b, up = 0.2, down = 0.4) => smooth(t, a, a + up) * (1 - smooth(t, b, b + down));
/* when each thing happens, in the order wizard.py wrote it down */
const BEATS = [
  "WIND1",
  "FIRE1",
  "FIRE2",
  "WATER2",
  "WIND3",
  "LIGHT4",
  "WILD",
  "ICE",
  "MELT0",
  "MELT1",
  "BLAZE",
  "MORE0",
  "MORE1",
  "POUR0",
  "POUR1",
  "FOG",
  "F1",
  "F2",
  "F3",
  "WHIRL0",
  "WHIRL1",
  "DARK",
  "S1",
  "S2",
  "LIGHT",
  "CALM",
];

const ROBE = { CLOTH: "", ROBE: "" };
MADE.wine = { defines: ROBE, base: V(0.165, 0.017, 0.022), rough: [0.88, 0.9], bump: 0.35, grain: 150 };
MADE.midnight = { defines: ROBE, base: V(0.018, 0.04, 0.14), rough: [0.88, 0.9], bump: 0.35, grain: 150 };
MADE.face = { ...MADE.bronze, base: V(0.62, 0.36, 0.19), deep: V(0.16, 0.088, 0.05) };
MADE.mustard = { defines: { CLOTH: "" }, base: V(0.56, 0.285, 0.04), rough: [0.92, 0.95], bump: 0.5, grain: 160 };
MADE.cream = { defines: { CLOTH: "" }, base: V(0.62, 0.55, 0.43), rough: [0.92, 0.95], bump: 0.5, grain: 160 };

export default async function make(stage) {
  const [rock, a, b, robeA, robeB, hatA, hatB, run] = await Promise.all([
    ...["wizard-rock", "wizard-a", "wizard-b", "robe-a", "robe-b", "hat-a", "hat-b"].map(stage.shape),
    stage.film("wizard-film"),
  ]);
  const { shared, small: SMALL } = stage,
    [END, LOOP] = run.end.a,
    FLOOR = run.size.a[1],
    SHOTS = [...run.shots.a];
  const beats = Object.fromEntries(BEATS.map((name, i) => [name, run.beats.a[i]]));
  const {
    WIND1,
    FIRE1,
    FIRE2,
    WATER2,
    WIND3,
    LIGHT4,
    WILD,
    ICE,
    MELT0,
    MELT1,
    BLAZE,
    MORE0,
    MORE1,
    POUR0,
    POUR1,
    FOG,
    F1,
    F2,
    F3,
    WHIRL0,
    WHIRL1,
    DARK,
    S1,
    LIGHT,
    CALM,
  } = beats;
  const P = run.places.a,
    HE = V(P[0], FLOOR, P[1]),
    SHE = V(P[2], FLOOR, P[3]),
    TA = V(P[4], FLOOR, P[5]),
    TB = V(P[6], FLOOR, P[7]);
  shared.uSpan.value.set(0.55, 3.35);
  const m12 = (track, t, q = new Float32Array(12)) => row(track, clamp(t <= END ? t : END + ((t - END) % LOOP), 0, END + LOOP) * FPS, q);
  const on = (q, x, y, z) => V(q[0] * x + q[1] * y + q[2] * z + q[3], q[4] * x + q[5] * y + q[6] * z + q[7], q[8] * x + q[9] * y + q[10] * z + q[11]);
  /* the middle of a palm, a little off it */
  const palm = (track, t, off = 0.035) => on(m12(track, t), 0, 0.034, -off),
    HANDS = [run.hand_ar, run.hand_al, run.hand_br, run.hand_bl];

  /* ---- the rock: it takes frost, water and soot */
  const four = () => ({ value: [new THREE.Vector4(), new THREE.Vector4()] }),
    rime = four(),
    soak = four(),
    burnt = four();
  stage.put(rock, "rock", { own: { uRime: rime, uSoak: soak, uBurnt: burnt }, defines: { WILD: "" } });

  /* ---- the two of them */
  const char_ = () => ({ uChar: { value: new THREE.Vector2(0, 0) } }),
    sootHat = char_(),
    sootRobe = char_(),
    sootSkin = char_(),
    CHAR = { CHAR: "" };
  const who = [
    [a, "face", run.one, sootSkin, CHAR],
    [robeA, "wine", { track: run.one, dress: run.skirt_a }, sootRobe, CHAR],
    [hatA, "wine", run.one, sootHat, CHAR],
    [b, "face", run.four],
    [robeB, "midnight", { track: run.four, dress: run.skirt_b }],
    [hatB, "midnight", run.four],
  ].map(([g, k, t, own, d]) => [stage.body(g, k, own ?? {}, t.dress ? 56 : 20, d ?? {}), t]);
  /* the robes hang from the waist by a net of 12 strips with 4 knots each; every knot gets a frame from its neighbors */
  const dress = robes(run, on);
  const scarves = [
    [run.cloth_a, "mustard"],
    [run.cloth_b, "cream"],
  ].map(([track, k], i) => {
    const c = new Cloth(track.dims[1]);
    stage.put(c.geometry, k, { defines: { SLEEP: "" } });
    return (f, t) => c.lay(track, f, t + i);
  });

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
  const dip = { value: 0 },
    orb = { value: V(-0.42, 2.58, 0) },
    shade = { value: V(-2, 2.9, 0) },
    wIce = { value: 0 },
    wBlaze = { value: 0 },
    wFog = { value: 0 },
    wNight = { value: 0 },
    wonder = { value: 0 };
  const see_ = (geometry, vertexShader, fragmentShader, order, own = {}, defines = {}, side = THREE.DoubleSide) => {
    const m = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        defines,
        vertexShader,
        fragmentShader,
        side,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
          ...shared,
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
          uSunAt: { value: orb.value },
          uSunIs: { value: V(0, 0, 0) },
          uNear: { value: 0 },
          uSun: { value: V(0, 0, 1) },
          ...own,
        },
      })
    );
    m.frustumCulled = false;
    m.renderOrder = order;
    stage.group.add(m);
    return m;
  };
  see_(pane, VERT, LAKE, -4, { uIceIn: wIce, uBlazeIn: wBlaze, uFogIn: wFog, uNightIn: wNight, uWonder: wonder, uOrb: orb, uShade: shade, uDip: dip });

  /* ---- ice */
  const { ice, c0, s0 } = icemaker(see_, FLOOR);
  const cluster = (at) =>
    ice(
      Array.from({ length: 8 }, (_, i) => {
        const w = i * 2.4 + 0.4,
          d = i ? 0.045 + 0.035 * c0() : 0;
        return {
          x: at.x + Math.cos(w) * d,
          z: at.z + Math.sin(w) * d,
          h: i ? 0.15 + 0.17 * c0() : 0.43,
          r: i ? 0.03 + 0.016 * c0() : 0.054,
          lean: V(Math.cos(w) * (i ? 0.38 : 0.04), 0, Math.sin(w) * (i ? 0.38 : 0.04)),
          late: i * 0.035,
        };
      })
    );
  const iceA = cluster(TA),
    iceB = cluster(TB);
  /* the wild ice: a wall of it, half round each of them, tallest at the back */
  const arcs = [
    [HE, TA],
    [SHE, TB],
  ].map(([me, it]) => {
    const f = Math.atan2(it.x - me.x, it.z - me.z);
    return Array.from({ length: 15 }, (_, i) => {
      const u_ = i / 14,
        w = f + (me.x < 0 ? -1 : 1) * (-0.75 + 1.95 * u_) * 1,
        d = 0.43 + 0.15 * c0() + 0.05 * (i % 2);
      return { x: me.x + Math.sin(w) * d, z: clamp(me.z + Math.cos(w) * d * 0.95, 0.2, 1.12), w, d, u: u_ };
    });
  });
  const wall = arcs.map((arc, k) => {
    const me = k ? SHE : HE;
    return ice(
      arc.flatMap(({ x, z, u: u_ }) => {
        const tall = 0.24 + 0.74 * smooth(u_, 0.15, 0.85),
          in_ = V(me.x - x, 0, me.z - z).normalize();
        const one = (o, h, r) => ({
          x: x + s0() * o,
          z: clamp(z + s0() * o, 0.18, 1.14),
          h,
          r,
          lean: V(in_.x * (0.16 + 0.2 * c0()) + s0() * 0.16, 0, in_.z * 0.16 + s0() * 0.12),
          late: 0.05 + 0.5 * c0() * (1 - 0.4 * u_),
        });
        return [
          one(0.01, tall * (0.8 + 0.4 * c0()), 0.05 + 0.026 * c0()),
          one(0.07, tall * 0.55 * (0.6 + 0.6 * c0()), 0.032 + 0.016 * c0()),
          one(0.08, 0.1 + 0.12 * c0(), 0.026),
        ];
      })
    );
  });

  const scene = { stage, run, beats, END, LOOP, FLOOR, SMALL, SHOTS, HE, SHE, TA, TB, HANDS, m12, palm, arcs };
  const { fire, flames, burn, fed, doused, small_ } = flamesOf(scene);

  /* ---- water: a rope of it that keeps its own shape as it goes */
  const drops = new Drops(stage, { uSunAt: { value: orb.value }, uSunIs: { value: V(0, 0, 0) } }),
    d0 = () => drops.chance(),
    d1 = () => d0() * 2 - 1,
    LOW = FLOOR + 0.004;
  const Stream = streams(see_, LOW);
  const stream = new Stream(90, 18),
    threads = [new Stream(70, 8), new Stream(70, 8), new Stream(70, 8)],
    ringOf = new Stream(130, 16),
    ringThreads = [new Stream(110, 8), new Stream(110, 8)],
    bez = (A, B, C, x) =>
      V(0, 0, 0)
        .addScaledVector(A, (1 - x) * (1 - x))
        .addScaledVector(B, 2 * x * (1 - x))
        .addScaledVector(C, x * x);
  /* from his hands onto the flames; and later, out of the lake in the painting, over his head, along the whole wall of fire */
  const little = (t) => {
    const o = palm(HANDS[2], t, 0).lerp(palm(HANDS[3], t, 0), 0.5),
      e = V(TB.x + 0.05 * Math.sin(t * 9), LOW, TB.z + 0.03 * Math.cos(t * 7));
    return (x) => bez(o, V((o.x + e.x) / 2, o.y + 0.16, (o.z + e.z) / 2), e, x);
  };
  const lands = (t) => {
    const i = clamp((t - POUR0 - 0.35) / (POUR1 - POUR0 - 0.45)) * 10,
      k = 14 - i,
      a_ = arcs[1][Math.floor(k)],
      b_ = arcs[1][Math.min(14, Math.floor(k) + 1)],
      f = k - Math.floor(k);
    return V(mix(a_.x, b_.x, f), LOW, mix(a_.z, b_.z, f));
  };
  const great = (t) => {
    const o = V(0.12 + 0.04 * Math.sin(t * 2), 1.33, 0.02),
      e = lands(t);
    return (x) => {
      const p = bez(o, V(mix(o.x, e.x, 0.45) + 0.05, 3.02, 0.46), e, x);
      p.x += 0.025 * Math.sin(x * 9 - t * 7) * x * (1 - x) * 4;
      p.z += 0.03 * Math.sin(x * 7 - t * 6 + 1) * x * (1 - x) * 4;
      return p;
    };
  };
  const POURS = [
    [WATER2 + 0.1, WATER2 + 0.78, little, 0.026, 0.2, 2.4],
    [POUR0 - 0.05, POUR1 - 0.1, great, 0.054, 0.42, 3.0],
  ];
  for (const [t0, t1, path, fat, lead] of POURS)
    for (let t = t0; t < t1 + 0.1; t += fat > 0.04 ? 1 / 420 : 1 / 260) {
      const at = path(t),
        x = d0(),
        p = at(0.35 + 0.65 * x),
        w = at(Math.min(1, 0.37 + 0.65 * x))
          .sub(p)
          .multiplyScalar(26);
      if (t > t0 + lead * x)
        drops.add(t, [p.x + d1() * fat, p.y + d1() * fat, p.z + d1() * fat], [w.x + d1() * 0.16, w.y + d1() * 0.16, w.z + d1() * 0.16], LOW);
      if (t > t0 + lead) {
        const e = at(1),
          a_ = d0() * TAU,
          v = 0.25 + 0.75 * d0();
        drops.add(t, [e.x + d1() * 0.05, LOW + 0.002, e.z + d1() * 0.05], [Math.cos(a_) * v * 0.8, 0.45 + 1.25 * d0() * d0(), Math.sin(a_) * v * 0.7], LOW);
      }
    }
  /* where it leaves the lake, the lake boils up */
  for (let i = 0; i < 520; i++) {
    const t = POUR0 - 0.1 + (POUR1 - POUR0) * d0(),
      w = d0() * TAU,
      v = 0.15 + 0.35 * d0();
    drops.add(t, [0.12 + Math.cos(w) * 0.05, 1.33, 0.03 + 0.03 * d0()], [Math.cos(w) * v, 0.4 + 0.8 * d0(), 0.1 + 0.15 * d0()], 1.32);
  }
  /* what the ice leaves: it runs and drips */
  const melts = [...SHOTS.map((t) => [TA, t + 0.35, 26]), [TB, FIRE1 + 0.4, 40]];
  for (const [p, t, n] of melts)
    for (let i = 0; i < n; i++)
      drops.add(t + 0.6 * d0(), [p.x + d1() * 0.08, FLOOR + 0.05 + 0.25 * d0(), p.z + 0.03 + d1() * 0.07], [d1() * 0.1, 0.1 * d0(), d1() * 0.1], LOW);
  for (const arc of arcs)
    for (let i = 0; i < 260; i++) {
      const a_ = arc[Math.floor(d0() * 15)];
      drops.add(MELT0 + 0.35 + 1.5 * d0(), [a_.x + d1() * 0.05, FLOOR + 0.05 + 0.65 * a_.u * d0(), a_.z + d1() * 0.05], [d1() * 0.12, 0.1, d1() * 0.12], LOW);
    }
  drops.done();

  const { mist, dark, grains } = airOf({ ...scene, lands, melts });

  /* ---- all four at once: rings, each on its own slope, that go round once in LOOP */
  const W = TAU / LOOP,
    HUB = V(SHE.x + 0.01, 0, SHE.z);
  const circle = (r, y, slope, dir, from) => (w) =>
    V(HUB.x + Math.sin(w * dir + from) * r, y + Math.sin(w * dir + from + dir * 0.7) * slope, HUB.z + Math.cos(w * dir + from) * r * 0.8);
  const wFire = circle(0.43, 1.3, 0.11, 1, 2.4),
    wWater = circle(0.4, 0.93, -0.1, 1, 5.2),
    wWind = V(HUB.x, 1.62, HUB.z);
  const wheel = new Fire(stage),
    v0 = () => wheel.chance(),
    v1 = () => v0() * 2 - 1;
  for (let i = 0; i < LOOP * 420; i++) {
    const t = v0() * LOOP,
      p = wFire(t * W),
      q = wFire(t * W + 0.05)
        .sub(p)
        .multiplyScalar((1 / 0.05) * W * 0.35),
      e = [
        p.x + v1() * 0.012,
        p.y + v1() * 0.012,
        p.z + v1() * 0.012,
        q.x,
        q.y + 0.02,
        q.z,
        0.12,
        q.x * 0.25 + v1() * 0.03,
        0.05 + 0.06 * v0(),
        q.z * 0.25 + v1() * 0.03,
        i % 3 ? 0.5 + 0.9 * v0() : 1.6 + 3.2 * v0(),
        (i % 3 ? 0.04 : 0.026) + 0.022 * v0(),
        v0(),
        0.84 + 0.2 * v0(),
        v0() * TAU,
      ];
    for (const k of [0, 1, 2]) wheel.list.push([t + k * LOOP, ...e]);
  }
  wheel.done();
  wheel.u.uRise.value = 0.018;
  const wisps = new Wisps(stage, SMALL ? 18 : 30),
    LEAVES = 26,
    leafLight = {
      uSunAt: { value: orb.value },
      uSunIs: { value: V(0, 0, 0) },
      uGlow: { value: 0 },
      uFlash: { value: 0 },
      uGust: { value: 0 },
      uDry: { value: 0.3 },
    };
  const leaves = new Few(stage, LEAVES, 0.3, leafLight),
    lc = Array.from({ length: LEAVES }, () => [c0(), c0(), c0(), c0()]),
    at = V(0, 0, 0),
    Y = V(0, 0, 0),
    F = V(0, 0, 0);

  /* ---- lights */
  const halos = [stage.halo(1.5), stage.halo(1.5)],
    star = [stage.halo(0.16), stage.halo(1.15)];
  const lamp = (slot, list, day, live) => {
    let w = 0;
    at.set(0, 0, 0);
    F.set(0, 0, 0);
    for (const [much, p, c] of list)
      if (much > 0.001) {
        w += much;
        at.addScaledVector(p, much);
        F.x += c[0] * much;
        F.y += c[1] * much;
        F.z += c[2] * much;
      }
    if (w > 0.001) at.multiplyScalar(1 / w);
    else at.set(0, 1.2, 1);
    const [A_, I_] = slot ? [shared.uGlowAt2, shared.uGlowIs2] : [shared.uGlowAt, shared.uGlowIs];
    A_.value.copy(at);
    A_.value.z += 0.06;
    I_.value.copy(F).multiplyScalar(live * mix(1, 0.42, day));
    halos[slot].position.copy(at);
    halos[slot].material.uniforms.uHalo.value.copy(F).multiplyScalar(live * mix(0.115, 0.045, day));
  };
  const FIRE_C = [1.0, 0.42, 0.1],
    LIGHT_C = [1.0, 0.84, 0.56],
    arcMid = arcs.map((arc) => V(arc[8].x, FLOOR + 0.35, arc[8].z)),
    q3 = new Float32Array(3);
  return {
    long: END + 0.6,
    still: END - 0.3,
    once: true,
    wall: 0.85,
    play(t, day, all, wake) {
      const now = all <= END ? all : END + ((all - END) % LOOP),
        f = now * FPS,
        live = ease((wake - 0.7) / 0.3),
        tall = stage.tall;
      for (const [m, track] of who)
        if (track.dress) dress(m.userData.bones, track, f);
        else row(track, f, m.userData.bones);
      for (const lay of scarves) lay(f, all);
      for (const x of [fire, wheel, grains, mist, dark, drops]) {
        x.u.uTall.value = tall;
        x.u.uClock.value = all;
        x.u.uLive.value = live;
      }
      wisps.u.uLive.value = live;
      burn.value.set(
        fed(all),
        smooth(all, BLAZE, BLAZE + 0.6) * 0.8,
        small_(all),
        all < POUR0 + 0.3 ? 2 : 1.12 - 1.3 * clamp((all - POUR0 - 0.45) / (POUR1 - POUR0 - 0.45))
      );
      flames.visible = burn.value.x + burn.value.y * (all < POUR1 + 0.3 ? 1 : 0) + burn.value.z > 0.02;

      /* ice comes and goes */
      const i = SHOTS.findIndex((x) => all < x + 0.28 + 0.75),
        shot = SHOTS[i],
        before = i > 0 ? SHOTS[i - 1] + 0.28 + 0.36 : -9;
      if (i >= 0) {
        const long_ = Math.max(0.32, 0.75 - 0.06 * i),
          g0 = i ? Math.max(before, shot - 1.0) : -9;
        iceA(clamp((all - g0) / 0.55, 0, 1) * 0.75, clamp((all - shot - 0.2) / long_));
      } else iceA(0, 1);
      iceB(all < FIRE1 + 1.4 ? 0.75 : 0, clamp((all - FIRE1 - 0.24) / 0.85));
      wall.forEach((set, k) => set(clamp((all - ICE) / 0.95) * 1.02, clamp((all - MELT0 - 0.22 - 0.05 * k) / 1.25)));
      const frost = smooth(all, ICE - 0.25, ICE + 0.8) * (1 - smooth(all, MELT0 + 0.3, MELT1 + 0.5));
      rime.value.forEach((v, k) => {
        const me = k ? SHE : HE;
        if (all < WILD) {
          const T = k ? TB : TA;
          v.set(T.x, T.z, 0.2, k ? 1 - smooth(all, FIRE1 + 0.3, FIRE1 + 1.0) : 1 - smooth(all, SHOTS.at(-1) + 0.3, SHOTS.at(-1) + 0.9));
        } else v.set(me.x + (k ? 0.2 : -0.2), 0.65, 1.0 * smooth(all, ICE - 0.3, ICE + 0.7), frost);
      });
      const T0 = SHOTS[0],
        wetNow = smooth(all, MELT0 + 0.4, MELT1 + 0.4),
        wetB = Math.max(wetNow * (1 - smooth(all, BLAZE + 0.2, BLAZE + 1.4)), smooth(all, POUR0 + 0.4, POUR1));
      soak.value[0].set(
        ...(all < WILD
          ? [TA.x, TA.z, 0.05 + 0.2 * smooth(all, T0 + 0.3, T0 + 5), smooth(all, T0 + 0.3, T0 + 0.8)]
          : [HE.x - 0.22, 0.72, 0.72, Math.max(wetNow, 0.0) * (1 - smooth(all, BLAZE + 0.2, BLAZE + 1.4))])
      );
      soak.value[1].set(
        ...(all < WILD
          ? [TB.x, TB.z, 0.05 + 0.18 * smooth(all, FIRE1 + 0.3, FIRE1 + 1.2) + 0.05 * smooth(all, WATER2, WATER2 + 1), smooth(all, FIRE1 + 0.3, FIRE1 + 0.9)]
          : [SHE.x + 0.22, 0.72, 0.75, wetB])
      );
      burnt.value[0].set(HE.x - 0.33, 0.76, 0.5, 0.95 * smooth(all, BLAZE + 0.6, MORE1 + 0.6));
      burnt.value[1].set(SHE.x + 0.36, 0.76, 0.34, 0.55 * smooth(all, BLAZE + 0.6, POUR0 + 0.6));

      /* what the fire leaves of him */
      const hit = smooth(all, MORE1 - 0.1, MORE1 + 0.5),
        cools = Math.exp(-Math.max(0, all - MORE1 - 2.2) / 2.5) * (1 - smooth(all, END - 2, END));
      sootHat.uChar.value.set(0.86 * hit, hit * cools);
      sootRobe.uChar.value.set(0.3 * hit, hit * cools * 0.5);
      sootSkin.uChar.value.set(0.3 * hit, hit * cools * 0.25);

      /* water */
      const pour = POURS.find(([t0, t1, , , lead]) => all > t0 && all < t1 + lead + 0.05);
      stream.mesh.visible = !!pour;
      for (const x of threads) x.mesh.visible = !!pour;
      if (pour) {
        const [t0, t1, path, fat, lead, flow] = pour,
          head = clamp((all - t0) / lead),
          tail = clamp((all - t1) / lead);
        stream.lay(
          (x) => path(all)(tail + (head - tail) * x),
          (x) => {
            const y = tail + (head - tail) * x;
            const lake = fat > 0.04 && tail === 0 ? 0.55 * Math.exp(-y / 0.05) : 0;
            return fat * Math.min(1, (y - tail) / 0.04 + (tail > 0 ? 0 : 0.7), (head - y) / 0.05 + (head >= 1 ? 1 : 0)) * (0.62 + 0.5 * y + lake);
          },
          (x) => {
            const y = tail + (head - tail) * x;
            return 0.06 + 0.42 * Math.pow(y, 3) + (fat > 0.04 ? 0.5 * Math.exp(-y / 0.03) : 0);
          },
          flow,
          all
        );
        /* and thinner strands that wind about it and leave it on the way down */
        threads.forEach((x, k) => {
          const way_ = path(all),
            a_ = k * 2.1 + 0.6;
          x.lay(
            (u_) => {
              const y = tail + (head - tail) * u_,
                p = way_(y),
                w = a_ + y * (5.5 + k) - all * 2.2,
                r = fat * (0.75 + 1.5 * y * y + 0.35 * Math.sin(y * 13 + k * 2 - all * 3));
              return p.add(at.set(Math.cos(w) * r, Math.sin(w) * r * 0.6, Math.sin(w + 0.8) * r));
            },
            (u_) => fat * (0.2 + 0.1 * Math.sin(u_ * 17 + k * 3 - all * 5)) * Math.min(1, u_ / 0.05, (1 - u_) / 0.03 + 0.3),
            (u_) => 0.1 + 0.55 * u_ * u_,
            flow * 1.1,
            all + k
          );
        });
      }

      /* the wind */
      const u1 = span(all, WIND1 - 0.05, WIND1 + 0.55, 0.15, 0.45),
        u3 = span(all, WIND3 - 0.05, WIND3 + 0.65, 0.15, 0.5),
        whirl = span(all, WHIRL0 - 0.1, WHIRL1 - 0.1, 0.35, 0.7),
        calm = smooth(all, CALM + 0.4, CALM + 1.8);
      const blow = (t0) => clamp((all - t0) / 1.3),
        here = wisps.u,
        wind = Math.max(u1, u3, whirl, calm);
      if (all < WILD) {
        const t0 = all < 6 ? WIND1 : WIND3,
          x = blow(t0);
        here.uAround.value.set(mix(SHE.x + 0.1, TB.x + 0.3, x), 1.0, mix(SHE.z, TB.z + 0.05, x));
        here.uTurn.value.set(x * 9, 0.13 + 0.16 * x, 0.55, Math.max(u1, u3));
      } else if (all < CALM) {
        here.uAround.value.set(SHE.x, 1.08, SHE.z);
        here.uTurn.value.set((all - WHIRL0) * 6.5, 0.24 + 0.4 * clamp((all - WHIRL0) / 1.6), 0.95, whirl);
      } else {
        here.uAround.value.copy(wWind);
        here.uTurn.value.set(now * W, 0.38, 0.26, calm * 0.9);
      }
      wisps.mesh.visible = wind > 0.002;
      const ro = here.uTurn.value,
        c = here.uAround.value;
      leaves.mesh.visible = leaves.cast.visible = wind > 0.01;
      if (wind > 0.01) {
        lc.forEach(([p, q, r, s_], k) => {
          const less = all < WILD ? k < 9 : 1,
            w = ro.x * (all < CALM ? 0.8 + 0.3 * q : 1) + p * TAU,
            r_ = ro.y * (0.72 + 0.5 * r),
            tum = all * (3 + 3 * s_) + k * 2;
          at.set(c.x + Math.sin(w) * r_, c.y + ro.z * (s_ - 0.45) + 0.04 * Math.sin(w * 2 + k), c.z + Math.cos(w) * r_ * 0.86);
          Y.set(Math.cos(w) + 0.5 * Math.sin(tum), 0.5 * Math.cos(tum * 0.7), -Math.sin(w)).normalize();
          F.set(Math.sin(tum), Math.cos(tum), 0.6 * Math.sin(tum * 0.6 + 1)).normalize();
          leaves.set(k, at, Y, F, 0.062 + 0.026 * q, less ? Math.max(0.002, wind) : 0, 0.2 + 0.8 * p);
        });
        leaves.done();
      }
      /* the fogs give way to it */
      const push = (t0, long) => {
        const x = clamp((all - t0) / long);
        return [9.0 * x * x * (3 - 2 * x) * 0.55, 1.55 * Math.pow(x, 1.8)];
      };
      const [ta, tb] = push(WHIRL0 + 0.1, 1.9),
        [sa, sb] = push(WIND3 + 0.05, 1.0),
        gone = 1 - 0.72 * smooth(all, DARK + 0.1, DARK + 1.3) - 0.28 * smooth(all, CALM - 1.0, CALM + 1.2);
      mist.u.uBlow.value[0].set(HE.x, HE.z, 0, 0.5 * smooth(all, CALM - 0.8, CALM + 1.4));
      mist.u.uBlow.value[1].set(SHE.x, SHE.z, ta, tb);
      mist.u.uBlow.value[2].set(TB.x - 0.1, TB.z, sa, sb);
      mist.u.uFade.value.set(gone, 1, 1);
      dark.u.uBlow.value[0].set(TB.x, TB.z, 0, 1.3 * smooth(all, LIGHT4 + 0.35, LIGHT4 + 1.15));
      dark.mesh.visible = all > 10 && all < 13;

      /* the rings */
      wheel.u.uClock.value = LOOP + ((now * 1 + 100 * LOOP - END) % LOOP);
      wheel.u.uLive.value = live * smooth(all, CALM + 0.1, CALM + 1.1);
      wheel.mesh.visible = all > CALM;
      const wet = smooth(all, CALM + 0.2, CALM + 1.5);
      ringOf.mesh.visible = wet > 0.003;
      const wClock = (now - END) * W;
      if (wet > 0.003)
        ringOf.lay(
          (x) => wWater(wClock - 4.6 * wet * x),
          (x) => 0.036 * wet * Math.pow(1 - x, 0.6) * Math.min(1, x / 0.03 + 0.25),
          (x) => 0.05 + 0.34 * x * x,
          0.5,
          0
        );
      ringThreads.forEach((r_, k) => {
        r_.mesh.visible = wet > 0.003;
        if (wet > 0.003)
          r_.lay(
            (x) => {
              const w = wClock - 4.9 * wet * x - 0.05,
                p = wWater(w),
                b_ = w * 4 + k * 2.6,
                o = 0.045 + 0.03 * x;
              return p.add(at.set(Math.cos(b_) * o * 0.5, Math.sin(b_) * o, Math.cos(b_ + 1) * o * 0.6));
            },
            (x) => 0.011 * wet * Math.pow(1 - x, 0.5) * Math.min(1, x / 0.04),
            (x) => 0.1 + 0.5 * x,
            0.5,
            k
          );
      });

      /* the light */
      const l4 = span(all, LIGHT4 - 0.05, LIGHT4 + 0.95, 0.35, 0.35),
        lit = Math.max(l4 * 0.62, smooth(all, LIGHT, LIGHT + 1.5) * (0.92 + 0.08 * Math.sin(all * 1.9))),
        p = palm(HANDS[3], now, 0.06 + 0.05 * smooth(all, CALM, CALM + 1.4));
      star.forEach((h, k) => {
        h.position.copy(p);
        h.position.z += 0.01;
        h.material.uniforms.uHalo.value.set(1.0, k ? 0.8 : 0.95, k ? 0.48 : 0.82).multiplyScalar(lit * live * (k ? mix(0.6, 0.42, day) : 2.4));
      });

      /* and the light of all of it, on them and on the hall */
      const flick = 0.86 + 0.14 * Math.sin(all * 31) * Math.sin(all * 17.3 + 1),
        flick2 = 0.86 + 0.14 * Math.sin(all * 27 + 2) * Math.sin(all * 19.1),
        LA = [],
        LB = [];
      const throwing = (L, track, t0, t1, to) => {
        const m = span(all, t0, t1, 0.05, 0.28);
        if (m > 0.001) L.push([m * 2.6 * flick, palm(track, all).lerp(to, 0.55), FIRE_C]);
      };
      const chestA = V(TA.x, FLOOR + 0.2, TA.z),
        chestB = V(TB.x, FLOOR + 0.2, TB.z);
      SHOTS.forEach((x, k) => throwing(LA, HANDS[k % 2], x, x + 0.26, chestA));
      throwing(LA, HANDS[0], MELT0, MELT1, arcMid[0]);
      throwing(LA, HANDS[0], MORE0, MORE1, arcMid[0]);
      LA.push([fed(all) * 2.9 * flick, arcMid[0], FIRE_C]);
      [
        [0, F1],
        [1, F2],
        [0, F3],
      ].forEach(([k, x]) => {
        const m = span(all, x, x + 0.26, 0.05, 0.55);
        if (m > 0.001) {
          const q = m12(HANDS[k], x + 0.05);
          LA.push([m * 3.6 * flick, palm(HANDS[k], x + 0.05).add(V(-q[2] * 0.3, 0.02, -q[10] * 0.3)), FIRE_C]);
        }
      });
      LA.push([span(all, S1, S1 + 0.1, 0.03, 0.2) * 0.8, palm(HANDS[0], S1), FIRE_C]);
      throwing(LB, HANDS[2], FIRE1, FIRE1 + 0.42, chestB);
      throwing(LB, HANDS[2], FIRE2, FIRE2 + 0.26, chestB);
      throwing(LB, HANDS[2], MELT0, MELT1, arcMid[1]);
      LB.push([small_(all) * 1.6 * flick2, chestB, FIRE_C], [doused(all) * 2.3 * flick2, arcMid[1], FIRE_C], [lit * 1.35, p, LIGHT_C]);
      if (all > CALM) LA.push([smooth(all, CALM + 0.2, CALM + 1.2) * 1.05 * flick2, wFire(wClock).add(V(0, 0.04, 0)), FIRE_C]);
      lamp(0, LA, day, live);
      lamp(1, LB, day, live);

      /* the picture: calm, frozen, burning, blind, dark; and clear again */
      dip.value = smooth(all, POUR0 - 0.1, POUR0 + 0.12) * (1 - smooth(all, POUR1 - 0.1, POUR1 + 0.5));
      wIce.value = smooth(all, WILD, ICE + 0.6) * (1 - smooth(all, MELT1 - 0.3, BLAZE + 0.2));
      wBlaze.value = smooth(all, BLAZE - 0.7, BLAZE + 0.5) * (1 - smooth(all, FOG - 0.6, FOG + 0.7));
      wFog.value = smooth(all, FOG - 0.7, FOG + 0.9) * (1 - smooth(all, WHIRL1 - 0.6, DARK + 0.4));
      wonder.value = smooth(all, CALM + 0.4, CALM + 2.0);
      /* the black disc comes in over the edge of the picture and leaves over the other */
      const go = (all - (DARK + 1.0)) / 4.6,
        rest = clamp(all, DARK + 0.85, CALM + 0.15),
        o = all < rest ? (all - rest) * 0.62 : all > rest ? (all - rest) * 0.62 : 0;
      shade.value.set(orb.value.x - 1.0 * o - 0.004 * go, orb.value.y - 0.52 * o * Math.sign(o || 1) * Math.sign(o || 1), 0);
      const cover = clamp(1 - (Math.abs(o) * 1.127) / 0.185);
      wNight.value = cover * cover * (3 - 2 * cover);
      const night = wNight.value,
        seen = ease((wake - 0.6) / 0.35),
        wild = Math.max(wIce.value, wFog.value) * 0.35 + wBlaze.value * 0.25;
      shared.uPaneAt.value.copy(orb.value).setZ(0.02);
      F.set(mix(0.5, 1.0, day), mix(0.68, 0.8, day), mix(1.0, 0.56, day)).multiplyScalar(
        mix(0.42, 2.7, day) * (1 - wild) * (1 - mix(0.55, 0.9, day) * night) * (1 + 0.25 * wonder.value)
      );
      F.x += wBlaze.value * mix(0.75, 1.3, day);
      F.y += wBlaze.value * mix(0.22, 0.4, day);
      shared.uPaneSun.value.copy(F).multiplyScalar(seen);
      shared.uPaneSky.value
        .set(mix(0.1, 0.9, day), mix(0.15, 0.84, day), mix(0.27, 0.76, day))
        .multiplyScalar(mix(0.9, 1.1, day) * (1 - mix(0.7, 0.93, day) * night))
        .add(at.set(0.4, 0.11, 0.02).multiplyScalar(wBlaze.value * mix(0.9, 1.2, day)))
        .multiplyScalar(seen);
      shared.uDim.value = mix(1, mix(0.17, 0.17, day), night * wake) * mix(1, 0.62, wild * wake * 1.6);
      shared.uKey.value = mix(1, 0.6, wake);
      row(run.tip_a, f, q3);
    },
  };
}

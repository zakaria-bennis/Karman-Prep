/* The two ships. The same three rocks for both, in the same fog. On one shore a crowd cheers, the captain turns round to bow to it, and nobody
   watches the sea. On the other stands a lighthouse. */
import { THREE, V, ease, mix, smooth } from "./kit";
import { Canvas, sheet } from "./ship-canvas";
import { SEA, SEA_VERT, SEA_FRAG, DEEP, SPILL_VERT, SPILL_FRAG, THING_VERT, THING_FRAG, THING_CAST, SAIL_FRAG, paint, clear } from "./ship-sea";
import { people, rowboat, SMALL } from "./ship-crew";
import { Spray, Crown, Gulls } from "./ship-spray";
import { Beam, Fog, Streamer, boards } from "./ship-weather";
import { voyage, read, line, REEF, SIZE, STRIKE, SECOND, ARRIVE, END, LOOP } from "./ship-voyage";

const TOWER = [0.95, 0.215],
  LAMP = SEA + 1.07;

/* how the second one's wheel goes round; where the lighthouse looks: along the rocks, one after the other, just before she needs each */
const HELM = [
  [0, 0],
  [3.0, 0.2],
  [5.0, -7.5],
  [6.2, -2.0],
  [7.3, 8.5],
  [8.6, 3.0],
  [10.3, 7.0],
  [12.4, 0.6],
  [14, 0.2],
];
const aim = (i) => Math.atan2(REEF[i][1] - TOWER[1], REEF[i][0] - TOWER[0]);
const SWEEP = [
  [-1.4, -0.85],
  [0.6, -1.9],
  [2.0, aim(0) - 0.05],
  [3.6, aim(0) + 0.1],
  [5.2, aim(1) - 0.1],
  [6.8, aim(1) + 0.06],
  [9.0, -3.75],
  [10.6, -4.35],
  [14.0, -4.6],
];
const MIRROR = new THREE.Matrix4().makeScale(1, 1, -1),
  BONE_L = 6,
  BONE_R = 12,
  from = new THREE.Vector3();

export default async function make(stage) {
  const { shape, film } = stage;
  const names = ["ship-hull", "ship-rig", "ship-reef", "ship-ground", "ship-tower", "ship-spill", "ship-wheel", "ship-planks", "ship-boat", "ship-oar"],
    who_ = ["captain", "sailor", "man", "woman", "hat", "gull"];
  const [[hull, rig, reef, ground, tower, spill, wheel, planks, skiff, oar], bodies, canvas, shore, lip, acts, hatway] = await Promise.all([
    Promise.all(names.map(shape)),
    Promise.all(who_.map((n) => shape("crew-" + n))),
    ...["ship-canvas", "ship-shore", "ship-lip", "crew-acts", "crew-hatway"].map(film),
  ]);
  const sh = stage.shared,
    fleet = voyage();
  sh.uSpan.value.set(0.1, 3.2);
  /* half floats: an iPhone cannot smooth between full ones */
  const land = Uint16Array.from(shore.land.a, THREE.DataUtils.toHalfFloat);
  const shoreMap = new THREE.DataTexture(land, shore.land.dims[1], shore.land.dims[0], THREE.RedFormat, THREE.HalfFloatType);
  shoreMap.unpackAlignment = 2;
  stage.keep(shoreMap);
  shoreMap.minFilter = shoreMap.magFilter = THREE.LinearFilter;
  shoreMap.needsUpdate = true;
  const skin = { value: stage.skin("stone") };
  /* everything out here shares its weather */
  const sky = {
    ...sh,
    uClock: { value: 0 },
    uHeave: { value: 1 },
    uThick: { value: 0.14 },
    uStorm: { value: 1 },
    uRing: { value: new THREE.Vector4(REEF[2][0] - 0.12, REEF[2][1], 0, 0) },
    uOrb: { value: V(0, 2.6, 0) },
    uSunIs: { value: V(0, 0, 0) },
    uBeamAt: { value: V(TOWER[0], LAMP, TOWER[1]) },
    uBeamTo: { value: V(-1, 0, 0) },
    uBeamIs: { value: V(0, 0, 0) },
    uReef: { value: REEF.map(([x, z, r]) => new THREE.Vector4(x, z, r, 1)) },
    uPanes: { value: 0 },
    uSkin: skin,
    uScale: { value: 1.3 },
    uBump: { value: 0.9 },
    uGrain: { value: 45 },
  };
  const hulls = {
    uHull: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uWay: { value: [new THREE.Vector4(SIZE), new THREE.Vector4(SIZE)] },
    uTrail_: { value: Array.from({ length: 26 }, () => new THREE.Vector4()) },
    uBoil: { value: new THREE.Vector4() },
    uLee: { value: new THREE.Vector2(0, 1) },
    uShore: { value: shoreMap },
  };
  const add = (g, m, order = 0) => {
    const it = new THREE.Mesh(g, m);
    it.frustumCulled = false;
    it.renderOrder = order;
    stage.group.add(it);
    return it;
  };
  const thing = (g, own = {}, defines = {}) => {
    const u = {
      ...sky,
      uMove: { value: new THREE.Matrix4() },
      uBend: { value: new THREE.Vector4(0, 0, 0.15, 0) },
      uTint: { value: V(0.3, 0.05, 0.05) },
      uTint2: { value: V(0.3, 0.05, 0.05) },
      uSoaked: { value: 0 },
      uHole: { value: 0 },
      uSwing: { value: 0 },
      uBreak: { value: new THREE.Matrix3() },
      uFlap: { value: new THREE.Vector3() },
      ...own,
    };
    const it = add(g, paint(u, THING_VERT, THING_FRAG, defines));
    it.userData.u = u;
    const c = new THREE.Mesh(g, paint(u, THING_VERT, THING_CAST, defines));
    c.frustumCulled = false;
    stage.casters.add(c);
    it.userData.caster = c;
    return it;
  };

  /* the painting, the water in the hall, and what falls over its edge */
  const pane = new THREE.PlaneGeometry(2.07, 1.875, 32, 1),
    a = pane.attributes.position,
    uv = pane.attributes.uv,
    tone = new Uint8Array(uv.count * 4);
  for (let i = 0; i < a.count; i++) {
    a.setXYZ(i, a.getX(i) - 0.006, a.getY(i) + 2.057, 0.007 + (a.getX(i) - 0.006) ** 2 / 32);
    tone.set([uv.getX(i) * 255, uv.getY(i) * 255, 0, 0], i * 4);
  }
  pane.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
  const PANE_VERT = SPILL_VERT.replace("attribute vec3 carry;", "").replace("vRest = carry", "vRest = position");
  add(pane, clear({ ...sky, ...hulls, uShafts: { value: 0 } }, PANE_VERT, DEEP), -1);
  add(sheet(lip.edge), paint({ ...sky, ...hulls }, SEA_VERT, SEA_FRAG));
  add(spill, clear(sky, SPILL_VERT, SPILL_FRAG), 1);
  thing(ground, {}, { ROCKS: "", ROCK: "", DRY: "" });
  for (const [x, z, , tall, turn] of REEF)
    thing(reef, {}, { ROCKS: "", ROCK: "" })
      .userData.u.uMove.value.makeRotationY(turn)
      .scale(V(tall, tall, tall))
      .setPosition(x, SEA, z);
  thing(tower, {}, { DRY: "" }).userData.u.uMove.value.makeTranslation(TOWER[0], LAMP - 0.985, TOWER[1]);

  /* the ships: ivory sails and a red band for the proud one, sails of tan bark and a green band for the other */
  const LOOKS = [
    [V(0.8, 0.735, 0.6), V(0.36, 0.045, 0.035)],
    [V(0.29, 0.076, 0.038), V(0.03, 0.105, 0.08)],
  ];
  const ships = fleet.map((way, i) => {
    const own = {
      uTint2: { value: LOOKS[i][1] },
      uSoaked: { value: 0 },
      uHole: { value: 0 },
      uSwing: { value: 0 },
      uBreak: { value: new THREE.Matrix3() },
      uMove: { value: new THREE.Matrix4() },
      uBend: { value: new THREE.Vector4(0, 0, 0.15, 0) },
    };
    const body = [thing(hull, own, i ? { FLOATS: "" } : { FLOATS: "", HOLE: "" }), thing(rig, own, { FLOATS: "", BENDS: "" })];
    const u = body[0].userData.u,
      cloth = new Canvas(canvas, paint({ ...u, uCanvas: { value: LOOKS[i][0] }, uBend: { value: new THREE.Vector4() } }, THING_VERT, SAIL_FRAG));
    stage.group.add(cloth.mesh);
    const c = new THREE.Mesh(cloth.geometry, paint(cloth.mesh.material.uniforms, THING_VERT, THING_CAST));
    c.frustumCulled = false;
    stage.casters.add(c);
    const flag = new Streamer([-0.03, 1.145, 0], 0.27, 0.05),
      helm = thing(wheel, {}, { FLOATS: "" });
    body.push(thing(flag.geometry, { ...own, uBreak: { value: new THREE.Matrix3() } }, { BENDS: "" }), helm);
    const all = [...body, cloth.mesh, c, ...body.map((b) => b.userData.caster)];
    return { way, u, cloth, flag, helm: helm.userData.u.uMove.value, show: (on) => all.forEach((m) => (m.visible = on)) };
  });

  /* the people, the boat they get away in, the boards, the spray, and the air itself */
  const folk = people(thing, Object.fromEntries(who_.map((n, i) => [n, bodies[i]])), acts, hatway.hat, fleet),
    boat = thing(skiff, { uTint2: { value: V(0.3, 0.26, 0.17) } }).userData.u.uMove.value;
  const oars = [0, 1, 2, 3].map(() => thing(oar, {}, {})),
    each = Array.from({ length: 6 }, () => new THREE.Matrix4()),
    burst = thing(planks, { uEach: { value: each } }, { PLANKS: "" });
  const spray = new Spray(stage, sky),
    C = REEF[2];
  /* the blow: up over the bow and back as drops */
  spray.burst(STRIKE - 0.01, 700, C[0] - 0.14, C[1] + 0.02, 0.06, 0.4, 2.25, [-0.16, 0.1]);
  spray.burst(STRIKE + 0.12, 380, C[0] - 0.24, C[1] + 0.1, 0.11, 0.46, 1.55, [-0.2, 0.1]);
  spray.burst(STRIKE + 0.5, 160, C[0] - 0.2, C[1] + 0.02, 0.1, 0.34, 1.0);
  const fell = STRIKE + 0.3 + 1.06;
  spray.burst(fell, 260, 0.28, 0.98, 0.13, 0.34, 1.05);
  spray.burst(10.34, 60, -0.06, 0.8, 0.1, 0.3, 0.5);
  /* water runs off her as her stern climbs, and she goes down in white water */
  const m_ = new THREE.Matrix4(),
    q_ = new THREE.Vector3();
  for (let t = STRIKE + 4.5; t < STRIKE + 7.3; t += 0.035) {
    fleet[0].at(t, t + 21.3, 1, m_);
    for (let k = 0; k < 4; k++) {
      q_.set(-0.63 + 0.42 * spray.chance() ** 1.6, -0.125 + 0.09 * spray.chance() ** 3, (spray.chance() - 0.35) * 0.1).applyMatrix4(m_);
      spray.drip(t, q_);
    }
  }
  for (let k = 0; k < 16; k++) {
    fleet[0].at(STRIKE + 6.5 + k * 0.13, 35, 1, m_);
    q_.set(-0.1 - 0.02 * k, 0, 0).applyMatrix4(m_);
    spray.burst(STRIKE + 6.5 + k * 0.13, 105, q_.x, Math.min(0.95, q_.z), 0.17, 0.34, 0.8 + 0.75 * Math.sin((k / 15) * Math.PI));
  }
  /* the sea on the last rock, for ever */
  for (const [t, up, again] of [
    [0.4, 0.62, 5.3],
    [2.7, 0.45, 4.1],
    [3.6, 0.78, 8.7],
  ])
    spray.burst(t, 34, C[0] - 0.02, C[1] - 0.1, 0.08, 0.2, up, [0.02, 0.05], again);
  spray.done();
  const crown = new Crown(stage, sky, [C[0] - 0.16, SEA, C[1] - 0.06]),
    birds = new Gulls(thing, bodies[5], C),
    broken = new THREE.Matrix4(),
    LEAN = new THREE.Vector3(0.76, 0, -0.65);
  const lampBeam = new Beam(stage, sky, [0.035, 0.46], 5.2, 2.6),
    shafts = [0, 1, 2].map((i) => new Beam(stage, sky, [0.1, 0.62 + 0.12 * i], 7.5, 0.9, 0.07)),
    fog = new Fog(stage, sky, 26);
  const spin_ = new THREE.Matrix4(),
    hand = new THREE.Vector3(),
    way_ = new THREE.Vector3(),
    side_ = new THREE.Vector3(),
    up_ = new THREE.Vector3();

  const play = (t, day, real, wake) => {
    const all = real - 1.3 * smooth(real, 4.6, 8.8); /* time goes gently while he bows */
    const now = all <= END ? all : END + ((all - END) % LOOP),
      first = now < SECOND,
      who = first ? 0 : 1,
      seen = ease((wake - 0.6) / 0.35);
    const rough = line(now, [
        [0, 0.95],
        [STRIKE, 1.1],
        [15, 1.0],
        [ARRIVE - 3, 0.85],
        [ARRIVE + 1, 0.42],
      ]),
      clock = real + 20;
    sky.uClock.value = clock;
    sky.uHeave.value = rough;
    sky.uThick.value = mix(mix(0.3, 0.2, smooth(now, SECOND - 1, SECOND + 2)), 0.16, smooth(now, ARRIVE - 5, ARRIVE)) * mix(0.8, 1, day);
    ships.forEach((s, i) => {
      const on = i === 0 ? true : now > SECOND - 0.5;
      s.show(on);
      if (!on) {
        hulls.uWay.value[i].w = 0;
        return;
      }
      const at = s.way.at(now, clock, rough, s.u.uMove.value);
      if (i) s.u.uMove.value.multiply(MIRROR); /* her yards are braced the other way */
      const whip = read(s.way.whip, now),
        go = Math.min(1, read(s.way.fast, now) / 0.55);
      s.u.uBend.value.x = whip;
      s.u.uSoaked.value = i === 0 ? smooth(now, STRIKE + 4, STRIKE + 8) : 0;
      s.u.uHole.value = i === 0 && now > STRIKE + 0.04 ? 1 : 0;
      s.flag.lay(
        clock,
        i === 0
          ? line(now, [
              [STRIKE, 1],
              [STRIKE + 1.5, 0.55],
              [STRIKE + 6, 0.35],
              [STRIKE + 9, 0.12],
            ])
          : line(now, [
              [ARRIVE - 2, 1],
              [ARRIVE + 1, 0.62],
            ]),
        0.22
      );
      s.helm.copy(s.u.uMove.value).multiply(
        spin_
          .makeRotationX(
            i === 0
              ? line(now, [
                  [1, 0.2],
                  [3, -0.3],
                  [STRIKE, 0.5],
                  [STRIKE + 0.7, 5.5],
                  [STRIKE + 2.5, 4.2],
                ])
              : line(now - SECOND, HELM)
          )
          .setPosition(-0.316, 0.262, 0)
      );
      const angle = i ? 0 : read(s.way.broke, now);
      let fall = null;
      if (angle > 0.001) {
        broken.makeRotationAxis(LEAN, angle);
        s.u.uBreak.value.setFromMatrix4(broken);
        fall = s.u.uBreak.value.elements;
      } else s.u.uBreak.value.identity();
      if (!i) {
        const e = now - STRIKE;
        s.u.uSwing.value = e < 0 ? 0.05 * Math.sin(clock * 1.6) : 0.95 * Math.exp(-e * 0.75) * Math.sin(e * 8.2);
      }
      /* once she is in, her lower sails are taken in, one after the other */
      const taken = i ? [1.6, 0, 0.6, 0, 0, 0].map((d, k) => (k !== 0 && k !== 2 ? 0 : smooth(all, ARRIVE + d - 0.6, ARRIVE + d + 1.2))) : null;
      s.cloth.lay(clock, read(s.way.fill, now), read(s.way.flap, now), whip, fall, taken);
      hulls.uHull.value[i].set(at.x, at.z, at.c, at.q);
      hulls.uWay.value[i].set(SIZE, go, 0, i === 0 ? 1 - smooth(now, STRIKE + 4.2, STRIKE + 5.6) : 1);
    });
    folk.play(
      now,
      all,
      ships.map((s) => s.u.uMove.value),
      (rowboat(now, all, clock, rough, ships[0].u.uMove.value, boat), boat),
      now > SECOND - 0.5
    );
    /* the oars go where the hands take them */
    const out = smooth(now, 12.6, 13.4) * (1 - smooth(all, 41, 42));
    oars.forEach((o, i) => {
      const p = folk.rowers[i >> 1],
        sz = i % 2 ? 1 : -1,
        seat = folk.seats[i >> 1][0],
        m = o.userData.u.uMove.value,
        h = p.spot(i % 2 ? BONE_L : BONE_R, sz === 1 ? 0.42 : -0.42, 0.93, 0.04);
      const hx = seat - (h[2] * SMALL) / 0.92,
        hy = -0.003 + (h[1] * SMALL) / 0.92,
        lock = [seat - 0.045, 0.05, sz * 0.062];
      hand.set(hx, hy, sz * 0.016);
      way_.set(lock[0] - hx, (lock[1] - hy) * 1.25, lock[2] - hand.z).normalize();
      if (out < 1) way_.lerp(side_.set(-0.985, 0.0, 0.17 * sz), 1 - out).normalize();
      side_.set(0, 1, 0).cross(way_).normalize();
      up_.crossVectors(way_, side_);
      m.makeBasis(side_, up_, way_).setPosition(lock[0], lock[1], lock[2]).premultiply(boat);
    });
    const bow = ships[0].u.uMove.value;
    hand.set(0.55, 0.05, 0.11).applyMatrix4(bow);
    if (now < STRIKE) from.set(-0.095 + 0.55 * 0.935, SEA + 0.05, 0.47 + 0.3);
    boards(now - STRIKE, clock, rough, [from.x, from.y, from.z], each);
    burst.visible = burst.userData.caster.visible = now > STRIKE;
    spray.u.uNow.value = now;
    spray.u.uTall.value = fog.u.uTall.value = stage.tall;
    crown.u.uNow.value = now - STRIKE;
    crown.mesh.visible = now > STRIKE && now < STRIKE + 2.2;
    birds.play(now, all);
    {
      const e = now - STRIKE;
      sky.uRing.value.z = 0.1 + 0.62 * e;
      sky.uRing.value.w = e > 0 && e < 3.2 ? 0.05 * smooth(e, 0, 0.12) * Math.exp(-e * 0.75) * (1 - smooth(e, 2.2, 3.2)) : 0;
    }
    /* where she goes down the water boils */
    const gone =
      (0.75 * smooth(now, STRIKE + 3.8, STRIKE + 5.6) + 1.25 * smooth(now, STRIKE + 6.6, STRIKE + 7.4)) * (1 - 0.95 * smooth(now, STRIKE + 8.4, STRIKE + 12));
    hand.set(0.02, 0.0, 0).applyMatrix4(bow);
    hulls.uBoil.value.set(hand.x, Math.min(hand.z, 0.95), 0.26 + 0.3 * smooth(now, STRIKE + 6.6, STRIKE + 8.4), gone);
    /* the wake she leaves */
    const s = fleet[who],
      stop = first ? STRIKE : ARRIVE;
    hulls.uTrail_.value.forEach((p, k) => {
      const old = k * 0.16 + 0.02,
        at = now - old,
        on = at > (first ? -2 : SECOND - 1) ? 1 : 0,
        yaw = read(s.yaw, Math.max(0, at)),
        run = read(s.fast, Math.max(0, at));
      const back = 0.5 * SIZE;
      p.set(
        read(s.x, Math.max(0, at)) - Math.cos(yaw) * back,
        read(s.z, Math.max(0, at)) + Math.sin(yaw) * back,
        0.045 + 0.03 * old,
        on * Math.min(1, run / 0.4) * Math.exp(-old / 1.8) * (at < stop + 0.2 ? 1 : 0)
      );
    });
    hulls.uLee.value.y = 0.8;

    /* light: the sun, or the moon, goes from one side of the painting to the other behind the fog; the lighthouse turns */
    const go = Math.min(1, now / ARRIVE),
      orb = sky.uOrb.value.set(mix(-0.85, 0.62, go), 2.5 + 0.22 * Math.sin(Math.PI * go), 0);
    const storm = 1 - smooth(now, SECOND + 5.5, SECOND + 11.5);
    sky.uStorm.value = storm;
    sky.uSunIs.value
      .set(mix(0.16, mix(1.95, 0.4, storm), day), mix(0.21, mix(1.42, 0.45, storm), day), mix(0.29, mix(0.86, 0.5, storm), day))
      .multiplyScalar(seen);
    const lit_ = smooth(now, SECOND - 1.4, SECOND + 0.2),
      lamp = lit_ * (1 - 0.9 * smooth(now, SECOND + 9.3, SECOND + 10.3) * (1 - smooth(now, ARRIVE + 1.0, ARRIVE + 3.5))),
      turn = line(now - SECOND, SWEEP) + Math.max(0, all - ARRIVE - 1) * 0.55,
      to = sky.uBeamTo.value.set(Math.cos(turn), 0, Math.sin(turn));
    sky.uBeamIs.value.set(1.0, 0.8, 0.48).multiplyScalar(lamp * mix(5.0, 1.0 + 3.0 * storm, day) * seen);
    sky.uPanes.value = lamp * mix(3.2, 1.6, day);
    sh.uGlowAt.value.set(TOWER[0], LAMP, TOWER[1] + 0.05);
    sh.uGlowIs.value.set(1, 0.74, 0.42).multiplyScalar(lamp * mix(0.3, 0.1, day));
    const reach = 0.75;
    sh.uGlowAt2.value.set(TOWER[0] + to.x * reach, LAMP - 0.15, Math.max(0.16, TOWER[1] + to.z * reach));
    sh.uGlowIs2.value.set(1, 0.78, 0.46).multiplyScalar(lamp * mix(0.55, 0.05 + 0.12 * storm, day) * seen);
    lampBeam.u.uFrom.value.set(TOWER[0], LAMP, TOWER[1]);
    lampBeam.u.uTo.value.set(to.x, -0.13, to.z);
    lampBeam.u.uGives.value.set(1.0, 0.8, 0.5).multiplyScalar(lamp * mix(0.62, 0.2 + 0.42 * storm, day) * (1 + 1.5 * Math.max(0, -to.z)) * seen);
    lampBeam.u.uFade.value = 2.6 - 1.5 * Math.max(0, -to.z);
    lampBeam.mesh.visible = lamp > 0.01;
    shafts.forEach((b, i) => {
      b.mesh.visible = day > 0.02;
      b.u.uFrom.value.set(orb.x * 2.1 + (i - 1) * 0.5, 4.9, -5.2 + i * 0.7);
      b.u.uTo.value.set((i - 1) * 0.24 - orb.x * 0.3 + 0.05 * Math.sin(all * 0.13 + i), -1, 0.32);
      b.u.uGives.value.set(1.0, 0.86, 0.64).multiplyScalar(day * seen * (1 - 0.72 * storm) * (0.135 + 0.04 * Math.sin(all * 0.31 + i * 2.1)));
    });
    fog.u.uMuch.value = seen * mix(0.2, 0.24, day);
    sh.uPaneAt.value.set(orb.x, orb.y, 0.02);
    sh.uPaneSun.value
      .set(mix(0.4, mix(2.3, 0.9, storm), day), mix(0.54, mix(1.75, 1.0, storm), day), mix(0.78, mix(1.15, 1.1, storm), day))
      .multiplyScalar(seen);
    sh.uPaneSky.value
      .set(mix(0.1, mix(0.9, 0.42, storm), day), mix(0.15, mix(0.84, 0.5, storm), day), mix(0.23, mix(0.76, 0.58, storm), day))
      .multiplyScalar(seen);
    sh.uKey.value = mix(1, 0.55, wake);
    sh.uDim.value = mix(1, 0.86, wake);
  };
  return { long: 1e5, still: ARRIVE + 5.4, once: true, wall: 0.8, play };
}

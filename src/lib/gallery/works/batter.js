/* One batter, seen from behind home plate; the pitcher stands far off inside the painting and throws out of it, toward us. He hits the same straight pitch
   every time. On game day it drops, and he swings where it always was. Then every pitch is different, and he learns to look; and when the low one comes
   again, it goes over the stands. */
import { THREE, V, clamp, mix, row, smooth } from "./kit";
import { VERT } from "./form";
import { PARK } from "./ballpark";
import { Grains } from "./soft";

const ROBE = { CLOTH: "", ROBE: "" };
const OF = {
  skin: { defines: { FLESH: "" }, base: V(0.56, 0.305, 0.185), rough: [0.42, 0.56], bump: 0.07, grain: 260 },
  blue: { defines: { ...ROBE, TRIM: 1 }, base: V(0.022, 0.058, 0.2), rough: [0.86, 0.9], bump: 0.13, grain: 170 },
  rust: { defines: { ...ROBE, TRIM: 1 }, base: V(0.4, 0.085, 0.022), rough: [0.86, 0.9], bump: 0.13, grain: 170 },
  cap: { defines: ROBE, base: V(0.4, 0.085, 0.022), rough: [0.86, 0.9], bump: 0.13, grain: 170 },
  cream: { defines: { ...ROBE, TRIM: 2 }, base: V(0.66, 0.63, 0.56), rough: [0.86, 0.9], bump: 0.12, grain: 170 },
  shoes: { defines: ROBE, base: V(0.036, 0.03, 0.028), rough: [0.42, 0.6], bump: 0.2, grain: 130 },
  gloves: { defines: ROBE, base: V(0.62, 0.55, 0.44), rough: [0.55, 0.7], bump: 0.24, grain: 130 },
  mitt: { defines: ROBE, base: V(0.27, 0.12, 0.045), rough: [0.5, 0.7], bump: 0.24, grain: 110 },
  shell: { defines: { PEN: "" }, base: V(0.02, 0.05, 0.17), deep: V(0.1, 0.1, 0.1), rough: [0.16, 0.4], bump: 0, grain: 60 },
  rubber: { defines: { PEN: "" }, base: V(0.86, 0.84, 0.79), deep: V(0.1, 0.1, 0.1), rough: [0.5, 0.6], bump: 0.1, grain: 60 },
  ash: { defines: { WOOD: "" }, base: V(1.25, 1.12, 0.95), rough: [0.4, 0.5], bump: 0.05, grain: 60 },
  ball: { defines: { BALL: "" }, base: V(0.9, 0.88, 0.82), deep: V(0.62, 0.03, 0.02), rough: [0.5, 0.6], bump: 0.05, grain: 240 },
};

const plain = (g, tone) => {
  const n = g.attributes.position.count,
    a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) a.set(tone, i * 4);
  g.setAttribute("tone", new THREE.BufferAttribute(a, 4));
  return g;
};

/** Home plate: five sides, its point toward the catcher. */
function plate([x, y, z], s) {
  const h = 0.216 * s,
    p = new THREE.Shape();
  for (const [i, [a, b]] of [
    [-h, h],
    [h, h],
    [h, 0],
    [0, -h],
    [-h, 0],
  ].entries())
    p[i ? "lineTo" : "moveTo"](a, b);
  const g = new THREE.ExtrudeGeometry(p, { depth: 0.01, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.007, bevelSegments: 3 });
  g.rotateX(-Math.PI / 2).translate(x, y - 0.006, z);
  g.name = "plate";
  return plain(g, [255, 255, 0, 0]);
}

/* The way a ball has come: a soft white streak, thicker toward it, with the red of its seams along both edges. */
const WAY_VERT = /* glsl */ `
attribute vec3 next;
attribute vec3 how; /* which edge, how thick, how far along */
varying vec2 vOn;
void main() {
  mat4 m = projectionMatrix * modelViewMatrix;
  vec4 a = m * vec4(position, 1.0), b = m * vec4(next, 1.0);
  vec2 wide = vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0), d = normalize((b.xy / b.w - a.xy / a.w) * wide + 1e-6);
  a.xy += vec2(-d.y, d.x) / wide * how.x * how.y * projectionMatrix[1][1];
  vOn = how.xz;
  gl_Position = a;
}`;
const WAY_FRAG = /* glsl */ `
precision highp float;
uniform float uDay;
uniform vec3 uRun; /* from where to where along it the ball has left it (past one: the ball is gone, and its end goes soft), and how much of it is left */
varying vec2 vOn;
void main() {
  float x = abs(vOn.x), k = vOn.y, core = smoothstep(1.0, 0.55, x), seam = exp(-pow((x - 0.70) / 0.13, 2.0));
  if (k > uRun.y) discard;
  float a = core * smoothstep(0.0, 0.05, k) * smoothstep(uRun.x - 0.30, uRun.x + 0.12, k) * mix(0.72, 0.95, k) * uRun.z * mix(1.0, smoothstep(1.0, 0.72, k), clamp(uRun.y - 1.0, 0.0, 1.0));
  vec3 c = mix(mix(vec3(0.80, 0.84, 0.92), vec3(1.0), uDay), vec3(0.72, 0.08, 0.05), seam * 0.62);
  gl_FragColor = vec4(c * a, a);
}`;
function ways(stage, line, n) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    const j = Math.min(i, n - 2) * 4,
      at = line.subarray(i * 4, i * 4 + 4),
      to = i < n - 1 ? line.subarray(j + 4, j + 7) : at.map((v, k) => 2 * v - line[j + k]);
    for (const e of [-1, 1]) rows.push([...at.subarray(0, 3), to[0], to[1], to[2], e, at[3] * mix(0.45, 0.86, i / (n - 1)), i / (n - 1)]);
  }
  const g = new THREE.BufferGeometry(),
    pick = (from) => new THREE.BufferAttribute(Float32Array.from(rows.flatMap((r) => r.slice(from, from + 3))), 3),
    index = [];
  g.setAttribute("position", pick(0));
  g.setAttribute("next", pick(3));
  g.setAttribute("how", pick(6));
  for (let i = 0; i < n - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  g.setIndex(index);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      vertexShader: WAY_VERT,
      fragmentShader: WAY_FRAG,
      uniforms: { uDay: stage.shared.uDay, uRun: { value: V(0, 0, 0) } },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  stage.group.add(m);
  return m;
}

/** Between which two of its pictures a track is at t: some are close together, some far apart. */
function between(when, t) {
  let a = 0,
    b = when.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (when[m] <= t) a = m;
    else b = m;
  }
  return a + clamp((t - when[a]) / (when[b] - when[a]));
}

export default async function make(stage) {
  const [rock, skin, shirt, pants, shoes, gloves, helmet, cap, mitt, bat, run] = await Promise.all([
    ...["rock", "skin", "shirt", "pants", "shoes", "gloves", "helmet", "cap", "mitt", "bat"].map((n) => stage.shape(`bat-${n}`)),
    stage.film("bat-film"),
  ]);
  const { shared, small } = stage,
    place = run.place.a,
    [X, FLOOR, Z] = place,
    S = place[6],
    [END, LOOP, RISE, RISEN, GAME, SITS, EMPTY, GONE, AGAIN, BACK, LAST] = run.beats.a;

  /* ---- the ground and the plate */
  stage.put(rock, "rock", { defines: { INFIELD: "" }, own: { uHome: { value: new THREE.Vector4(X, FLOOR, Z, S) } } });
  stage.put(plate([X, FLOOR, Z], S), OF.rubber);
  await stage.breathe();

  /* ---- the batter; and the pitcher, as far off as a real one */
  const mood = { value: 0 },
    face = { uMood: mood, uFace: { value: new THREE.Matrix4().set(...run.face.a, 0, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(1 / S, 1 / S, 1 / S)) } },
    joints = run.his.dims[1],
    gold = { uTrim: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...run.trim.a.subarray(i * 4, i * 4 + 4))) } },
    own = (k) => (k === OF.skin ? face : "TRIM" in k.defines ? gold : {}),
    his = [
      [skin, OF.skin],
      [shirt, OF.blue],
      [pants, OF.cream],
      [shoes, OF.shoes],
      [gloves, OF.gloves],
      [helmet, OF.shell],
    ].map(([g, k]) => stage.body(g, k, own(k), joints).userData),
    him = his.map((m) => m.bones),
    /* how his skin, his shirt and his pants give in every picture */
    gives = [run.soft_skin, run.soft_shirt, run.soft_pants].map((r) => [r, new Float32Array(r.dims[1])]),
    /* the weather he stands in: below nought it is brighter than the hour, which at night is the floodlights */
    light = { value: 0 },
    far = { uStorm: light, uPainter: { value: V(...place.subarray(3, 6)) } },
    other = [
      [skin, OF.skin],
      [shirt, OF.rust],
      [pants, OF.cream],
      [shoes, OF.shoes],
      [mitt, OF.mitt],
      [cap, OF.cap],
    ].map(([g, k]) => stage.body(g, k, { ...far, ...own(k) }, joints, { THROUGH: "", HAZE: "120.0", STANDS: "13.7" }).userData.bones),
    wood = stage.put(bat, OF.ash),
    swung = new Float32Array(12);

  /* ---- the ball, never more than one; and the way of every flight */
  const round = plain(new THREE.IcosahedronGeometry(1, small ? 8 : 14), [255, 255, 0, 0]);
  round.name = "ball";
  const ball = stage.put(round, OF.ball),
    [count, n] = run.ways.dims,
    fine = run.along.dims[1] - 1,
    flights = Array.from({ length: count }, (_, i) => {
      const [kind, from, to] = run.flights.a.subarray(i * 3, i * 3 + 3),
        line = run.ways.a.subarray(i * n * 4, (i + 1) * n * 4);
      return { kind, from, to, line, along: run.along.a.subarray(i * (fine + 1), (i + 1) * (fine + 1)), way: ways(stage, line, n) };
    }),
    at = V(0, 0, 0),
    size = V(0, 0, 0),
    spun = new THREE.Quaternion(),
    round_ = V(0.93, 0.24, -0.28).normalize();
  const point = (line, k, j) => {
    const f = k * (n - 1),
      i = Math.min(n - 2, Math.floor(f));
    return mix(line[i * 4 + j], line[i * 4 + 4 + j], f - i);
  };

  /* ---- the painting */
  const orb = { value: V(-0.62, 2.62, 0) },
    full = { value: 0 },
    cheer = { value: 0 },
    groan = { value: 0 };
  const sky = new THREE.Mesh(
    stage.pane(),
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: PARK,
      side: THREE.DoubleSide,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        ...shared,
        uMove: { value: new THREE.Matrix4() },
        uNear: { value: 0 },
        uSun: { value: V(0, 0, 1) },
        uOrb: orb,
        uFull: full,
        uCheer: cheer,
        uGroan: groan,
      },
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -4;
  stage.group.add(sky);

  /* ---- the dust: a little under every step into a swing, a cloud where he sits down */
  const dust = new Grains(stage),
    puff = (t, [x, y, z], many, wide, high) =>
      dust.burst(t, V(x, y, z), Math.round(many * (small ? 0.6 : 1)), (t_, p, d1, d0) => {
        const a = d0() * 6.283,
          r = Math.sqrt(d0());
        dust.add(
          t_ + 0.05 * d0(),
          [p.x + 0.4 * wide * r * Math.cos(a), p.y + 0.01, p.z + 0.4 * wide * r * Math.sin(a)],
          [wide * r * Math.cos(a) * 2.2, high * (0.4 + 0.6 * d0()), wide * r * Math.sin(a) * 1.6 + 0.03 * d1()],
          0.5 + 0.7 * d0(),
          (0.016 + 0.022 * d0()) * (many > 30 ? 2.4 : 1.2),
          0.55,
          4.5,
          0
        );
      });
  for (const f of flights) if (f.kind === 0) puff(f.to - 0.24, run.steps.a, 9, 0.05, 0.13);
  const [sx, sy, sz] = run.sits.a;
  puff(SITS, [sx, sy, sz], 120, 0.36, 0.6);
  puff(SITS + 0.03, [sx, sy, sz + 0.2], 130, 0.34, 0.5); /* and on the visitor's side of him */
  dust.done();

  return {
    long: END + LOOP,
    still: LAST + 0.92,
    once: true,
    play(t, day, all) {
      const now = all <= END ? all : END + ((all - END) % LOOP);
      let f = between(run.when.a, now);
      row(run.his, f, him[0]);
      for (const b of him.slice(1)) b.set(him[0]);
      gives.forEach(([r, much], i) => {
        row(r, f, much);
        his[i].gives(much);
      });
      row(run.bat, f, swung);
      wood.material.uniforms.uMove.value.set(...swung, 0, 0, 0, 1);
      f = between(run.when2.a, now);
      row(run.pitcher, f, other[0]);
      for (const b of other.slice(1)) b.set(other[0]);

      let flies = false;
      for (const { kind, from, to, line, along, way } of flights) {
        const past = all - to,
          /* a pitch leaves its way behind for a moment; the last one, over the stands, for longer */
          stays = kind === 0 ? [0.45, 1.2] : from === LAST ? [1.0, 2.4] : [0, 0.45],
          left = all < from ? 0 : 1 - smooth(past, ...stays),
          run_ = way.material.uniforms.uRun.value;
        way.visible = left > 0 && kind < 2;
        if (!left) continue;
        const s = clamp((all - from) / (to - from)) * fine,
          i = Math.min(fine - 1, Math.floor(s)),
          k = mix(along[i], along[i + 1], s - i);
        run_.set(kind === 1 && from !== LAST ? k - 0.35 : -0.4, k + clamp(past / 0.12), left);
        if (all >= to) continue;
        flies = true;
        at.set(point(line, k, 0), point(line, k, 1), point(line, k, 2));
        size.setScalar(point(line, k, 3));
        ball.material.uniforms.uMove.value.compose(at, spun.setFromAxisAngle(round_, all * (kind === 1 ? -17 : 21)), size);
      }
      ball.visible = ball.userData.caster.visible = flies;

      dust.u.uClock.value = now;
      dust.u.uTall.value = stage.tall;
      dust.u.uLive.value = all <= END ? 1 : 0;
      dust.u.uDust.value.set(1.05, 1.0, 0.96).multiplyScalar(mix(2.1, 1, day)); /* dry clay, in the lamps' light by night */

      /* he practices on an empty field; for the game the stands come up, and they take it as he does */
      const g = smooth(all, RISE, RISEN) * (1 - smooth(all, EMPTY, GONE)) + smooth(all, AGAIN, BACK);
      full.value = g;
      light.value = -6 * g * (1 - day);
      mood.value = mix(0.5, -1, smooth(all, GAME + 0.1, GAME + 0.4)) + 0.6 * smooth(all, GONE, GONE + 1.2) + 1.4 * smooth(all, LAST + 0.1, LAST + 0.6);
      groan.value = smooth(all, GAME + 0.12, GAME + 0.5) * (1 - smooth(all, EMPTY, GONE));
      cheer.value =
        0.3 * smooth(all, RISE + 0.6, RISEN) * (1 - smooth(all, GAME - 1.1, GAME - 0.5)) +
        0.3 * smooth(all, AGAIN + 0.6, BACK) * (1 - smooth(all, LAST - 1.0, LAST - 0.4)) +
        smooth(all, LAST + 0.1, LAST + 0.7) *
          (1 -
            (0.36 + 0.2 * Math.cos(((all - END) / LOOP) * 4 * Math.PI)) * smooth(all, END - 1.6, END)); /* and it comes in waves as long as he stands there */
      shared.uPaneAt.value.set(mix(orb.value.x, 0, g), mix(orb.value.y, 2.7, g), 0.04);
      shared.uPaneSun.value.set(mix(0.5, 1.0, day), mix(0.68, 0.86, day), mix(1.0, 0.66, day)).multiplyScalar(mix(mix(0.45, 1.3, g), mix(2.3, 1.9, g), day));
      shared.uPaneSky.value.set(mix(0.1, 0.8, day), mix(0.15, 0.86, day), mix(0.27, 0.86, day)).multiplyScalar(mix(mix(0.9, 2.3, g), 1.0, day));
      shared.uDim.value = 1;
    },
  };
}

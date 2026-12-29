/* One batter, seen from behind home plate; the pitcher stands far off inside the painting and throws out of it, toward us. He hits the same straight pitch
   every time. On game day it drops, and he swings where it always was. Then every pitch is different, and he learns to look; and when the low one comes
   again, it goes over the stands.
   So far these are the four moments that show how it stands in its frame, each held for HOLD seconds; what moves between them is not made yet. */
import { THREE, V, mix } from "./kit";
import { VERT } from "./form";
import { PARK } from "./ballpark";

const HOLD = 4;
const ROBE = { CLOTH: "", ROBE: "" };
const OF = {
  skin: { defines: { BRONZE: "" }, base: V(0.6, 0.35, 0.185), deep: V(0.3, 0.165, 0.09), rough: [0.36, 0.56], bump: 0.1, grain: 70 },
  blue: { defines: ROBE, base: V(0.022, 0.058, 0.2), rough: [0.86, 0.9], bump: 0.13, grain: 170 },
  rust: { defines: ROBE, base: V(0.4, 0.085, 0.022), rough: [0.86, 0.9], bump: 0.13, grain: 170 },
  cream: { defines: ROBE, base: V(0.66, 0.63, 0.56), rough: [0.86, 0.9], bump: 0.12, grain: 170 },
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
varying vec2 vOn;
void main() {
  float x = abs(vOn.x), k = vOn.y, core = smoothstep(1.0, 0.55, x), seam = exp(-pow((x - 0.70) / 0.13, 2.0));
  float a = core * smoothstep(0.0, 0.10, k) * mix(0.72, 0.95, k);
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
      uniforms: { uDay: stage.shared.uDay },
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

export default async function make(stage) {
  const [rock, skin, shirt, pants, shoes, gloves, helmet, cap, mitt, bat, run] = await Promise.all([
    ...["rock", "skin", "shirt", "pants", "shoes", "gloves", "helmet", "cap", "mitt", "bat"].map((n) => stage.shape(`bat-${n}`)),
    stage.film("bat-film"),
  ]);
  const { shared, small } = stage,
    place = run.place.a,
    [X, FLOOR, Z] = place,
    S = place[6],
    [moments, most, n] = run.paths.dims;

  /* ---- the ground and the plate */
  stage.put(rock, "rock", { defines: { INFIELD: "" }, own: { uHome: { value: new THREE.Vector4(X, FLOOR, Z, S) } } });
  stage.put(plate([X, FLOOR, Z], S), OF.rubber);
  await stage.breathe();

  /* ---- the batter; and the pitcher, as far off as a real one */
  const him = [
      [skin, OF.skin],
      [shirt, OF.blue],
      [pants, OF.cream],
      [shoes, OF.shoes],
      [gloves, OF.gloves],
      [helmet, OF.shell],
    ].map(([g, k]) => stage.body(g, k).userData.bones),
    /* the weather he stands in: below nought it is brighter than the hour, which at night is the floodlights */
    light = { value: 0 },
    far = { uStorm: light, uPainter: { value: V(...place.subarray(3, 6)) } },
    other = [
      [skin, OF.skin],
      [shirt, OF.rust],
      [pants, OF.cream],
      [shoes, OF.shoes],
      [mitt, OF.mitt],
      [cap, OF.rust],
    ].map(([g, k]) => stage.body(g, k, far, 16, { THROUGH: "", HAZE: "120.0", STANDS: "13.7" }).userData.bones),
    wood = stage.put(bat, OF.ash);

  /* ---- the balls, and the way each has come */
  const round = plain(new THREE.IcosahedronGeometry(1, small ? 8 : 14), [255, 255, 0, 0]),
    turned = [
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.5, 0.35)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, -0.3, 0.9)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 1.1, 0.2)),
    ];
  round.name = "ball";
  const balls = Array.from({ length: moments }, (_, m) =>
    Array.from({ length: most }, (_, i) => {
      const line = run.paths.a.subarray((m * most + i) * n * 4, (m * most + i + 1) * n * 4),
        end = line.subarray((n - 1) * 4);
      if (!end[3]) return [];
      const ball = stage.put(round, OF.ball);
      ball.material.uniforms.uMove.value.compose(V(end[0], end[1], end[2]), turned[i], V(end[3], end[3], end[3]));
      return [ball, ball.userData.caster, ways(stage, line, n)];
    }).flat()
  );

  /* ---- the painting */
  const orb = { value: V(-0.62, 2.62, 0) },
    full = { value: 0 },
    cheer = { value: 0 };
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
      uniforms: { ...shared, uMove: { value: new THREE.Matrix4() }, uNear: { value: 0 }, uSun: { value: V(0, 0, 1) }, uOrb: orb, uFull: full, uCheer: cheer },
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -4;
  stage.group.add(sky);

  return {
    long: HOLD * moments,
    still: HOLD * (moments - 0.5),
    once: true,
    play(t, day, all) {
      const m = Math.min(moments - 1, Math.max(0, Math.floor(all / HOLD))),
        game = m % 2;
      for (const [bones, reel] of [
        [him, run.his],
        [other, run.pitcher],
      ])
        for (const b of bones) b.set(reel.a.subarray(m * reel.row, (m + 1) * reel.row));
      const w = run.bat.a.subarray(m * 12, m * 12 + 12);
      wood.material.uniforms.uMove.value.set(...w, 0, 0, 0, 1);
      balls.forEach((of, i) => of.forEach((o) => (o.visible = i === m)));

      /* practice is on an empty field, the game before full stands; they go wild at the end */
      full.value = game;
      light.value = -6 * game * (1 - day);
      cheer.value = m === moments - 1 ? 1 : 0;
      shared.uPaneAt.value.set(mix(orb.value.x, 0, game), mix(orb.value.y, 2.7, game), 0.04);
      shared.uPaneSun.value
        .set(mix(0.5, 1.0, day), mix(0.68, 0.86, day), mix(1.0, 0.66, day))
        .multiplyScalar(mix(mix(0.45, 1.3, game), mix(2.3, 1.9, game), day));
      shared.uPaneSky.value.set(mix(0.1, 0.8, day), mix(0.15, 0.86, day), mix(0.27, 0.86, day)).multiplyScalar(mix(mix(0.9, 2.3, game), 1.0, day));
      shared.uDim.value = 1;
    },
  };
}

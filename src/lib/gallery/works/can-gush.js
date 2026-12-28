/* The whole can at once: how the water leaves it, falls and breaks up. */
import { THREE, V, clamp, row, FPS } from "./kit";
import { LOOSE } from "./can-paint";
import { G } from "./drops";

export function gush({ run, can, clear, FLOOR, DUMP, DRY }) {
  /* ---- the great gush: rings of water, each let go at its own moment over the lowest point of the rim, each falling on its own */
  const [CR, CH] = can.size.a,
    RINGS = 54,
    AROUND = 26,
    T0 = DUMP + 0.02,
    T1 = DRY - 0.05,
    lip = [];
  for (let i = 0; i < RINGS; i++) {
    const t = T0 + ((T1 - T0) * i) / (RINGS - 1),
      q = row(run.can_a, t * FPS, new Float32Array(12)),
      was = row(run.can_a, (t - 0.05) * FPS, new Float32Array(12));
    const spot = (m, out) => {
      const c = V(m[1] * CH + m[3], m[5] * CH + m[7], m[9] * CH + m[11]),
        X = V(m[0], m[4], m[8]),
        Z = V(m[2], m[6], m[10]),
        d = Math.hypot(X.y, Z.y) || 1;
      return out
        .copy(c)
        .addScaledVector(X, (-X.y / d) * CR * 0.62)
        .addScaledVector(Z, (-Z.y / d) * CR * 0.62);
    };
    const p = spot(q, V(0, 0, 0)),
      o = spot(was, V(0, 0, 0)),
      Y = V(q[1], q[5], q[9]).normalize(),
      hard = 0.42 * Math.exp(-i / 16) + 0.16;
    lip.push({
      t,
      p,
      w: p
        .clone()
        .sub(o)
        .multiplyScalar(20 * 0.55)
        .addScaledVector(Y, hard),
      side: V(q[0], q[4], q[8]).normalize(),
      much: 0.082 * Math.pow(Math.sin(Math.PI * Math.pow((i + 0.35) / (RINGS + 0.2), 0.55)), 0.6),
    });
  }
  for (const r of lip) {
    const low = FLOOR + 0.004,
      h = r.p.y - low;
    r.life = (r.w.y + Math.sqrt(Math.max(0.0001, r.w.y * r.w.y + 2 * G * h))) / G;
  }
  const gushG = new THREE.BufferGeometry(),
    GN = RINGS * (AROUND + 1),
    gp = new Float32Array(GN * 3),
    gn = new Float32Array(GN * 3),
    gt = new Uint8Array(GN * 4),
    gr = [];
  for (const [k, v, s] of [
    ["position", gp, 3],
    ["normal", gn, 3],
    ["tone", gt, 4],
  ])
    gushG.setAttribute(k, new THREE.BufferAttribute(v, s));
  for (let i = 0; i < RINGS - 1; i++)
    for (let j = 0; j < AROUND; j++) {
      const p = i * (AROUND + 1) + j,
        q = p + AROUND + 1;
      gr.push(p, q, p + 1, p + 1, q, q + 1);
    }
  gushG.setIndex(gr);
  /* what the water carries with it (its own ripples) must stay on it: kept in place of its rest */
  const water = clear(gushG, LOOSE, 3, {}, { CARRIES: "" });
  const carry = new Float32Array(GN * 3);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j <= AROUND; j++) carry.set([(j % AROUND) / AROUND, i * 0.07, 0], (i * (AROUND + 1) + j) * 3);
  gushG.setAttribute("carry", new THREE.BufferAttribute(carry, 3));
  const wob = (i, a) => 0.3 * Math.sin(a * 2 + i * 0.55) + 0.22 * Math.sin(a * 3 - i * 0.83 + 1) + 0.16 * Math.sin(a * 5 + i * 1.7 + 2),
    P = V(0, 0, 0),
    D = V(0, 0, 0),
    E = V(0, 0, 0),
    H = V(0, 0, 0);
  const pour = (t) => {
    water.visible = t > T0 && t < T1 + 0.7;
    if (!water.visible) return;
    for (let i = 0; i < RINGS; i++) {
      const r = lip[i],
        age = t - r.t,
        x = clamp(age, 0, r.life),
        on = age > 0 && age < r.life + 0.03 ? 1 : 0;
      if (age <= 0) {
        let k = i;
        while (k > 0 && lip[k].t > t) k--;
        P.copy(lip[k].p);
        D.copy(lip[k].w);
      } else {
        P.copy(r.p).addScaledVector(r.w, x);
        P.y -= (G / 2) * x * x;
        D.copy(r.w);
        D.y -= G * x;
      }
      const speed = D.length();
      D.normalize();
      E.copy(r.side).addScaledVector(D, -r.side.dot(D)).normalize();
      H.crossVectors(D, E);
      const fat = age <= 0 ? 0 : r.much * Math.min(1, age / 0.05) * Math.pow(0.6 / Math.max(0.6, speed), 0.35) * (age >= r.life ? 1.5 : 1),
        loose = 0.25 + 1.5 * x;
      for (let j = 0; j <= AROUND; j++) {
        const a = ((j % AROUND) / AROUND) * 6.28318,
          k = i * (AROUND + 1) + j,
          f = fat * Math.max(0.12, 1 + wob(i, a) * loose),
          ca = Math.cos(a),
          sa = Math.sin(a);
        for (const [n, e] of ["x", "y", "z"].entries()) {
          const o = E[e] * ca * 1.25 + H[e] * sa * 0.72;
          gp[k * 3 + n] = P[e] + o * f;
        }
        gp[k * 3 + 1] = Math.max(gp[k * 3 + 1], FLOOR + 0.003);
        gt[k * 4] = clamp(x / 0.8) * 255;
        gt[k * 4 + 1] = 255;
        gt[k * 4 + 3] = on * 255;
      }
    }
    gushG.attributes.position.needsUpdate = gushG.attributes.tone.needsUpdate = true;
    gushG.computeVertexNormals();
  };

  return { CR, CH, RINGS, T0, lip, pour };
}

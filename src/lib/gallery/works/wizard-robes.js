/* The robes: a net of points that swings with the hips and carries the cloth between them. */
import { THREE, V, row } from "./kit";

export function robes(run, on) {
  const STRIPS = 12,
    KNOTS = 4,
    WEARS = [0, 1, 4, 10, 5, 11, 18, 19],
    NET = run.net.a,
    frame = new THREE.Matrix4(),
    lay_ = Array.from({ length: (KNOTS + 1) * STRIPS }, () => V(0, 0, 0)),
    up_ = V(0, 0, 0),
    side_ = V(0, 0, 0),
    deep_ = V(0, 0, 0);
  const rest = Array.from({ length: KNOTS * STRIPS }, (_, i) => {
    const h = run.hip.a,
      m = new THREE.Matrix4()
        .set(h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], h[8], h[9], h[10], h[11], 0, 0, 0, 1)
        .multiply(new THREE.Matrix4().set(...run.rest.a.slice(i * 16, i * 16 + 16))),
      S = run.size.a[0];
    for (const k of [12, 13, 14]) m.elements[k] *= S;
    return m.invert();
  });
  const waist = Array.from({ length: STRIPS }, (_, i) => {
    const h = run.hip.a,
      S = run.size.a[0],
      [x, y, z] = [NET[i * 3], NET[i * 3 + 1], NET[i * 3 + 2]];
    return V(h[0] * x + h[1] * y + h[2] * z + h[3] * S, h[4] * x + h[5] * y + h[6] * z + h[7] * S, h[8] * x + h[9] * y + h[10] * z + h[11] * S);
  });
  const body20 = new Float32Array(240),
    knots = new Float32Array(144);
  const dress = (out, { track, dress: skirt }, f) => {
    row(track, f, body20);
    row(skirt, f, knots);
    WEARS.forEach((b, i) => out.set(body20.subarray(b * 12, b * 12 + 12), i * 12));
    waist.forEach((p, i) => lay_[i].copy(on(body20, p.x, p.y, p.z)));
    for (let i = 0; i < 48; i++) lay_[STRIPS + i].fromArray(knots, i * 3);
    for (let n = 0; n < KNOTS; n++)
      for (let k = 0; k < STRIPS; k++) {
        const i = n * STRIPS + k,
          here = lay_[STRIPS + i];
        up_
          .copy(lay_[i])
          .sub(lay_[Math.min(n + 2, KNOTS) * STRIPS + k])
          .normalize();
        side_.copy(lay_[(n + 1) * STRIPS + ((k + 1) % STRIPS)]).sub(lay_[(n + 1) * STRIPS + ((k + STRIPS - 1) % STRIPS)]);
        side_.addScaledVector(up_, -side_.dot(up_)).normalize();
        deep_.crossVectors(side_, up_);
        const e = frame.makeBasis(side_, up_, deep_).setPosition(here).multiply(rest[i]).elements,
          at_ = (8 + i) * 12;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[at_ + r * 4 + c] = e[c * 4 + r];
      }
  };
  return dress;
}

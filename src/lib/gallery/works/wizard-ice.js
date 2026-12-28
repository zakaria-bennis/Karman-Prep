/* Ice that shoots up as blades and goes as water. */
import { TAU, THREE, V } from "./kit";
import { ICE_FRAG, ICE_VERT } from "./wizard-paint";

export function icemaker(see_, FLOOR) {
  let seed = 0;
  const c0 = () => {
      const x = Math.sin(++seed * 12.9898 + 4.1) * 43758.5453;
      return x - Math.floor(x);
    },
    s0 = () => c0() * 2 - 1;
  const ice = (blades) => {
    const at = { position: [], heart: [], axis: [], ring: [], flat_: [] };
    for (const { x, z, h, r, lean, late } of blades) {
      const n = 5 + Math.floor(c0() * 3),
        y = V(lean.x, 1, lean.z).normalize(),
        e = V(1, 0, 0).addScaledVector(y, -y.x).normalize(),
        f = V(0, 0, 0).crossVectors(e, y),
        chance = c0(),
        rings = [];
      const wide = Array.from({ length: n }, () => 0.72 + 0.5 * c0()),
        turn = c0() * 6.28,
        tip = [s0() * 0.35, s0() * 0.35],
        flat = 0.68 + 0.3 * c0();
      for (const [s, w] of [
        [-0.04, 1.02],
        [0.38 + 0.1 * s0(), 0.93],
        [0.7 + 0.08 * s0(), 0.66],
        [1, 0.02],
      ])
        rings.push(
          wide.map((k, i) => {
            const a_ = turn + (i / n) * TAU,
              slant = s > 0.3 && s < 0.9 ? 0.07 * Math.sin(a_ * 2 + chance * 9) : 0,
              o = V(0, 0, 0)
                .addScaledVector(e, Math.cos(a_) * r * k * w + tip[0] * r * Math.max(0, s - 0.3))
                .addScaledVector(f, (Math.sin(a_) * r * k * w + tip[1] * r * Math.max(0, s - 0.3)) * flat);
            return { o, s: s + slant };
          })
        );
      const spot = (p) =>
          V(x, FLOOR - 0.012, z)
            .addScaledVector(y, p.s * h)
            .add(p.o),
        put = (p, nn) => {
          at.position.push(0, 0, 0);
          at.heart.push(x, FLOOR - 0.012, z, late);
          at.axis.push(y.x * h, y.y * h, y.z * h, chance);
          at.ring.push(p.o.x, p.o.y, p.o.z, p.s);
          at.flat_.push(nn.x, nn.y, nn.z);
        };
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < n; j++) {
          const A = rings[i][j],
            B = rings[i][(j + 1) % n],
            C = rings[i + 1][j],
            D = rings[i + 1][(j + 1) % n];
          for (const [p, q, w] of i < 2
            ? [
                [A, B, C],
                [B, D, C],
              ]
            : [[A, B, C]]) {
            const nn = V(0, 0, 0)
              .crossVectors(spot(q).sub(spot(p)), spot(w).sub(spot(p)))
              .normalize();
            if (nn.dot(p.o) < 0) nn.negate();
            for (const v of [p, q, w]) put(v, nn);
          }
        }
    }
    const g = new THREE.BufferGeometry();
    for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(at[k]), k === "position" || k === "flat_" ? 3 : 4));
    const how = { value: new THREE.Vector2(0, 0) },
      parts = [THREE.BackSide, THREE.FrontSide].map((side, i) => see_(g, ICE_VERT, ICE_FRAG, 1 + i * 0.1, { uIce: how, uBack: { value: 1 - i } }, {}, side));
    return (grown, gone) => {
      how.value.set(grown, gone);
      for (const m of parts) m.visible = grown > 0.001 && gone < 0.995;
    };
  };
  return { ice, c0, s0 };
}

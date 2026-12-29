/* The apples of the watered tree: they swell and redden, hang from its twigs in the wind, and one comes down into a hand. */

import { MADE, THREE, V, clamp, row, smooth } from "./kit";

MADE.apple = { defines: { APPLE: "" }, base: V(0.6, 0.04, 0.03), rough: [0.27, 0.62], bump: 0.05, grain: 90 };

export function apples({ stage, run, whole, bitten, gust, FULL, FALLS, BITE }) {
  const { shared } = stage;
  const HANG = [
      V(run.apple.a[3], run.apple.a[7], run.apple.a[11]),
      V(0.51, 1.815, 0.9),
      V(0.06, 1.925, 0.915),
      V(-0.35, 1.725, 0.67),
      V(-0.59, 1.905, 0.79),
      V(0.12, 2.105, 0.925),
      V(-0.66, 2.025, 0.9),
      V(0.82, 2.125, 0.77),
      V(-0.11, 1.855, 0.845),
    ],
    fruit = HANG.map(() => stage.put(whole, "apple", { own: { uRipe: { value: 0 } } })),
    rest = stage.put(bitten, "apple", { own: { uRipe: { value: 1 } } });
  /* the same wind as in form.js: an apple goes with the twig it hangs from */
  const blown = (at, out) => {
    const h = Math.max(0, at.y - 0.95),
      time = shared.uTime.value,
      far = (h * h * 0.6 + h * 0.1 * Math.hypot(at.x - 0.13, at.z - 0.64)) * (0.007 + 0.03 * gust.value);
    return out.set(
      far * (Math.sin(time * 1.25 + at.y * 1.7 + at.z * 2) + 0.5 * Math.sin(time * 2.9 + at.x * 6)),
      far * 0.45 * Math.sin(time * 2.1 + at.x * 5),
      far * Math.sin(time * 1.6 + at.x * 2.4 + 1)
    );
  };

  const wind = V(0, 0, 0),
    small = new THREE.Matrix4(),
    mA = new Float32Array(12),
    RIPE = FULL + 2.9;
  return (all, f) => {
    row(run.apple, f, mA);
    fruit.forEach((m, i) => {
      const born = RIPE + 0.17 * ((i * 4) % HANG.length),
        k = 1 - Math.pow(1 - clamp((all - born) / 1.5), 3),
        move = m.material.uniforms.uMove.value;
      m.visible = m.userData.caster.visible = k > 0.01 && (i > 0 || all < BITE);
      if (!m.visible) return;
      m.material.uniforms.uRipe.value = smooth(all, born + 0.5, born + 2.3);
      if (!i) {
        /* it hangs, falls, and is caught: its film knows where */
        move.set(mA[0], mA[1], mA[2], mA[3], mA[4], mA[5], mA[6], mA[7], mA[8], mA[9], mA[10], mA[11], 0, 0, 0, 1);
        blown(HANG[0], wind).multiplyScalar(1 - smooth(all, FALLS, FALLS + 0.25));
        move.elements[12] += wind.x;
        move.elements[13] += wind.y;
        move.elements[14] += wind.z;
        if (k < 1) move.multiply(small.makeScale(k, k, k));
        return;
      }
      blown(HANG[i], wind).add(HANG[i]);
      move.makeRotationY(i * 1.9).multiply(small.makeRotationZ(0.12 * Math.sin(i * 5)));
      move.multiply(small.makeScale(k, k, k)).setPosition(wind);
    });
    rest.visible = rest.userData.caster.visible = all >= BITE;
    if (rest.visible) rest.material.uniforms.uMove.value.set(mA[0], mA[1], mA[2], mA[3], mA[4], mA[5], mA[6], mA[7], mA[8], mA[9], mA[10], mA[11], 0, 0, 0, 1);
  };
}

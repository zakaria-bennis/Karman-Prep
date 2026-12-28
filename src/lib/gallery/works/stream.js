/* A rope of water that keeps its own shape as it goes. */
import { TAU, THREE, V, clamp } from "./kit";
import { VERT } from "./form";
import { STREAM } from "./wizard-paint";

/** `see_` hangs clear things in the scene, `LOW` is the ground. */
export const streams = (see_, LOW) =>
  class Stream {
    constructor(rows, around) {
      Object.assign(this, { rows, around });
      const n = rows * (around + 1),
        g = (this.g = new THREE.BufferGeometry()),
        idx = [];
      for (const [k, z, K] of [
        ["position", 3, Float32Array],
        ["normal", 3, Float32Array],
        ["carry", 3, Float32Array],
        ["tone", 4, Uint8Array],
      ])
        g.setAttribute(k, new THREE.BufferAttribute(new K(n * z), z));
      for (let i = 0; i < rows - 1; i++)
        for (let j = 0; j < around; j++) {
          const p = i * (around + 1) + j,
            q = p + around + 1;
          idx.push(p, q, p + 1, p + 1, q, q + 1);
        }
      g.setIndex(idx);
      this.mesh = see_(g, VERT, STREAM, 3, { uFoot: { value: 1.32 } }, { CARRIES: "" });
    }
    /** at(u): where; fat(u): how thick; old(u): how far broken up */
    lay(at, fat, old, flow, t) {
      const { rows, around, g } = this,
        p = g.attributes.position.array,
        c = g.attributes.carry.array,
        o = g.attributes.tone.array,
        line = Array.from({ length: rows }, (_, i) => at(i / (rows - 1))),
        D = V(0, 0, 0),
        E = V(0, 0, 0),
        H = V(0, 0, 0);
      let run_ = 0;
      for (let i = 0; i < rows; i++) {
        const x = i / (rows - 1);
        D.copy(line[Math.min(rows - 1, i + 1)])
          .sub(line[Math.max(0, i - 1)])
          .normalize();
        if (i) run_ += line[i].distanceTo(line[i - 1]);
        E.set(0, 1, 0).addScaledVector(D, -D.y);
        if (E.lengthSq() < 0.02) E.set(1, 0, 0).addScaledVector(D, -D.x);
        E.normalize();
        H.crossVectors(D, E);
        const f = fat(x),
          y = run_ - t * flow,
          br = clamp(old(x));
        for (let j = 0; j <= around; j++) {
          const w = ((j % around) / around) * TAU,
            k = i * (around + 1) + j,
            g0 = Math.sin(y * 3.1 + 1.3) * 1.7 + Math.sin(y * 7.3) * 0.9,
            r =
              f *
              Math.max(
                0.2,
                1 +
                  0.17 * Math.sin(w + y * 9.7 + g0) +
                  0.15 * Math.sin(w * 2 - y * 15.1 + g0 * 1.4) +
                  0.1 * Math.sin(w * 3 + y * 26.3 - g0 * 2) +
                  0.12 * Math.sin(y * 11.9 + g0 * 2.3) +
                  0.05 * Math.sin(w * 5 - y * 41 + g0 * 3)
              ),
            ca = Math.cos(w) * r,
            sa = Math.sin(w) * r;
          p[k * 3] = line[i].x + E.x * ca + H.x * sa;
          p[k * 3 + 1] = Math.max(LOW, line[i].y + E.y * ca + H.y * sa);
          p[k * 3 + 2] = line[i].z + E.z * ca + H.z * sa;
          c[k * 3] = (j % around) / around;
          c[k * 3 + 1] = y * 1.6;
          o[k * 4] = br * 255;
          o[k * 4 + 1] = 255;
          o[k * 4 + 3] = f > 0.0006 ? 255 : 0;
        }
      }
      for (const k of ["position", "carry", "tone"]) g.attributes[k].needsUpdate = true;
      g.computeVertexNormals();
    }
  };

/* Cloth, and the sheet of water the ships sail out on. */
import { THREE } from "./kit";
import { SEA } from "./ship-sea";

/* her sails: each hangs from its yard, bellies, shakes when the wind leaves it, and falls slack */
export class Canvas {
  constructor(data, material) {
    const n = data.rest.dims[0],
      tri = Int32Array.from(data.tri.a, Math.round);
    Object.assign(this, { n, rest: data.rest.a, face: data.face.a, give: data.give.a, tri });
    const g = (this.geometry = new THREE.BufferGeometry()),
      tone = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) tone.set([(this.give[i * 4] * 0.5 + 0.5) * 255, this.give[i * 4 + 1] * 255, this.give[i * 4 + 3] * 40, 0], i * 4);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("tone", new THREE.BufferAttribute(tone, 4, true));
    g.attributes.tone.normalized = false;
    g.setIndex(Array.from(tri));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }
  /** `fall`: how the broken foremast has turned; its sails go with it. `taken`: how far each sail is taken in, 0 to 1. */
  lay(t, fill, flap, whip, fall = null, taken = null) {
    const p = this.geometry.attributes.position.array,
      m = this.geometry.attributes.normal.array,
      { n, rest, face, give, tri } = this;
    for (let i = 0; i < n; i++) {
      const u = give[i * 4],
        v = give[i * 4 + 1],
        b = give[i * 4 + 2],
        k = give[i * 4 + 3],
        free = Math.min(1, b * 5);
      const shake =
        flap *
        free *
        (0.03 * Math.sin(u * 5.2 + v * 4.0 - t * 11 + k * 1.9) +
          0.017 * Math.sin(u * 9.5 - v * 7.0 - t * 17 + k * 4.1) +
          0.012 * Math.sin(v * 12.0 + u * 2.0 - t * 14 + k));
      const d = b * 0.46 * (fill * (1 + 0.05 * Math.sin(t * 1.7 + k * 2 + u * 1.5)) - 0.1 * (1 - Math.min(1, Math.max(0, fill)))) + shake;
      const y = rest[i * 3 + 1] + b * 0.1 * fill * v,
        up = Math.max(0, y - 0.15);
      p[i * 3] = rest[i * 3] + face[i * 3] * d + whip * up * up;
      p[i * 3 + 1] = y + Math.abs(shake) * 0.4;
      p[i * 3 + 2] = rest[i * 3 + 2] + face[i * 3 + 2] * d;
      const s = Math.round(k);
      if (taken && taken[s] > 0.001) {
        /* hauled up to its yard in folds */
        const q = taken[s],
          top = (i - (i % 315) + (i % 21)) * 3,
          w = Math.max(0, Math.min(1, q * 1.5 - 0.5 * v)),
          fold = 0.016 * Math.sin(v * 24 + u * 3) * w,
          hang = v * (0.045 + 0.018 * Math.sin(u * 7 + 1));
        p[i * 3] += (rest[top] + face[i * 3] * (0.012 + fold) - p[i * 3]) * w;
        p[i * 3 + 1] += (rest[top + 1] - hang - p[i * 3 + 1]) * w;
        p[i * 3 + 2] += (rest[top + 2] + face[i * 3 + 2] * (0.012 + fold) - p[i * 3 + 2]) * w;
      }
      if (fall && (s < 2 || s === 5)) {
        const x = p[i * 3] - 0.324,
          h = p[i * 3 + 1] - 0.24,
          z = p[i * 3 + 2],
          turn = (j, X, Y, Z) => fall[j] * X + fall[j + 3] * Y + fall[j + 6] * Z;
        if (s < 2) {
          const sag = b * 0.55 * Math.min(1, Math.max(0, 1 - fall[4]));
          p[i * 3] = 0.324 + turn(0, x, h, z) + sag * 0.25;
          p[i * 3 + 1] = 0.24 + turn(1, x, h, z) - sag;
          p[i * 3 + 2] = turn(2, x, h, z);
        } else {
          const w = Math.max(0, Math.min(1, (rest[i * 3 + 1] - 0.345) / 0.535)),
            X = -0.012,
            Y = 0.64;
          p[i * 3] += w * (turn(0, X, Y, 0) - X);
          p[i * 3 + 1] += w * (turn(1, X, Y, 0) - Y);
          p[i * 3 + 2] += w * turn(2, X, Y, 0);
        }
      }
      m[i * 3] = m[i * 3 + 1] = m[i * 3 + 2] = 0;
    }
    for (let i = 0; i < tri.length; i += 3) {
      const a = tri[i] * 3,
        b = tri[i + 1] * 3,
        c = tri[i + 2] * 3,
        x = p[b] - p[a],
        y = p[b + 1] - p[a + 1],
        z = p[b + 2] - p[a + 2],
        X = p[c] - p[a],
        Y = p[c + 1] - p[a + 1],
        Z = p[c + 2] - p[a + 2];
      const q = y * Z - z * Y,
        r = z * X - x * Z,
        s = x * Y - y * X;
      for (const e of [a, b, c]) {
        m[e] += q;
        m[e + 1] += r;
        m[e + 2] += s;
      }
    }
    for (let i = 0; i < n * 3; i += 3) {
      const l = Math.hypot(m[i], m[i + 1], m[i + 2]) || 1;
      m[i] /= l;
      m[i + 1] /= l;
      m[i + 2] /= l;
    }
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
}

/* the water in the hall: finest where one looks, its far end at the wall, its near end where the ledge ends */
export function sheet(edge) {
  const X = 200,
    Z = 84,
    g = new THREE.BufferGeometry(),
    p = [],
    n = [],
    idx = [],
    rows = edge.dims[0];
  for (let j = 0; j <= Z; j++)
    for (let i = 0; i <= X; i++) {
      const x = -1.5 + (2.64 * i) / X,
        f = Math.min(rows - 1.001, Math.max(0, ((x + 1.5) / 2.64) * (rows - 1))),
        k = Math.floor(f),
        far = edge.a[k * 3 + 1] * (1 - f + k) + edge.a[k * 3 + 4] * (f - k) - 0.07;
      const z = 0.012 + (far - 0.012) * (j / Z);
      p.push(x, SEA, z);
      n.push(far - z, 0, 0);
      if (i < X && j < Z) {
        const a = j * (X + 1) + i;
        idx.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2);
      }
    }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n), 3));
  g.setIndex(idx);
  return g;
}

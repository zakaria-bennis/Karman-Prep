/*
 * The near shore: its shape, its loose boulders, and the two repeating pictures made as the page loads (soft
 * noise, and the slopes of small waves). The boulders are dealt out by where they are, for ever: no two
 * stretches of the shore are the same.
 */
import {
  BufferAttribute,
  BufferGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Material,
} from "three";
import { numbers, SPAN } from "./land";

/** How the edge of the water wanders: waves a whole number of which fit in SPAN. [count, size, start] */
export const EDGE = [
  [311, 1.7, 0.4],
  [743, 0.85, 2.1],
  [1693, 0.38, 4.4],
] as const;
export const SHORE = 9.6;

export const edgeAt = (x: number) =>
  EDGE.reduce(
    (s, [n, size, start]) => s + size * Math.sin((x * n * 2 * Math.PI) / SPAN + start),
    SHORE
  );

/** How high the ground is at `q` metres out from the water's edge. */
export const bedAt = (q: number) =>
  q < 0 ? -q * 0.075 : Math.max(-16, -0.05 * q - 0.00085 * q * q);

const hash = (n: number) => {
  let h = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};

/** A boulder: a ball with flat places worn on it, its edges rounded. */
function boulder(kind: number, detail: number): BufferGeometry {
  const flats = Array.from({ length: 15 }, (_, i) => {
    const r = (k: number) => hash(kind * 1000 + i * 10 + k);
    const y = r(1) * 2 - 1;
    const a = r(2) * Math.PI * 2;
    const s = Math.sqrt(1 - y * y);
    return { n: new Vector3(s * Math.cos(a), y, s * Math.sin(a)), h: 0.62 + 0.34 * r(3) };
  });
  const far = (d: Vector3) => {
    let sum = Math.pow(1.02, -14);
    for (const f of flats) {
      const c = d.dot(f.n);
      if (c > 0.05) sum += Math.pow(f.h / c, -14);
    }
    const lumps =
      0.03 * Math.sin(d.x * 5 + kind) * Math.sin(d.y * 6 + 1) +
      0.022 * Math.sin(d.z * 9 + kind * 2) * Math.sin(d.x * 8 + 2);
    return Math.pow(sum, -1 / 14) + lumps;
  };
  const g = new IcosahedronGeometry(1, detail);
  g.deleteAttribute("uv");
  const p = g.getAttribute("position") as BufferAttribute;
  const normal = g.getAttribute("normal") as BufferAttribute;
  const d = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const u = new Vector3();
  const v = new Vector3();
  const at = (dir: Vector3, out: Vector3) => out.copy(dir).normalize().multiplyScalar(far(out));
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    u.set(Math.abs(d.x) < 0.8 ? 1 : 0, Math.abs(d.x) < 0.8 ? 0 : 1, 0)
      .cross(d)
      .normalize();
    v.crossVectors(d, u);
    const o = at(d.clone(), new Vector3());
    at(a.copy(d).addScaledVector(u, 0.05), a).sub(o);
    at(b.copy(d).addScaledVector(v, 0.05), b).sub(o);
    a.cross(b).normalize();
    p.setXYZ(i, o.x, o.y, o.z);
    normal.setXYZ(i, a.x, a.y, a.z);
  }
  g.scale(1, 0.72, 0.9);
  return g;
}

const CELL = 1.6;
const REACH = 34;

/** The boulders along the shore around the camera. */
export class Boulders {
  meshes: InstancedMesh[];
  /** The dark under each one, where neither sun nor sky gets in. */
  shade: InstancedMesh;
  private from = NaN;

  constructor(
    material: Material,
    dark: Material,
    private small: boolean
  ) {
    const kinds = [0, 1, 2, 3].flatMap((k) => [
      boulder(k, small ? 4 : 7),
      boulder(k + 10, small ? 1 : 2),
    ]);
    this.meshes = kinds.map((g, i) => {
      const m = new InstancedMesh(g, material, i % 2 ? 90 : 24);
      m.frustumCulled = false;
      return m;
    });
    this.shade = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), dark, 260);
    this.shade.frustumCulled = false;
  }

  /** `x`: how far along the shore the camera is. */
  follow(x: number) {
    const cell = Math.floor(x / CELL);
    if (cell !== this.from) {
      this.from = cell;
      this.deal(cell);
    }
    for (const m of [...this.meshes, this.shade]) m.position.x = cell * CELL - x;
  }

  private deal(cell: number) {
    const count = this.meshes.map(() => 0);
    let shades = 0;
    const put = new Matrix4();
    const turn = new Quaternion();
    const tilt = new Quaternion();
    const at = new Vector3();
    const size = new Vector3();
    const up = new Vector3(0, 1, 0);
    const reach = Math.ceil(REACH / CELL);
    for (let c = -reach; c <= reach; c++)
      for (let k = 0; k < (this.small ? 4 : 6); k++) {
        const id = ((cell + c) % 1000003) * 16 + k;
        const r = (n: number) => hash(id * 31 + n);
        // stones gather in places and leave others bare
        const group = 0.5 + 0.5 * Math.sin((cell + c) * 0.37) * Math.sin((cell + c) * 0.113 + 2);
        if (r(1) > 0.25 + 0.75 * group) continue;
        const s = 0.13 + 1.0 * Math.pow(r(2), 7) + 0.22 * Math.pow(r(9), 2);
        const x = (c + r(3)) * CELL;
        const far = cell * CELL + x;
        const q = -4.5 + 15 * Math.pow(r(4), 1.4) + (s > 0.6 ? 2 : 0);
        const z = -(edgeAt(((far % SPAN) + SPAN) % SPAN) + q);
        const which = Math.floor(r(5) * 4) * 2 + (s > 0.4 ? 0 : 1);
        const m = this.meshes[which];
        if (count[which] >= m.instanceMatrix.count) continue;
        turn.setFromAxisAngle(up, r(6) * 6.283);
        tilt.setFromAxisAngle(at.set(r(7) - 0.5, 0, r(8) - 0.5).normalize(), r(10) * 0.6);
        at.set(x, bedAt(q) + s * (0.12 + 0.3 * r(11)), z);
        size.set(s, s * (0.75 + 0.4 * r(12)), s);
        m.setMatrixAt(count[which]++, put.compose(at, tilt.multiply(turn), size));
        if (q > 1 || shades >= this.shade.instanceMatrix.count) continue;
        // it falls away from the sun
        at.set(x + s * 0.3, bedAt(q) + 0.03, z - s * 0.2);
        this.shade.setMatrixAt(
          shades++,
          put.compose(at, turn.identity(), size.set(s * 1.9, 1, s * 1.7))
        );
      }
    this.meshes.forEach((m, i) => {
      m.count = count[i];
      m.instanceMatrix.needsUpdate = true;
    });
    this.shade.count = shades;
    this.shade.instanceMatrix.needsUpdate = true;
  }
}

/** The ground and the water both use this: rows that widen with distance, from the camera's feet to `far`. */
export function fan(far: number, cols: number, close: number): BufferGeometry {
  const rows: number[] = [];
  for (let z = 2; z < far; z += Math.max(close, z * close * 0.16)) rows.push(z);
  rows.push(far);
  const pos = new Float32Array(rows.length * (cols + 1) * 3);
  let k = 0;
  for (const z of rows)
    for (let i = 0; i <= cols; i++) {
      pos[k++] = ((i / cols) * 2 - 1) * (z * 1.5 + 6);
      pos[k++] = 0;
      pos[k++] = -z;
    }
  const index: number[] = [];
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const c = a + cols + 1;
      index.push(a, a + 1, c + 1, a, c + 1, c);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

/** Four kinds of soft noise in one square that repeats: from broad (red) to fine (alpha). */
export function makeNoise() {
  const S = 512;
  const out = new Uint8Array(S * S * 4);
  [3, 7, 17, 40].forEach((start, k) => {
    const sum = new Float32Array(S * S);
    for (
      let o = 0, cells = start, size = 1;
      o < 5 && cells < S / 2;
      o++, cells *= 2, size *= 0.52
    ) {
      const at = (x: number, y: number) =>
        hash((k * 8 + o) * 1000003 + (y % cells) * cells + (x % cells));
      for (let y = 0, i = 0; y < S; y++) {
        const v = (y / S) * cells;
        const j = Math.floor(v);
        const g = v - j;
        const w = g * g * (3 - 2 * g);
        for (let x = 0; x < S; x++, i++) {
          const u = (x / S) * cells;
          const c = Math.floor(u);
          const f = u - c;
          const t = f * f * (3 - 2 * f);
          const top = at(c, j) * (1 - t) + at(c + 1, j) * t;
          sum[i] += size * (top * (1 - w) + (at(c, j + 1) * (1 - t) + at(c + 1, j + 1) * t) * w);
        }
      }
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (const s of sum) {
      if (s < lo) lo = s;
      if (s > hi) hi = s;
    }
    for (let i = 0; i < sum.length; i++) out[i * 4 + k] = (255 * (sum[i] - lo)) / (hi - lo);
  });
  return numbers(out, S, S, true);
}

/** A square of small waves that repeats: their slope across (red) and along (green), and height (blue). */
export function makeWaves() {
  const S = 256;
  const gx = new Float32Array(S * S);
  const gy = new Float32Array(S * S);
  const up = new Float32Array(S * S);
  for (let k = 0; k < 44; k++) {
    const turn = (hash(k * 7 + 1) - 0.5) * 2.7 + 1.2;
    const len = 2.5 + 24 * Math.pow(hash(k * 7 + 2), 1.6);
    const a = Math.round(Math.cos(turn) * len);
    const b = Math.round(Math.sin(turn) * len);
    const l = Math.hypot(a, b) || 1;
    const size = 1 / Math.pow(l, 1.15);
    const start = hash(k * 7 + 3) * 6.283;
    for (let y = 0, i = 0; y < S; y++)
      for (let x = 0; x < S; x++, i++) {
        const t = ((a * x + b * y) / S) * 6.28318 + start;
        const c = Math.cos(t) * size;
        gx[i] += c * a;
        gy[i] += c * b;
        up[i] += Math.sin(t) * size;
      }
  }
  let sum = 0;
  for (let i = 0; i < gx.length; i++) sum += gx[i] * gx[i] + gy[i] * gy[i];
  const k = 127 / 3.2 / Math.sqrt(sum / gx.length / 2);
  const out = new Uint8Array(S * S * 4);
  const byte = (v: number) => Math.min(255, Math.max(0, 128 + v));
  for (let i = 0; i < gx.length; i++) {
    out[i * 4] = byte(gx[i] * k);
    out[i * 4 + 1] = byte(gy[i] * k);
    out[i * 4 + 2] = byte(up[i] * 60);
    out[i * 4 + 3] = 255;
  }
  return numbers(out, S, S, true);
}

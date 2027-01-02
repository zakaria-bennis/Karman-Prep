/* The shapes of the ice on the footer's lake: the shelf along its banks and the loose pieces. lake.ts draws them. */
import { BufferAttribute, BufferGeometry } from "three";
import { ICE, type Ice, type Piece, type Spot } from "./shape";

/** Stops for breath every few milliseconds, so the page can answer while the ice is worked out. */
export function breaths() {
  let from = performance.now();
  return () => {
    if (performance.now() - from < 7) return;
    return new Promise<void>((go) =>
      setTimeout(() => {
        from = performance.now();
        go();
      })
    );
  };
}

/** The shelf's mesh: only the squares near the ice. */
export async function iceMesh(
  ice: Ice,
  spot: Spot,
  [cols, rows]: [number, number],
  rest: () => Promise<void> | void
): Promise<BufferGeometry> {
  const pos: number[] = [];
  const index: number[] = [];
  const ids = new Int32Array((cols + 1) * (rows + 1)).fill(-1);
  const x = (i: number) => spot.x - ICE.w / 2 + 0.05 + (i / cols) * (ICE.w - 0.1);
  const z = (j: number) => spot.z + ICE.back - 0.05 - (j / rows) * (ICE.d - 0.1);
  const point = (i: number, j: number) => {
    const k = j * (cols + 1) + i;
    if (ids[k] < 0) {
      ids[k] = pos.length / 3;
      pos.push(x(i), 0, z(j));
    }
    return ids[k];
  };
  /* well up the bank the land covers it */
  const near = (i: number, j: number) => ice.at(x(i), z(j)) > -0.05;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (!near(i, j) && !near(i + 1, j) && !near(i, j + 1) && !near(i + 1, j + 1)) continue;
      const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)];
      index.push(a, b, d, a, d, c);
    }
    await rest();
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}

/** How high every piece stands out of the water, and how far it goes on below it: they broke off one sheet, so they
 *  are all as thick, but for the crumbs. */
const FREE = 0.02;
const UNDER = 0.014;

/** Every loose piece in one mesh: its ledge under the water, its sides and its top. `id` says which piece; `q` where
 *  on its own ice each point is, how far in from the edge, and what it is (0 a side, 1 the top, 2 the ledge). */
export function pieceMesh(pieces: Piece[]): BufferGeometry {
  const pos: number[] = [];
  const ids: number[] = [];
  const q: number[] = [];
  pieces.forEach((p, id) => {
    const o = p.outline;
    const high = FREE * Math.min(1, 0.35 + p.r * 11);
    const reach = Math.min(...o.map(([x, y]) => Math.hypot(x, y)));
    const point = (x: number, y: number, z: number, inside: number, what: number) => {
      pos.push(x, y, z);
      ids.push(id);
      q.push(x + id * 1.7, z + id * 0.9, inside, what);
    };
    const n = o.length;
    /* the outline runs one way round or the other: the top must face up */
    const area = o.reduce((s, [x, y], i) => s + x * o[(i + 1) % n][1] - o[(i + 1) % n][0] * y, 0);
    const ring = area > 0 ? [...o].reverse() : o;
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % n];
      /* the ledge: the sheet is wider below the water, where the waves have not worn it */
      const far = 1 + 0.016 / Math.max(0.05, p.r) + 0.1;
      point(0, 0, 0, 1, 2);
      point(ax * far, 0, az * far, 0, 2);
      point(bx * far, 0, bz * far, 0, 2);
      /* a side */
      for (const [x, y, z] of [
        [ax, high, az],
        [ax, -UNDER, az],
        [bx, -UNDER, bz],
        [ax, high, az],
        [bx, -UNDER, bz],
        [bx, high, bz],
      ])
        point(x, y, z, 0, 0);
      /* the top */
      point(0, high, 0, reach, 1);
      point(ax, high, az, 0, 1);
      point(bx, high, bz, 0, 1);
    });
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("id", new BufferAttribute(new Float32Array(ids), 1));
  g.setAttribute("q", new BufferAttribute(new Float32Array(q), 4));
  return g;
}

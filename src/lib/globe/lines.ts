/*
 * The globe's lines and its lit places as shapes the graphics card can draw. The world's lines come from
 * public/globe/lines.bin (scripts/dev/globe-bake.mjs), ours from land.ts.
 */
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  ShapeUtils,
  Vector2,
} from "three";
import { RINGS, SLUGS, type Spot } from "./land";

/** What a line is; 0 to 2 as the file numbers them. */
export const KIND = { coast: 0, border: 1, state: 2, net: 3, ours: 4 } as const;

const RAD = Math.PI / 180;
const onEarth = ([lon, lat]: Spot): [number, number, number] => [
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
];

/** A long straight border follows its latitude, not the shortest way: no step is longer than this many degrees. */
const STEP = 1.5;
export function stepped(ps: readonly Spot[]): Spot[] {
  const out: Spot[] = [ps[0]];
  for (let i = 1; i < ps.length; i++) {
    const [a, b] = [ps[i - 1], ps[i]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP);
    for (let k = 1; k <= n; k++)
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** The runs in lines.bin: what it is, how many points, and the points in hundredths of a degree. */
export function* runsIn(file: Int16Array): Generator<[kind: number, run: Spot[]]> {
  for (let i = 0; i < file.length; ) {
    const [kind, n] = [file[i], file[i + 1]];
    i += 2;
    const run: Spot[] = [];
    for (let k = 0; k < n; k++, i += 2) run.push([file[i] / 100, file[i + 1] / 100]);
    yield [kind, run];
  }
}

function* net(): Generator<Spot[]> {
  for (let lon = -180; lon < 180; lon += 15)
    yield Array.from({ length: 51 }, (_, i): Spot => [lon, -75 + i * 3]);
  for (let lat = -75; lat <= 75; lat += 15)
    yield Array.from({ length: 121 }, (_, i): Spot => [-180 + i * 3, lat]);
}

export function lineShapes(file: Int16Array): InstancedBufferGeometry {
  const [from, to, kind]: number[][] = [[], [], []];
  const add = (run: readonly Spot[], what: number, whose = 0) => {
    const ps = stepped(run).map(onEarth);
    for (let i = 1; i < ps.length; i++) {
      from.push(...ps[i - 1]);
      to.push(...ps[i]);
      kind.push(what, whose);
    }
  };
  for (const run of net()) add(run, KIND.net);
  for (const [what, run] of runsIn(file)) add(run, what);
  SLUGS.forEach((s, i) => RINGS[s].forEach((ring) => add([...ring, ring[0]], KIND.ours, i)));
  const g = new InstancedBufferGeometry();
  g.setAttribute("corner", new BufferAttribute(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), 2));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute("from", new InstancedBufferAttribute(new Float32Array(from), 3));
  g.setAttribute("to", new InstancedBufferAttribute(new Float32Array(to), 3));
  g.setAttribute("kind", new InstancedBufferAttribute(new Float32Array(kind), 2));
  g.instanceCount = kind.length / 2;
  return g;
}

export function placeShapes(): BufferGeometry {
  const [at, whose, index]: number[][] = [[], [], []];
  SLUGS.forEach((s, i) => {
    for (const ring of RINGS[s]) {
      const ps = stepped([...ring, ring[0]]).slice(0, -1);
      const first = whose.length;
      for (const p of ps) {
        at.push(...onEarth(p));
        whose.push(i);
      }
      const flat = ps.map((p) => new Vector2(...p));
      for (const t of ShapeUtils.triangulateShape(flat, [])) index.push(...t.map((n) => first + n));
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("whose", new BufferAttribute(new Float32Array(whose), 1));
  g.setIndex(index);
  return g;
}

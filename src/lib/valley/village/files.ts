// Reads the village's files (public/valley/village, written by scripts/dev/village/pack.py): a list of meshes, every
// number kept as its step from the one before. Plain arithmetic, tested without a graphics card (files.test.ts).

/** A mesh as the graphics card takes it. Metres, from our cabin's front door. */
export interface Shape {
  position: Float32Array;
  /** Bytes, -127 to 127. */
  normal: Int8Array;
  /** Across, along and "which one", for the painting (paint.ts). */
  uvw: Float32Array;
  /** Bytes: sky seen, sun reaching it, lamplight, and what it is made of. */
  bake: Uint8Array;
  index: Uint32Array;
}

const half = (h: number) => {
  const sign = h & 0x8000 ? -1 : 1;
  const power = (h >> 10) & 31;
  const part = h & 1023;
  return sign * (power ? 2 ** (power - 15) * (1 + part / 1024) : 2 ** -14 * (part / 1024));
};
/** Every half-size number there is, worked out once. */
let HALVES: Float32Array | null = null;
const halves = () => (HALVES ??= Float32Array.from({ length: 65536 }, (_, i) => half(i)));

function shape(bytes: Uint8Array): Shape {
  const head = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = head.getUint32(0, true);
  const corners = head.getUint32(4, true);
  const low = [8, 12, 16].map((o) => head.getFloat32(o, true));
  const size = head.getFloat32(20, true);
  let at = 24;
  if (bytes.length !== at + count * 18 + corners * 3)
    throw new Error("village: a mesh is the wrong size");
  /* one column of two-byte steps, handed on as whole numbers */
  const column = (n: number, take: (i: number, v: number) => void) => {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v = (v + (bytes[at + i] | (bytes[at + n + i] << 8))) & 65535;
      take(i, v);
    }
    at += n * 2;
  };
  const bytesOf = (take: (i: number, v: number) => void) => {
    let v = 0;
    for (let i = 0; i < count; i++) {
      v = (v + bytes[at + i]) & 255;
      take(i, v);
    }
    at += count;
  };
  const position = new Float32Array(count * 3);
  for (let k = 0; k < 3; k++)
    column(count, (i, v) => (position[i * 3 + k] = low[k] + (v / 65535) * size));
  /* a direction is a place on an unfolded octahedron */
  const fold = [new Int8Array(count), new Int8Array(count)];
  for (const f of fold) bytesOf((i, v) => (f[i] = v));
  const normal = new Int8Array(count * 3);
  for (let i = 0; i < count; i++) {
    let x = fold[0][i] / 127;
    let y = fold[1][i] / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0)
      [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
    const l = 127 / (Math.hypot(x, y, z) || 1);
    normal[i * 3] = Math.round(x * l);
    normal[i * 3 + 1] = Math.round(y * l);
    normal[i * 3 + 2] = Math.round(z * l);
  }
  const bake = new Uint8Array(count * 4);
  for (let k = 0; k < 4; k++) bytesOf((i, v) => (bake[i * 4 + k] = v));
  const uvw = new Float32Array(count * 3);
  const table = halves();
  for (let k = 0; k < 3; k++) column(count, (i, v) => (uvw[i * 3 + k] = table[v]));
  const index = new Uint32Array(corners);
  for (let i = 0, v = 0; i < corners; i++) {
    const z = bytes[at + i] | (bytes[at + corners + i] << 8) | (bytes[at + 2 * corners + i] << 16);
    v += z & 1 ? -((z + 1) >> 1) : z >> 1;
    index[i] = v;
  }
  return { position, normal, uvw, bake, index };
}

/** Unpacks a file once it has been inflated. */
export function shapes(raw: Uint8Array): Shape[] {
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const out: Shape[] = [];
  let at = 4;
  for (let n = view.getUint32(0, true); n > 0; n--) {
    const size = view.getUint32(at, true);
    if (at + 4 + size > raw.length) throw new Error("village: the file is cut short");
    out.push(shape(raw.subarray(at + 4, at + 4 + size)));
    at += 4 + size;
  }
  return out;
}

export async function loadShapes(name: "far" | "in" | "up"): Promise<Shape[]> {
  const res = await fetch(`/valley/village/${name}.bin`);
  if (!res.ok || !res.body) throw new Error(`village: ${res.status}`);
  const raw = res.body.pipeThrough(new DecompressionStream("deflate"));
  return shapes(new Uint8Array(await new Response(raw).arrayBuffer()));
}

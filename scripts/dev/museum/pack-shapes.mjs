/*
 * Packs the sculptures for the site: node scripts/dev/museum/pack-shapes.mjs <folder with made shapes> [names that start with ...]
 *
 * Reads what works/*.py made (<name>.bin: a header and plain numbers) and writes public/gallery/works/<name>.bin, and
 * <name>-s.bin for phones: fewer faces where nobody can see it, whole numbers instead of fractions, each kept as its step
 * from the one before, low bytes together and high bytes together, then deflated. src/lib/gallery/works/shapes.ts reads it.
 * (meshoptimizer comes with @types/three.)
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { MeshoptEncoder as Order, MeshoptSimplifier as Simple } from "meshoptimizer";

const [from, ...only] = process.argv.slice(2);
const TO = "public/gallery/works";
await Promise.all([Order.ready, Simple.ready]);
mkdirSync(TO, { recursive: true });

const KINDS = { f4: Float32Array, u1: Uint8Array, u4: Uint32Array };
/** How far a surface may move, in meters: at the size it stands in the hall, less than a dot of the screen. */
const OFF = { "": 0.00035, "-s": 0.0011 };
/** Fine parts keep more, plain ground less. */
const FINE = {
  "water-brass": 0.6,
  "book-sun": 0.6,
  "water-tree": 1.5,
  "water-apple": 0.3,
  "water-bitten": 0.3,
  "water-roots": 1.5,
  "book-ground": 1.6,
  toy: 4,
  "toy-wings": 4,
  dragon: 1.6,
  "dragon-wings": 0.4,
  "knight-rock": 1.8,
  "bat-rock": 2.4,
  "bat-bat": 0.3,
  "bat-helmet": 0.6,
  "bat-shirt": 0.55,
  "bat-pants": 0.75,
  "bat-skin": 0.5,
  "bat-gloves": 0.8,
  "robin-bare": 0.3,
  "robin-body": 0.6,
  "robin-nest": 1.9,
  "robin-rock": 3,
  "spotter-rock": 1.8,
  "spotter-body": 0.9,
  "spotter-trunks": 0.6,
  "spotter-belt": 1.6,
  "spotter-beard": 1.0,
  "spotter-hand": 0.5,
  "spotter-screen": 0.1,
  "spotter-plate": 3.0,
};

/** The middle and half the width of each column's numbers. */
function range(a, size) {
  const lo = Array(size).fill(Infinity);
  const hi = Array(size).fill(-Infinity);
  a.forEach((v, i) => {
    lo[i % size] = Math.min(lo[i % size], v);
    hi[i % size] = Math.max(hi[i % size], v);
  });
  const short = (v) => +v.toPrecision(8);
  return [
    lo.map((l, k) => short((l + hi[k]) / 2)),
    lo.map((l, k) => short(Math.max((hi[k] - l) / 2, 1e-6))),
  ];
}
/** `n` whole numbers as steps, small ones either way as small numbers; low bytes first, then high ones. */
function steps(n, at) {
  const out = new Uint8Array(n * 2);
  for (let i = 0, last = 0; i < n; i++) {
    const v = at(i);
    const d = ((v - last) << 16) >> 16;
    const z = ((d << 1) ^ (d >> 15)) & 0xffff;
    last = v;
    out[i] = z & 255;
    out[i + n] = z >> 8;
  }
  return out;
}
/** A direction as a place on a folded-out octahedron. */
function folded(x, y, z) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let [u, v] = [x / s, y / s];
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return [Math.round(u * 1023), Math.round(v * 1023)];
}
function save(name, head, blobs) {
  const text = Buffer.from(JSON.stringify(head));
  const long = Buffer.alloc(4);
  long.writeUInt32LE(text.length);
  const out = deflateSync(Buffer.concat([long, text, ...blobs]), { level: 9 });
  writeFileSync(join(TO, `${name}.bin`), out);
  return out.length;
}

function film(name, head, part) {
  const h = { film: {} };
  const blobs = [];
  for (const [k, [start, dims]] of Object.entries(head)) {
    const n = dims.reduce((x, y) => x * y, 1);
    const a = part(Float32Array, start, n);
    const row = n / dims[0];
    if (dims[0] < 200) {
      h.film[k] = { dims };
      blobs.push(new Uint8Array(a.buffer));
      continue;
    }
    const r = range(a, row);
    /* every column's low bytes, then every column's high bytes */
    const out = new Uint8Array(n * 2);
    for (let j = 0; j < row; j++) {
      const s = steps(dims[0], (i) => Math.round(((a[i * row + j] - r[0][j]) / r[1][j]) * 32767));
      out.set(s.subarray(0, dims[0]), j * dims[0]);
      out.set(s.subarray(dims[0]), n + j * dims[0]);
    }
    h.film[k] = { dims, range: r };
    blobs.push(out);
  }
  return save(name, h, blobs);
}

/** How a thing gives as it moves (wear.py): moments of cloth (key), of which a phone needs all; or a few shapes (soft), the first ones the largest. Eight bits are plenty, and a small shape
 *  needs fewer: nothing finer than FEEL is kept (three of place, three of which way it faces, one of how deep in a fold). */
const FEEL = [0.0003, 0.0003, 0.0003, 0.024, 0.024, 0.024, 0.03];
const SOFT = { "": 32, "-s": 10 };
const GIVES = /^(soft|key)\d/;
function soft(n, a, size) {
  const most = Array.from({ length: size }, (_, c) => {
    let m = 1e-9;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i * size + c]));
    return +Math.max(m, FEEL[c] * 127).toPrecision(6);
  });
  const out = new Uint8Array(n * size);
  for (let c = 0; c < size; c++)
    for (let i = 0, last = 0; i < n; i++) {
      const v = Math.round((a[i * size + c] / most[c]) * 127) + 128;
      out[c * n + i] = v - last;
      last = v;
    }
  return [out, most];
}

/** Fewer faces: the shades painted on it and the way it faces count as well as its shape. */
function simpler(raw, n, most, bends) {
  /* a dragon is cast straight and lives bent: judged straight, one long face from end to end of its tail would do */
  const at = bends
    ? raw.position.a.map(
        (v, i, a) => v + (i % 3 === 2 ? 0 : 0.1 * Math.sin(6 * a[i - (i % 3) + 2] + (i % 3) * 1.57))
      )
    : raw.position.a;
  /* and where it folds as it moves, however smooth it was cast */
  const folds = Object.keys(raw)
    .filter((k) => GIVES.test(k))
    .slice(0, 8);
  const wide = 7 + 3 * folds.length;
  const near = new Float32Array(n * wide);
  for (let i = 0; i < n; i++) {
    near.set(raw.normal.a.subarray(i * 3, i * 3 + 3), i * wide);
    for (let k = 0; k < 4; k++) near[i * wide + 3 + k] = raw.tone.a[i * 4 + k] / 255;
    folds.forEach((f, j) => near.set(raw[f].a.subarray(i * 7, i * 7 + 3), i * wide + 7 + 3 * j));
  }
  const weight = [
    0.004,
    0.004,
    0.004,
    0.012,
    0.012,
    0.012,
    0.012,
    ...folds.flatMap(() => [1, 1, 1]),
  ];
  const [found] = Simple.simplifyWithAttributes(
    raw.index.a,
    at,
    3,
    near,
    wide,
    weight.map((x) => (most > 0.0007 ? x * 0.5 : x)),
    null,
    Math.min(1200, raw.index.a.length),
    most,
    ["ErrorAbsolute"]
  );
  const index = new Uint32Array(found);
  /* numbers the points in the order they are first used, in `index` too */
  const [order, used] = Order.reorderMesh(index, true, true);
  const parts = {};
  for (const [k, { a, size }] of Object.entries(raw)) {
    if (k === "index") continue;
    const o = new a.constructor(used * size);
    /* `order` ends at the last point still in use */
    for (let i = 0; i < order.length; i++)
      if (order[i] !== 0xffffffff) o.set(a.subarray(i * size, i * size + size), order[i] * size);
    parts[k] = { a: o, size };
  }
  return { index, n: used, parts };
}

function shape(name, { index, n, parts }) {
  const h = { n, index: index?.length ?? 0, parts: [] };
  const blobs = [];
  if (index) {
    const out = new Uint8Array(index.length * 3);
    let top = 0;
    index.forEach((v, i) => {
      const back = top - v;
      if (back < 0) throw new Error(`${name}: point ${v} before ${top}`);
      if (!back) top++;
      for (let b = 0; b < 3; b++) out[i + b * index.length] = (back >> (8 * b)) & 255;
    });
    blobs.push(out);
  }
  for (const [k, { a, size }] of Object.entries(parts)) {
    if (a instanceof Uint8Array) {
      const out = new Uint8Array(n * 4);
      for (let c = 0; c < 4; c++)
        for (let i = 0, last = 0; i < n; i++) {
          out[c * n + i] = a[i * 4 + c] - last;
          last = a[i * 4 + c];
        }
      blobs.push(out);
      h.parts.push([k, "u1", 4]);
    } else if (k === "normal") {
      const f = Array.from({ length: n }, (_, i) => folded(...a.subarray(i * 3, i * 3 + 3)));
      for (const c of [0, 1]) blobs.push(steps(n, (i) => f[i][c]));
      h.parts.push([k, "oct", 3]);
    } else if (GIVES.test(k)) {
      const [out, most] = soft(n, a, size);
      blobs.push(out);
      h.parts.push([k, "i1", size, most]);
    } else {
      const r = range(a, size);
      for (let c = 0; c < size; c++)
        blobs.push(steps(n, (i) => Math.round(((a[i * size + c] - r[0][c]) / r[1][c]) * 32767)));
      h.parts.push([k, "i2", size, r]);
    }
  }
  return save(name, h, blobs);
}

const total = { "": 0, "-s": 0 };
for (const file of readdirSync(from).sort()) {
  const name = file.slice(0, -4);
  if (!file.endsWith(".bin") || (only.length && !only.some((p) => name.startsWith(p)))) continue;
  const b = readFileSync(join(from, file));
  const long = b.readUInt32LE(0);
  const head = JSON.parse(b.subarray(4, 4 + long));
  const part = (Kind, start, n) => {
    const at = b.byteOffset + 4 + long + start;
    return new Kind(b.buffer.slice(at, at + n * Kind.BYTES_PER_ELEMENT));
  };
  const sizes = [];
  if (Array.isArray(head)) {
    const raw = Object.fromEntries(
      head.map(([k, kind, size, start, n]) => [k, { a: part(KINDS[kind], start, n), size }])
    );
    const { a, size } = raw.position ?? raw.at;
    const n = a.length / size;
    for (const way of ["", "-s"]) {
      for (const k of Object.keys(raw))
        if (k.startsWith("soft") && +k.slice(4) >= SOFT[way]) delete raw[k];
      const it = raw.index
        ? simpler(raw, n, OFF[way] * (FINE[name] ?? 1), /^(dragon|toy)$/.test(name))
        : { index: null, n, parts: raw };
      sizes.push(shape(name + way, it));
      total[way] += sizes.at(-1);
    }
  } else {
    sizes.push(film(name, head, part));
    total[""] += sizes[0];
    total["-s"] += sizes[0];
  }
  console.log(name.padEnd(18), sizes.map((s) => `${s >> 10} KB`).join(", phone "));
}
console.log(`all: ${(total[""] / 1e6).toFixed(2)} MB, phone ${(total["-s"] / 1e6).toFixed(2)} MB`);

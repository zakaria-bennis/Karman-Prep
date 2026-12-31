/*
 * Reads what scripts/dev/museum/pack-shapes.mjs wrote into public/gallery/works: the sculptures' shapes and their films.
 * Every number is kept as its step from the one before, low bytes together and high bytes together, and the whole is
 * deflated. No WebAssembly: the site's security rules do not allow it.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  InterleavedBuffer,
  InterleavedBufferAttribute,
} from "three";
import type { Reel } from "./kit";

type Range = [number[], number[]];
interface Shape {
  /** Points, and corners of its faces. */
  n: number;
  index: number;
  /** Name, how it is kept, numbers a point, and between what they lie. */
  parts: [string, "u1" | "oct" | "i2" | "i1", number, (Range | number[])?][];
}
/** How a thing gives as it moves: shapes that are added before its bones bend it (form.js, SOFT). */
export interface Soft {
  picture: DataTexture;
  /** How many shapes, and how many of them at a time: all, or of the moments of a piece of cloth only those it is between. */
  many: number;
  once: number;
  /** For each: how far it reaches, x y z and how deep in a fold; and how it turns, x y z and nothing. */
  reach: Float32Array;
}
/** So much of each shape: which ones they are, and how far they reach now. Of cloth the few largest, and those make one whole. */
export function gives(soft: Soft, each: ArrayLike<number>, pick: Int32Array, much: Float32Array) {
  let whole = 1;
  if (pick.length === soft.many) pick.forEach((_, i) => (pick[i] = i));
  else {
    pick.fill(-1);
    whole = 0;
    for (let i = 0; i < pick.length; i++) {
      let best = -1;
      for (let k = 0; k < soft.many; k++)
        if ((best < 0 || each[k] > each[best]) && !pick.includes(k)) best = k;
      pick[i] = best;
      whole += Math.max(1e-6, each[best]);
    }
  }
  for (let i = 0; i < much.length; i++) {
    const k = pick[i >> 3];
    much[i] = (soft.reach[k * 8 + (i & 7)] * (each[k] ?? 0)) / whole;
  }
}
/** Points in a row of that picture. */
const ROW = 1024;
interface Film {
  film: Record<string, { dims: number[]; range?: Range }>;
}

async function open<T>(name: string, signal: AbortSignal): Promise<[T, Uint8Array]> {
  const res = await fetch(`/gallery/works/${name}.bin`, { signal });
  if (!res.ok || !res.body) throw new Error(`gallery: ${name} ${res.status}`);
  const raw = await new Response(
    res.body.pipeThrough(new DecompressionStream("deflate"))
  ).arrayBuffer();
  const long = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as T;
  return [head, new Uint8Array(raw, 4 + long)];
}

/** Steps, folded so that small ones either way are small numbers, back into whole numbers. */
const unfold = (z: number) => (z >>> 1) ^ -(z & 1);

export async function shape(name: string, signal: AbortSignal): Promise<BufferGeometry> {
  const [{ n, index, parts }, raw] = await open<Shape>(name, signal);
  const g = new BufferGeometry();
  let at = 0;
  if (index) {
    /* each corner counts back from the newest point so far */
    const o = n > 65535 ? new Uint32Array(index) : new Uint16Array(index);
    let top = 0;
    for (let i = 0; i < index; i++) {
      o[i] = top - (raw[i] | (raw[i + index] << 8) | (raw[i + 2 * index] << 16));
      if (o[i] === top) top++;
    }
    at = 3 * index;
    g.setIndex(new BufferAttribute(o, 1));
  }
  /** One column of whole numbers. */
  const column = (each: (i: number, v: number) => void) => {
    for (let i = 0, v = 0; i < n; i++) {
      v = ((v + unfold(raw[at + i] | (raw[at + n + i] << 8))) << 16) >> 16;
      each(i, v);
    }
    at += 2 * n;
  };
  const folds = parts.filter(([, kind]) => kind === "i1");
  const rows = Math.ceil(n / ROW);
  const soft = new Uint8Array(ROW * rows * folds.length * 8).fill(128);
  const reach = new Float32Array(folds.length * 8);
  for (const [what, kind, size, range] of parts) {
    if (kind === "i1") {
      const k = +what.replace(/^\D+/, "");
      (range as number[]).forEach((most, c) => {
        /* x y z, the turn's x y z, the fold: the fold goes fourth */
        const to = c < 3 ? c : c < 6 ? c + 1 : 3;
        reach[k * 8 + to] = (most * 255) / 127;
        for (let i = 0, v = 0; i < n; i++, at++)
          soft[((k * 2 + (to >> 2)) * rows * ROW + i) * 4 + (to & 3)] = v = (v + raw[at]) & 255;
      });
    } else if (kind === "u1") {
      const u = new Uint8Array(n * 4);
      for (let c = 0; c < 4; c++, at += n)
        for (let i = 0, v = 0; i < n; i++) u[i * 4 + c] = v = (v + raw[at + i]) & 255;
      g.setAttribute(what, new BufferAttribute(u, 4));
    } else if (kind === "oct") {
      /* a direction as a place on a folded-out octahedron */
      const s = new Int16Array(n * 4);
      column((i, v) => (s[i * 4] = v));
      column((i, v) => (s[i * 4 + 1] = v));
      for (let i = 0; i < n * 4; i += 4) {
        let x = s[i] / 1023;
        let y = s[i + 1] / 1023;
        const z = 1 - Math.abs(x) - Math.abs(y);
        const t = Math.max(-z, 0);
        x += x >= 0 ? -t : t;
        y += y >= 0 ? -t : t;
        const k = 32767 / Math.hypot(x, y, z);
        s[i] = Math.round(x * k);
        s[i + 1] = Math.round(y * k);
        s[i + 2] = Math.round(z * k);
      }
      g.setAttribute(what, new InterleavedBufferAttribute(new InterleavedBuffer(s, 4), 3, 0, true));
    } else {
      const f = new Float32Array(n * size);
      const [mid, half] = range as Range;
      for (let k = 0; k < size; k++)
        column((i, v) => (f[i * size + k] = (v / 32767) * half[k] + mid[k]));
      g.setAttribute(what, new BufferAttribute(f, size));
    }
  }
  if (folds.length) {
    const picture = new DataTexture(soft, ROW, rows * folds.length * 2);
    picture.needsUpdate = true;
    g.addEventListener("dispose", () => picture.dispose());
    const once = folds[0][0].startsWith("key") ? Math.min(4, folds.length) : folds.length;
    g.userData.soft = { picture, many: folds.length, once, reach } satisfies Soft;
  }
  return g;
}

export async function film(name: string, signal: AbortSignal): Promise<Record<string, Reel>> {
  const [{ film: reels }, raw] = await open<Film>(name, signal);
  let at = 0;
  return Object.fromEntries(
    Object.entries(reels).map(([k, { dims, range }]) => {
      const n = dims.reduce((x, y) => x * y, 1);
      const row = n / dims[0];
      if (!range) {
        /* a few numbers, as they are */
        const a = new Float32Array(raw.slice(at, at + n * 4).buffer);
        at += n * 4;
        return [k, { a, dims, row }];
      }
      const a = new Float32Array(n);
      const [mid, half] = range;
      for (let j = 0; j < row; j++)
        for (let t = 0, v = 0; t < dims[0]; t++) {
          const x = at + j * dims[0] + t;
          v = ((v + unfold(raw[x] | (raw[x + n] << 8))) << 16) >> 16;
          a[t * row + j] = (v / 32767) * half[j] + mid[j];
        }
      at += 2 * n;
      return [k, { a, dims, row }];
    })
  );
}

/*
 * The coast's baked files, read back into meshes and pictures (scripts/dev/coast-bake.py writes them, and
 * describes the layout). Distances are metres. x runs along the coast and repeats every `period`; -z is out
 * to sea; y is up.
 */
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import { placeFile } from "@/lib/places/kit";

/** The part of the world the sea's pictures cover, from out at sea to inland. */
export const MAP = { z0: -640, z1: 384, period: 3072 } as const;

interface Part {
  cols: number;
  rows: number;
  x: number;
  z: number;
  /** Where its pictures lie, as shares of the whole: left, top, width, height. */
  u: number;
  v: number;
  w: number;
  h: number;
}

async function unpack(name: string): Promise<Uint8Array> {
  const res = await fetch(placeFile("coast", name));
  if (!res.ok || !res.body) throw new Error(`coast: ${res.status}`);
  const raw = res.body.pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(raw).arrayBuffer());
}

/** Two halves of whole numbers, low bytes first, as the numbers. */
const joined = (raw: Uint8Array): Int16Array => {
  const n = raw.length / 2;
  return Int16Array.from({ length: n }, (_, i) => ((raw[i] | (raw[n + i] << 8)) << 16) >> 16);
};

/** Undoes "each number as its step from its neighbours". */
function summed(steps: Int16Array, from: number, cols: number, rows: number): Float32Array {
  const out = new Float32Array(cols * rows);
  for (let j = 0, i = 0; j < rows; j++)
    for (let c = 0; c < cols; c++, i++)
      out[i] =
        steps[from + i] +
        (c ? out[i - 1] : 0) +
        (j ? out[i - cols] : 0) -
        (c && j ? out[i - cols - 1] : 0);
  return out;
}

/** A sheet of points drawn at several finenesses: `index(step)` joins every step-th point. */
export interface Sheet {
  part: Part;
  geometry: BufferGeometry;
}

function sheet(
  part: Part,
  xyz: Float32Array[],
  step: number,
  tall: number,
  along?: Float32Array
): Sheet {
  const { cols, rows } = part;
  const n = cols + 1; // the first column again at the end, so the picture does not run backwards there
  const pos = new Float32Array(n * rows * 3);
  const uv = new Float32Array(n * rows * 2);
  for (let j = 0, k = 0, t = 0; j < rows; j++)
    for (let c = 0; c < n; c++) {
      const i = j * cols + (c % cols);
      const base = along ? along[c % cols] + (c === cols ? MAP.period : 0) : part.x;
      pos[k++] = xyz[0][i] * step + base;
      pos[k++] = xyz[1][i] * step;
      pos[k++] = xyz[2][i] * step + part.z;
      uv[t++] = part.u + (c / cols) * part.w;
      uv[t++] = part.v + ((j / (rows - 1)) * (part.h * tall - 1) + 0.5) / tall;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  return { part, geometry };
}

/** Which points to join for columns `from` to `to`, taking every `step`-th one. */
export function joinUp(cols: number, rows: number, from: number, to: number, step: number) {
  const n = cols + 1;
  const index = new Uint32Array(((to - from) / step) * ((rows - 1) / step) * 6);
  let k = 0;
  for (let j = 0; j < rows - 1; j += step)
    for (let c = from; c < to; c += step) {
      const a = j * n + c;
      const b = a + step;
      const d = a + step * n;
      index.set([a, d, b, b, d, d + step], k);
      k += 6;
    }
  return new BufferAttribute(index, 1);
}

/** The cliff wall first, then the standing rocks, then the low ones. */
export async function loadShape(): Promise<Sheet[]> {
  const raw = await unpack("shape.bin");
  const size = new DataView(raw.buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size))) as {
    /** Rows in the rock's pictures. */
    tall: number;
    step: number;
    parts: Part[];
  };
  const steps = joined(raw.slice(4 + size));
  let at = head.parts[0].cols;
  let sum = 0;
  const along = Float32Array.from(steps.subarray(0, at), (d) => (sum += d) * 0.01);
  return head.parts.map((part, i) => {
    const xyz = [0, 1, 2].map(() => {
      const one = summed(steps, at, part.cols, part.rows);
      at += part.cols * part.rows;
      return one;
    });
    return sheet(part, xyz, head.step, head.tall, i ? undefined : along);
  });
}

/** How much later each swell arrives than it would on the open sea. */
export async function loadPhase(): Promise<DataTexture> {
  const [cols, rows] = [384, 128];
  const n = summed(joined(await unpack("phase.bin")), 0, cols, rows);
  const half = Uint16Array.from(n, (v) => DataUtils.toHalfFloat(v * 0.02));
  const t = new DataTexture(half, cols, rows, RedFormat, HalfFloatType);
  t.wrapS = RepeatWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Grey pictures laid one under another in a file, as the red, green, blue and alpha of one texture. */
export function together(img: HTMLImageElement, count: number, repeats = false): DataTexture {
  const w = img.naturalWidth;
  const h = img.naturalHeight / count;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h * count;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("coast: no canvas");
  pen.drawImage(img, 0, 0);
  const out = new Uint8Array(w * h * 4).fill(255);
  for (let c = 0; c < count; c++) {
    const { data } = pen.getImageData(0, h * c, w, h);
    for (let i = 0; i < w * h; i++) out[i * 4 + c] = data[i * 4];
  }
  const t = new DataTexture(out, w, h, RGBAFormat, UnsignedByteType);
  t.colorSpace = NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

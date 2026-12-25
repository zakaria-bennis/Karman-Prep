/*
 * Reads what scripts/dev/museum/pack.py wrote into public/gallery: meshes and tracks as one deflated file each, and
 * the light on them as pictures.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  type Texture,
} from "three";
import { picture, texture } from "@/lib/places/kit";

const KINDS = { i2: Int16Array, u2: Uint16Array, u4: Uint32Array } as const;

interface Shape {
  mid: [number, number, number];
  half: [number, number, number];
  parts: [string, keyof typeof KINDS, number, number][];
}

/** A mesh in its bay's own frame; its points lie between -1 and 1 and are put in place by `half` and `mid`. */
export interface Solid {
  geometry: BufferGeometry;
  mid: Shape["mid"];
  half: Shape["half"];
}

/** One deflated file: its header, and where its numbers start. */
async function unzip<T>(name: string, signal: AbortSignal): Promise<[T, ArrayBuffer, number]> {
  const res = await fetch(`/gallery/${name}.bin`, { signal });
  if (!res.ok || !res.body) throw new Error(`gallery: ${name} ${res.status}`);
  const raw = await new Response(
    res.body.pipeThrough(new DecompressionStream("deflate"))
  ).arrayBuffer();
  const long = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as T;
  return [head, raw, 4 + long];
}

export async function solid(name: string, signal: AbortSignal): Promise<Solid> {
  const [head, raw, start] = await unzip<Shape>(name, signal);
  const geometry = new BufferGeometry();
  let from = start;
  for (const [what, kind, size, count] of head.parts) {
    const Kind = KINDS[kind];
    const flat = new Kind(raw, from, size * count);
    from += Math.ceil(flat.byteLength / 4) * 4;
    if (what === "index") {
      geometry.setIndex(new BufferAttribute(flat, 1));
      continue;
    }
    /* one column after another in the file; side by side for the graphics card, padded to whole words */
    const wide = size + (size % 2);
    const mixed = new Kind(wide * count);
    for (let s = 0; s < size; s++)
      for (let i = 0; i < count; i++) mixed[i * wide + s] = flat[s * count + i];
    geometry.setAttribute(what, new BufferAttribute(mixed, wide, what !== "part"));
  }
  return { geometry, mid: head.mid, half: head.half };
}

/** How an exhibit moves, 30 frames a second: three points of the picture for each part, one row for each frame. */
export interface Track {
  poses: DataTexture;
  frames: number;
  /** How far each ink drawing has come, frame by frame. */
  clock: number[][];
}

/** Numbers of each part in a frame: place, size, turn, growth. */
const COLUMNS = 9;

export async function track(name: string, signal: AbortSignal): Promise<Track> {
  const [head, raw, start] = await unzip<{
    frames: number;
    movers: number;
    reach: number[];
    clock?: number[][];
  }>(name, signal);
  const { frames, movers, reach } = head;
  const steps = new Int16Array(raw, start, frames * movers * COLUMNS);
  const wide = movers * 3;
  const out = new Float32Array(wide * frames * 4);
  let i = 0;
  for (let m = 0; m < movers; m++)
    for (let c = 0; c < COLUMNS; c++) {
      let sum = 0;
      for (let f = 0; f < frames; f++) {
        sum = ((sum + steps[i++]) << 16) >> 16;
        out[(f * wide + m * 3) * 4 + c] = (sum / 32767) * reach[c];
      }
    }
  const poses = new DataTexture(out, wide, frames, RGBAFormat, FloatType);
  poses.needsUpdate = true;
  return { poses, frames, clock: head.clock ?? [] };
}

/** A picture of numbers. What is looked at from the side or from afar gets smaller copies. */
export async function sheet(name: string, copies = true): Promise<Texture> {
  const t = texture(await picture(`/gallery/${name}.webp`));
  t.minFilter = copies ? LinearMipmapLinearFilter : LinearFilter;
  t.generateMipmaps = copies;
  t.anisotropy = copies ? 4 : 1;
  return t;
}

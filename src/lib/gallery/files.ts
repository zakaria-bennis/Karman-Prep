/*
 * Reads what scripts/dev/gallery/pack.py wrote into public/gallery: meshes as one deflated file each, and light and
 * scans as pictures.
 */
import {
  BufferAttribute,
  BufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  type Texture,
} from "three";
import { picture, texture } from "@/lib/places/kit";

const at = (file: string) =>
  `${(globalThis as { __galleryBase?: string }).__galleryBase ?? "/gallery/"}${file}`;

const KINDS = {
  i1: Int8Array,
  u1: Uint8Array,
  i2: Int16Array,
  u2: Uint16Array,
  u4: Uint32Array,
} as const;

interface Head {
  mid: [number, number, number];
  half: [number, number, number];
  grain: number;
  /** What each run of corners is made of. */
  groups: [string, number, number][];
  parts: [string, keyof typeof KINDS, number, number][];
}

export interface Solid {
  geometry: BufferGeometry;
  mid: Head["mid"];
  half: Head["half"];
  grain: number;
  made: string[];
}

export function unpack(raw: ArrayBuffer): Solid {
  const long = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as Head;
  const g = new BufferGeometry();
  let from = 4 + long;
  for (const [name, kind, size, count] of head.parts) {
    const Kind = KINDS[kind];
    const flat = new Kind(raw, from, size * count);
    from += Math.ceil(flat.byteLength / 4) * 4;
    if (name === "index") {
      g.setIndex(new BufferAttribute(flat, 1));
      continue;
    }
    /* one column after another in the file; side by side for the graphics card, padded to whole words */
    const wide = kind === "i2" || kind === "u2" ? size + (size % 2) : Math.ceil(size / 4) * 4;
    const mixed = new Kind(wide * count);
    for (let s = 0; s < size; s++)
      for (let i = 0; i < count; i++) mixed[i * wide + s] = flat[s * count + i];
    g.setAttribute(name, new BufferAttribute(mixed, wide, true));
  }
  head.groups.forEach(([, start, count], k) => g.addGroup(start, count, k));
  return {
    geometry: g,
    mid: head.mid,
    half: head.half,
    grain: head.grain,
    made: head.groups.map(([n]) => n),
  };
}

/** One deflated file, as plain numbers. */
export async function unzip(name: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(at(`${name}.bin`), { signal });
  if (!res.ok || !res.body) throw new Error(`gallery: ${name} ${res.status}`);
  return new Response(res.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
}

/**
 * Pictures whose points are plain numbers: how high the sand is, or when a line was drawn. Whole steps, each kept as
 * what is left after a guess from the two before it.
 */
export function numbers(raw: ArrayBuffer) {
  const long = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as {
    size: number;
    steps: number[];
    maps: string[];
  };
  const area = head.size * head.size;
  const bytes = new Uint8Array(raw, 4 + long);
  const maps: Record<string, Float32Array> = {};
  head.maps.forEach((name, k) => {
    const from = k * area * 2;
    const map = new Float32Array(area);
    let sum = 0;
    let step = 0;
    for (let i = 0; i < area; i++) {
      if (i % head.size === 0) sum = step = 0;
      step += ((bytes[from + i] | (bytes[from + area + i] << 8)) << 16) >> 16;
      sum += step;
      map[i] = sum * head.steps[k];
    }
    maps[name] = map;
  });
  return { size: head.size, maps };
}

export const solid = async (name: string, signal: AbortSignal): Promise<Solid> =>
  unpack(await unzip(name, signal));

/** A scan that repeats, or a sheet of light that does not. */
export async function sheet(name: string, repeats = false): Promise<Texture> {
  const t = texture(await picture(at(`${name}.webp`)), repeats);
  t.minFilter = repeats ? LinearMipmapLinearFilter : LinearFilter;
  t.generateMipmaps = repeats;
  return t;
}

/** The view all the way round, blurred step by step for rougher things. */
export async function round(name: string): Promise<Texture> {
  const t = await sheet(name, true);
  t.wrapS = RepeatWrapping;
  return t;
}

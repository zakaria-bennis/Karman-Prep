/*
 * Reads what scripts/dev/museum/pack.py wrote into public/gallery: the hall's shapes as one deflated file each, and the
 * light on them as pictures. The sculptures have their own (works/shapes.ts).
 */
import {
  BufferAttribute,
  BufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Texture,
} from "three";
import { picture, texture } from "@/lib/places/kit";

const KINDS = { i2: Int16Array, u2: Uint16Array, u4: Uint32Array } as const;

interface Shape {
  mid: [number, number, number];
  half: [number, number, number];
  parts: [string, keyof typeof KINDS, number, number][];
  /** How much of it there is without its silk and its frame (plain.py). */
  bare?: number;
}

/** A mesh in its bay's own frame; its points lie between -1 and 1 and are put in place by `half` and `mid`. */
export interface Solid {
  geometry: BufferGeometry;
  mid: Shape["mid"];
  half: Shape["half"];
  bare?: number;
}

export async function solid(name: string, signal: AbortSignal): Promise<Solid> {
  const res = await fetch(`/gallery/${name}.bin`, { signal });
  if (!res.ok || !res.body) throw new Error(`gallery: ${name} ${res.status}`);
  const raw = await new Response(
    res.body.pipeThrough(new DecompressionStream("deflate"))
  ).arrayBuffer();
  const long = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as Shape;
  const geometry = new BufferGeometry();
  let from = 4 + long;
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
    geometry.setAttribute(what, new BufferAttribute(mixed, wide, true));
  }
  return { geometry, mid: head.mid, half: head.half, bare: head.bare };
}

/** A picture of numbers. What is looked at from the side or from afar gets smaller copies. */
export async function sheet(name: string, copies = true): Promise<Texture> {
  const t = texture(await picture(`/gallery/${name}.webp`));
  t.minFilter = copies ? LinearMipmapLinearFilter : LinearFilter;
  t.generateMipmaps = copies;
  t.anisotropy = copies ? 4 : 1;
  return t;
}

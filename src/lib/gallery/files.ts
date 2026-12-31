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
import { CUT, RADIUS } from "./plan";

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

/** The same bay without the plain wall for the words: what lies from CUT.from to CUT.to along the round wall is taken out,
 *  and what comes after it (the next pilaster's near half) is turned back to meet the rest. */
export function shorter({ geometry, mid, half, bare }: Solid): Solid {
  const index = geometry.index!.array;
  const names = Object.keys(geometry.attributes);
  const from = names.map((n) => geometry.attributes[n] as BufferAttribute);
  const into = from.map((a) => Array.from(a.array));
  const wide = from.map((a) => a.itemSize);
  const place = names.indexOf("position");
  const most = 32767;
  const along = (i: number) => {
    const [x, , z] = [0, 1, 2].map(
      (k) => (into[place][i * wide[place] + k] / most) * half[k] + mid[k]
    );
    return Math.atan2(x, RADIUS - z) * RADIUS;
  };
  const count = () => into[place].length / wide[place];
  const here = Array.from({ length: count() }, (_, i) => along(i));
  /* the point of an edge that lies on the cut */
  const cuts = new Map<string, number>();
  const split = (a: number, b: number, at: number) => {
    const key = `${Math.min(a, b)},${Math.max(a, b)},${at}`;
    const known = cuts.get(key);
    if (known !== undefined) return known;
    const t = (at - here[a]) / (here[b] - here[a]);
    const n = count();
    into.forEach((list, k) => {
      for (let s = 0; s < wide[k]; s++) {
        const [u, v] = [list[a * wide[k] + s], list[b * wide[k] + s]];
        list.push(Math.round(u + (v - u) * t));
      }
    });
    here.push(at);
    cuts.set(key, n);
    return n;
  };
  const keep: number[] = [];
  const tail = new Set<number>();
  let plain = 0;
  /* the part of a face on one side of a cut, as a fan */
  const side = (face: number[], at: number, sign: 1 | -1) => {
    const out: number[] = [];
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      const [u, v] = [(here[a] - at) * sign, (here[b] - at) * sign];
      if (u >= 0) out.push(a);
      if (u * v < 0) out.push(split(a, b, at));
    });
    for (let i = 1; i + 1 < out.length; i++) keep.push(out[0], out[i], out[i + 1]);
    if (sign > 0) out.forEach((i) => tail.add(i));
  };
  for (let i = 0; i < index.length; i += 3) {
    if (i === bare) plain = keep.length;
    const face = [index[i], index[i + 1], index[i + 2]];
    side(face, CUT.from, -1);
    side(face, CUT.to, 1);
  }
  const back = (CUT.to - CUT.from) / RADIUS;
  const [cos, sin] = [Math.cos(back), Math.sin(back)];
  const spots = into[place];
  for (const i of tail) {
    const j = i * wide[place];
    const x = (spots[j] / most) * half[0] + mid[0];
    const z = RADIUS - ((spots[j + 2] / most) * half[2] + mid[2]);
    spots[j] = Math.round(((x * cos - z * sin - mid[0]) / half[0]) * most);
    spots[j + 2] = Math.round(((RADIUS - (z * cos + x * sin) - mid[2]) / half[2]) * most);
  }
  const g = new BufferGeometry();
  names.forEach((n, k) => {
    const Kind = from[k].array.constructor as Int16ArrayConstructor;
    g.setAttribute(n, new BufferAttribute(new Kind(into[k]), wide[k], from[k].normalized));
  });
  g.setIndex(new BufferAttribute(new (count() > 65535 ? Uint32Array : Uint16Array)(keep), 1));
  return { geometry: g, mid, half, bare: bare === undefined ? undefined : plain };
}

/** A picture of numbers. What is looked at from the side or from afar gets smaller copies. */
export async function sheet(name: string, copies = true): Promise<Texture> {
  const t = texture(await picture(`/gallery/${name}.webp`));
  t.minFilter = copies ? LinearMipmapLinearFilter : LinearFilter;
  t.generateMipmaps = copies;
  t.anisotropy = copies ? 4 : 1;
  return t;
}

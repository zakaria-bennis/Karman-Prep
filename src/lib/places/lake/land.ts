/*
 * The lake's mountains and trees as numbers and meshes. The land is a real range, worked out beforehand by
 * scripts/dev/lake-bake.py; it repeats every SPAN metres along the shore. x is along the shore, y is up, and
 * the camera looks toward -z. Everything is in metres.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RedFormat,
  RepeatWrapping,
  Sphere,
  UnsignedByteType,
  Vector3,
} from "three";
import { picture, placeFile } from "@/lib/places/kit";

/** These match lake-bake.py. */
export const SPAN = 19800;
export const NEAR = 420;
export const FAR = 8900;
const GW = 1024;
const GH = 512;
const LOW = -40;
const STEP = 0.5;
const CHUNKS = 16;

export interface Land {
  heights: Float32Array;
  shown: Uint8Array;
}

/** Unpacks the heights (each kept as its step from the three places before it) and what can be seen. */
export async function loadLand(): Promise<Land> {
  const res = await fetch(placeFile("lake", "height.bin"));
  if (!res.ok || !res.body) throw new Error(`lake: ${res.status}`);
  const raw = new Uint8Array(
    await new Response(res.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()
  );
  const count = GW * GH;
  const n = new Int32Array(count);
  const heights = new Float32Array(count);
  const shown = new Uint8Array(count);
  for (let j = 0, i = 0; j < GH; j++)
    for (let c = 0; c < GW; c++, i++) {
      const step = ((raw[i] | (raw[count + i] << 8)) << 16) >> 16;
      n[i] = step + (c ? n[i - 1] : 0) + (j ? n[i - GW] : 0) - (c && j ? n[i - GW - 1] : 0);
      heights[i] = LOW + STEP * n[i];
      shown[i] = (raw[count * 2 + (i >> 3)] >> (7 - (i & 7))) & 1;
    }
  return { heights, shown };
}

const zOf = (j: number) => -(NEAR + ((j + 0.5) / GH) * (FAR - NEAR));
const CELL = SPAN / GW;

/** One stretch of the range, where it stands along the shore; only what can be seen is kept. `every`: how
 *  many heights to step over (1 is all of them). */
function chunk(land: Land, at: number, every: number): BufferGeometry {
  const cols = GW / CHUNKS;
  const from = at * cols;
  const ids = new Map<number, number>();
  const pos: number[] = [];
  const index: number[] = [];
  const point = (c: number, j: number) => {
    const key = j * (cols + 1) + c;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
      pos.push((from + c + 0.5) * CELL, land.heights[j * GW + ((from + c) % GW)], zOf(j));
    }
    return id;
  };
  for (let j = 0; j + every < GH; j += every)
    for (let c = 0; c < cols; c += every) {
      let seen = false;
      for (let b = 0; b <= every && !seen; b++)
        for (let a = 0; a <= every && !seen; a++)
          seen = land.shown[(j + b) * GW + ((from + c + a) % GW)] === 1;
      if (!seen) continue;
      const a = point(c, j);
      const b = point(c + every, j);
      const d = point(c, j + every);
      const e = point(c + every, j + every);
      index.push(a, b, e, a, e, d);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

export interface Stretch {
  /** Its middle along the shore. */
  x: number;
  fine: BufferGeometry;
  coarse: BufferGeometry;
  trees: InstancedBufferGeometry;
}

export function stretches(land: Land, forest: Uint8Array, small: boolean): Stretch[] {
  return Array.from({ length: CHUNKS }, (_, k) => ({
    x: ((k + 0.5) * SPAN) / CHUNKS,
    fine: chunk(land, k, small ? 2 : 1),
    coarse: chunk(land, k, small ? 4 : 2),
    trees: stands(land, forest, k, small),
  }));
}

/** Stands of trees as upright pictures, thickest where the forest picture says so, out to where the ground's
 *  own colour is enough. */
function stands(land: Land, forest: Uint8Array, at: number, small: boolean) {
  const cols = GW / CHUNKS;
  const place: number[] = [];
  const kind: number[] = [];
  let seed = at * 977 + 13;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const last = small ? 170 : 215;
  for (let j = 1; j < last; j++)
    for (let c = 0; c < cols; c++) {
      const i = j * GW + ((at * cols + c) % GW);
      const near = j < 60;
      const thick = forest[i] / 255;
      for (let more = 0; more < (near ? 3 : 1); more++) {
        const r = next();
        const size = next();
        const dx = next();
        const dz = next();
        if (!land.shown[i] || land.heights[i] < (near ? 1.5 : 14)) continue;
        if (r > (thick - 0.32) * (near ? 1.5 : small ? 0.55 : 0.8)) continue;
        place.push(
          (at * cols + c + 0.5 + (dx - 0.5) * 1.6) * CELL,
          land.heights[i] - 2.5,
          zOf(j) + (dz - 0.5) * 20,
          (near ? 15 : 19) + size * 11
        );
        kind.push(Math.floor(next() * 4), thick * 0.4 + next() * 0.6);
      }
    }
  const g = new InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("place", new InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute("kind", new InstancedBufferAttribute(new Float32Array(kind), 2));
  g.instanceCount = place.length / 4;
  g.boundingSphere = new Sphere(new Vector3(((at + 0.5) * SPAN) / CHUNKS, 200, -2200), 2300);
  return g;
}

/** Reads a grey picture as plain numbers. */
async function grey(file: string) {
  const img = await picture(placeFile("lake", file));
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("lake: no canvas");
  ctx.drawImage(img, 0, 0);
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const one = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < one.length; i++) one[i] = rgba[i * 4];
  return { one, w: canvas.width, h: canvas.height };
}

export function numbers(
  data: Uint8Array,
  w: number,
  h: number,
  repeats: boolean,
  single = false
): DataTexture {
  const t = new DataTexture(data, w, h, single ? RedFormat : RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  if (repeats) t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** The land's pictures: slope (red, green), sun (blue), snow (alpha); and open sky (red), forest (green). */
export async function loadPaint() {
  const { one, w } = await grey("land.webp");
  const h = w / 2;
  const n = w * h;
  const a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = one[k * n + i];
  const hw = w / 2;
  const hh = h / 2;
  const b = new Uint8Array(hw * hh * 4);
  const forest = new Uint8Array(hw * hh);
  for (let j = 0, i = 0; j < hh; j++)
    for (let c = 0; c < hw; c++, i++) {
      b[i * 4] = one[4 * n + j * w + c];
      b[i * 4 + 1] = forest[i] = one[4 * n + j * w + hw + c];
      b[i * 4 + 3] = 255;
    }
  return { slopes: numbers(a, w, h, false), open: numbers(b, hw, hh, false), forest };
}

/** The shore's stones: slope (red, green), height (blue), how light each one is (alpha). */
export async function loadStones() {
  const { one, w } = await grey("stones.webp");
  const n = w * w;
  const out = new Uint8Array(n * 4);
  const at = (x: number, y: number) => one[((y + w) % w) * w + ((x + w) % w)];
  const steep = (0.2 / 255 / (2 * (7 / w))) * 127 * 0.7;
  for (let y = 0, i = 0; y < w; y++)
    for (let x = 0; x < w; x++, i++) {
      out[i * 4] = Math.min(255, Math.max(0, 128 + (at(x + 1, y) - at(x - 1, y)) * steep));
      out[i * 4 + 1] = Math.min(255, Math.max(0, 128 + (at(x, y + 1) - at(x, y - 1)) * steep));
      out[i * 4 + 2] = one[i];
      out[i * 4 + 3] = one[n + i];
    }
  return numbers(out, w, w, true);
}

/** The trees: how light (red) and where they are (alpha). */
export async function loadTrees() {
  const { one, w, h } = await grey("trees.webp");
  const n = (w * h) / 2;
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    out[i * 4] = one[i];
    out[i * 4 + 3] = one[n + i];
  }
  return numbers(out, w, h / 2, false);
}

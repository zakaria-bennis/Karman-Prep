// What a file really is and how long a video really runs, read from its own bytes: a name, a type or a length that a
// browser sends can say anything. Pure; `read` brings a piece of the file.
import type { FileType } from "./rules";

export type Read = (offset: number, length: number) => Promise<Uint8Array>;

const ascii = (b: Uint8Array, at: number, n: number) =>
  String.fromCharCode(...b.subarray(at, at + n));
const starts = (b: Uint8Array, ...sign: number[]) => sign.every((x, i) => b[i] === x);

/** From the first bytes of a file; null when it is none of the kinds we take. */
export function typeOf(b: Uint8Array): FileType | null {
  if (starts(b, 0xff, 0xd8, 0xff)) return "jpg";
  if (starts(b, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  if (ascii(b, 0, Math.min(b.length, 1024)).includes("%PDF-")) return "pdf";
  if (starts(b, 0x1a, 0x45, 0xdf, 0xa3)) return "webm";
  // an iPhone's photo (heic) is the same kind of box as a video, so its brand is read too
  if (ascii(b, 4, 4) === "ftyp" && !/^(hei|hev|mif|msf|avi)/.test(ascii(b, 8, 4))) return "mp4";
  return null;
}

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** At the end of a file, where the last moments of a recording are. */
const TAIL = 6 * 1024 * 1024;
const MOOV_MOST = 16 * 1024 * 1024;

/** The boxes straight inside [from, to). */
function* boxes(b: Uint8Array, from: number, to: number) {
  const v = view(b);
  for (let at = from; at + 8 <= to; ) {
    let size = v.getUint32(at);
    let head = 8;
    if (size === 1 && at + 16 <= to) {
      size = Number(v.getBigUint64(at + 8));
      head = 16;
    }
    if (size === 0) size = to - at;
    if (size < head || at + size > to) return;
    yield { name: ascii(b, at + 4, 4), body: at + head, end: at + size };
    at += size;
  }
}
const inside = (b: Uint8Array, at: { body: number; end: number } | undefined, name: string) =>
  at && [...boxes(b, at.body, at.end)].find((x) => x.name === name);

/** A clock box (mvhd, mdhd): ticks a second, and how many ticks. */
function clockOf(b: Uint8Array, at: { body: number; end: number }) {
  const v = view(b);
  const long = b[at.body] === 1;
  const t = at.body + (long ? 20 : 12);
  if (t + (long ? 12 : 8) > at.end) return { scale: 0, ticks: 0 };
  const ticks = long ? Number(v.getBigUint64(t + 4)) : v.getUint32(t + 4);
  // all ones: not known
  return { scale: v.getUint32(t), ticks: ticks >= (long ? 2 ** 63 : 0xffffffff) ? 0 : ticks };
}

async function mp4Seconds(read: Read, size: number): Promise<number | null> {
  let moov: Uint8Array | null = null;
  for (let at = 0, n = 0; at + 8 <= size && n < 64 && !moov; n++) {
    const head = await read(at, Math.min(16, size - at));
    const v = view(head);
    let long = v.getUint32(0);
    if (long === 1 && head.length >= 16) long = Number(v.getBigUint64(8));
    if (long === 0) long = size - at;
    if (long < 8) return null;
    if (ascii(head, 4, 4) === "moov") {
      if (long > MOOV_MOST || at + long > size) return null;
      moov = await read(at, long);
    }
    at += long;
  }
  if (!moov) return null;
  const root = [...boxes(moov, 0, moov.length)][0];
  const whole = inside(moov, root, "mvhd");
  const clock = whole && clockOf(moov, whole);
  if (clock?.scale && clock.ticks) return clock.ticks / clock.scale;
  // recorded in pieces, as a browser does: the last piece says when it begins, by its own track's clock
  const scales = new Map<number, number>();
  for (const trak of [...boxes(moov, root.body, root.end)].filter((x) => x.name === "trak")) {
    const tkhd = inside(moov, trak, "tkhd");
    const mdhd = inside(moov, inside(moov, trak, "mdia"), "mdhd");
    if (!tkhd || !mdhd) continue;
    const id = view(moov).getUint32(tkhd.body + (moov[tkhd.body] === 1 ? 20 : 12));
    scales.set(id, clockOf(moov, mdhd).scale);
  }
  const from = Math.max(0, size - TAIL);
  const b = await read(from, size - from);
  const v = view(b);
  let last: number | null = null;
  for (let i = b.length - 12; i >= 4; i--) {
    if (b[i] !== 0x6d || ascii(b, i, 4) !== "moof") continue;
    const end = i - 4 + v.getUint32(i - 4);
    if (end > b.length) continue;
    for (const traf of boxes(b, i + 4, end)) {
      const tfhd = traf.name === "traf" ? inside(b, traf, "tfhd") : undefined;
      const tfdt = inside(b, traf.name === "traf" ? traf : undefined, "tfdt");
      const scale = tfhd && scales.get(v.getUint32(tfhd.body + 4));
      if (!tfdt || !scale) continue;
      const ticks =
        b[tfdt.body] === 1 ? Number(v.getBigUint64(tfdt.body + 4)) : v.getUint32(tfdt.body + 4);
      last = Math.max(last ?? 0, ticks / scale);
    }
    if (last !== null) return last;
  }
  return null;
}

/** A WebM element: its id, where its body begins, and its size (null: until the next one of its kind). */
function element(b: Uint8Array, at: number) {
  const width = Math.clz32(b[at]) - 23;
  if (width > 4 || at + width >= b.length) return null;
  let id = 0;
  for (let i = 0; i < width; i++) id = id * 256 + b[at + i];
  const s = at + width;
  const long = Math.clz32(b[s]) - 23;
  if (long > 8 || s + long > b.length) return null;
  let size = b[s] & (0xff >> long);
  let open = size === 0xff >> long;
  for (let i = 1; i < long; i++) {
    size = size * 256 + b[s + i];
    open &&= b[s + i] === 0xff;
  }
  return { id, body: s + long, size: open ? null : size };
}
const number = (b: Uint8Array, at: number, n: number) => {
  let x = 0;
  for (let i = 0; i < n; i++) x = x * 256 + b[at + i];
  return x;
};
const [SEGMENT, INFO, SCALE, DURATION] = [0x18538067, 0x1549a966, 0x2ad7b1, 0x4489];
const [CLUSTER, TIME, SIMPLE, GROUP, BLOCK] = [0x1f43b675, 0xe7, 0xa3, 0xa0, 0xa1];

/** The last moment in this cluster, in the file's own ticks. */
function clusterEnd(b: Uint8Array, at: number): number | null {
  let base: number | null = null;
  let last = 0;
  for (let i = at; i < b.length; ) {
    const e = element(b, i);
    if (!e || e.id === CLUSTER || e.size === null) break;
    if (e.id === TIME && e.size <= 8) base = number(b, e.body, e.size);
    const block = e.id === GROUP ? element(b, e.body) : e;
    if (block && (block.id === SIMPLE || block.id === BLOCK) && block.body + 3 <= b.length) {
      const track = Math.clz32(b[block.body]) - 23;
      last = Math.max(last, view(b).getInt16(block.body + track));
    }
    i = e.body + e.size;
  }
  return base === null ? null : base + last;
}

async function webmSeconds(read: Read, size: number): Promise<number | null> {
  const head = await read(0, Math.min(size, 64 * 1024));
  let scale = 1e6;
  let said: number | null = null;
  const first = element(head, 0);
  for (let i = first ? first.body + (first.size ?? 0) : head.length; i < head.length; ) {
    const e = element(head, i);
    if (!e || e.id === CLUSTER) break;
    // these two are stepped into, and what is in them stepped over
    if (e.id === SEGMENT || e.id === INFO) {
      i = e.body;
      continue;
    }
    if (e.size === null || e.body + e.size > head.length) break;
    if (e.id === SCALE) scale = number(head, e.body, e.size);
    if (e.id === DURATION)
      said = e.size === 4 ? view(head).getFloat32(e.body) : view(head).getFloat64(e.body);
    i = e.body + e.size;
  }
  if (said && said > 0) return (said * scale) / 1e9;
  // a browser does not know the length while it records: the last block says it
  const from = Math.max(0, size - TAIL);
  const b = await read(from, size - from);
  for (let i = b.length - 8; i >= 0; i--) {
    if (b[i] !== 0x1f || number(b, i, 4) !== CLUSTER) continue;
    const e = element(b, i);
    const end = e && clusterEnd(b, e.body);
    if (end !== null) return (end * scale) / 1e9;
  }
  return null;
}

/** How long a video runs, in seconds; null when it does not say. */
export async function secondsOf(type: FileType, read: Read, size: number): Promise<number | null> {
  try {
    const n = await (type === "webm" ? webmSeconds : mp4Seconds)(read, size);
    return n !== null && Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    // it broke off in the middle, or is not what it says it is
    return null;
  }
}

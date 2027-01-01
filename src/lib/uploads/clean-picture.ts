// What a picture sent in a chat is kept as. Two things, both read from the file's own structure:
//   it holds still: what was checked is what is shown;
//   it says nothing of where or on what it was taken.
// The picture itself is copied byte for byte, never drawn again. A JPEG keeps which way up it goes.
import { imageTypeOf } from "./image-bytes";

export type CleanPicture =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; why: "moving" | "broken" };

const MOVING = { ok: false, why: "moving" } as const;
const BROKEN = { ok: false, why: "broken" } as const;
const text = (b: Uint8Array, at: number, n: number) =>
  String.fromCharCode(...b.subarray(at, at + n));
const joined = (parts: readonly Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

export function cleanPicture(bytes: Uint8Array): CleanPicture {
  switch (imageTypeOf(bytes)) {
    case "image/jpeg":
      return jpeg(bytes);
    case "image/png":
      return png(bytes);
    case "image/webp":
      return webp(bytes);
    case "image/gif":
      return gif(bytes);
    default:
      return BROKEN;
  }
}

/** Color and layout only: JFIF, the ICC color profile, Adobe's color note. */
const JPEG_KEEPS: Record<number, string> = { 0xe0: "JFIF", 0xe2: "ICC_PROFILE", 0xee: "Adobe" };

function jpeg(b: Uint8Array): CleanPicture {
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  let turned = 1;
  let scans = 0;
  let at = 2;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) return BROKEN;
    const marker = b[at + 1];
    if (marker === 0xff) {
      at += 1; // padding
      continue;
    }
    // the end: only the picture itself is kept
    if (marker === 0xd9) break;
    const size = (b[at + 2] << 8) | b[at + 3];
    const end = at + 2 + size;
    if (size < 2 || end > b.length) return BROKEN;
    const isNote = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (marker === 0xe1 && text(b, at + 4, 4) === "Exif") turned = wayUp(b.subarray(at + 10, end));
    const kept = JPEG_KEEPS[marker];
    if (!isNote || (kept && text(b, at + 4, kept.length) === kept)) parts.push(b.subarray(at, end));
    at = end;
    if (marker !== 0xda) continue;
    // the picture's own data runs to the next real marker
    scans++;
    const from = at;
    while (at + 1 < b.length) {
      const next = b[at + 1];
      if (b[at] === 0xff && next !== 0 && next !== 0xff && (next < 0xd0 || next > 0xd7)) break;
      at++;
    }
    if (at + 1 >= b.length) at = b.length; // cut short: kept to its last byte
    parts.push(b.subarray(from, at));
  }
  if (!scans) return BROKEN;
  if (turned > 1) parts.splice(1, 0, onlyWayUp(turned));
  parts.push(new Uint8Array([0xff, 0xd9]));
  return { ok: true, bytes: joined(parts) };
}

/** The Orientation (1 to 8) in a photo's Exif notes; 1 when it has none. */
function wayUp(tiff: Uint8Array): number {
  if (tiff.length < 14) return 1;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const little = text(tiff, 0, 2) === "II";
  const ifd = view.getUint32(4, little);
  if (ifd + 2 > tiff.length) return 1;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) return 1;
    if (view.getUint16(entry, little) !== 0x0112) continue;
    const value = view.getUint16(entry + 8, little);
    return value >= 1 && value <= 8 ? value : 1;
  }
  return 1;
}

/** Exif notes that hold the Orientation and nothing else. */
const onlyWayUp = (turned: number) =>
  new Uint8Array([
    ...[0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00], // APP1, 34 bytes, "Exif"
    ...[0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01], // big endian, one entry
    ...[0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, turned, 0x00, 0x00],
    ...[0x00, 0x00, 0x00, 0x00],
  ]);

/** Chunks that say something about the photo rather than draw it. */
const PNG_DROPS = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

function png(b: Uint8Array): CleanPicture {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  let at = 8;
  while (at + 12 <= b.length) {
    const kind = text(b, at + 4, 4);
    const end = at + 12 + view.getUint32(at);
    if (end > b.length) return BROKEN;
    if (kind === "acTL" || kind === "fcTL" || kind === "fdAT") return MOVING;
    if (!PNG_DROPS.has(kind)) parts.push(b.subarray(at, end));
    if (kind === "IEND") return { ok: true, bytes: joined(parts) };
    at = end;
  }
  return BROKEN;
}

function webp(b: Uint8Array): CleanPicture {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const parts: Uint8Array[] = [b.slice(0, 12)];
  let drawn = 0;
  let at = 12;
  while (at + 8 <= b.length) {
    const kind = text(b, at, 4);
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (at + 8 + size > b.length) return BROKEN;
    if (kind === "ANIM" || kind === "ANMF") return MOVING;
    if (kind === "VP8 " || kind === "VP8L") drawn++;
    if (kind === "VP8X") {
      if (b[at + 8] & 0x02) return MOVING;
      const head = b.slice(at, end);
      head[8] &= ~0x0c; // no Exif, no XMP
      parts.push(head);
    } else if (kind !== "EXIF" && kind !== "XMP ") parts.push(b.subarray(at, end));
    at = end;
  }
  if (drawn !== 1) return BROKEN;
  const bytes = joined(parts);
  new DataView(bytes.buffer).setUint32(4, bytes.length - 8, true);
  return { ok: true, bytes };
}

function gif(b: Uint8Array): CleanPicture {
  /** Past a run of sized blocks, to the byte after its end mark. */
  const past = (from: number) => {
    let p = from;
    while (p < b.length && b[p] !== 0) p += b[p] + 1;
    return p + 1;
  };
  const table = (flags: number) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);
  if (b.length < 14) return BROKEN;
  let at = 13 + table(b[10]);
  const parts: Uint8Array[] = [b.subarray(0, at)];
  let frames = 0;
  while (at < b.length) {
    const from = at;
    // the end: only the picture itself is kept
    if (b[at] === 0x3b) break;
    if (b[at] === 0x21) {
      at = past(at + 2);
      // how it is drawn, such as what is see-through, and not its notes
      if (b[from + 1] === 0xf9) parts.push(b.subarray(from, at));
    } else if (b[at] === 0x2c) {
      if (++frames > 1) return MOVING;
      if (at + 10 >= b.length) return BROKEN;
      at = past(at + 10 + table(b[at + 9]) + 1);
      parts.push(b.subarray(from, at));
    } else return BROKEN;
  }
  if (frames !== 1) return BROKEN;
  parts.push(new Uint8Array([0x3b]));
  return { ok: true, bytes: joined(parts) };
}

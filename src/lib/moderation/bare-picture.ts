/*
 * A picture with everything but the picture taken out: the place, the time and the phone that a camera writes
 * into the file, and any words put in it. Which way up it goes is kept. What it cannot read is given back as
 * it came. Pure.
 */
const joined = (parts: readonly Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const tag = (b: Uint8Array, at: number, n = 4) => String.fromCharCode(...b.subarray(at, at + n));
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** The turn (1 to 8) a camera's own notes give; 1 when they give none. */
function turnOf(exif: Uint8Array): number {
  const v = view(exif);
  const little = tag(exif, 0, 2) === "II";
  const at = v.getUint32(4, little);
  const many = v.getUint16(at, little);
  for (let i = 0; i < many; i++) {
    const row = at + 2 + i * 12;
    if (v.getUint16(row, little) === 0x0112) {
      const turn = v.getUint16(row + 8, little);
      return turn >= 1 && turn <= 8 ? turn : 1;
    }
  }
  return 1;
}

/** A camera's notes that say only which way up the picture goes. */
const onlyTurn = (turn: number) =>
  // prettier-ignore
  new Uint8Array([
    0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8,
    0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0,
  ]);

function bareJpeg(b: Uint8Array): Uint8Array {
  const kept = [b.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) return b;
    const kind = b[at + 1];
    // from here on it is the picture itself
    if (kind === 0xda) return joined([...kept, b.subarray(at)]);
    const end = at + 2 + view(b).getUint16(at + 2);
    const isExif = kind === 0xe1 && tag(b, at + 4) === "Exif";
    if (isExif) {
      const turn = turnOf(b.subarray(at + 10, end));
      if (turn > 1) kept.push(onlyTurn(turn));
    }
    // the sizes (E0), the colors (E2) and Adobe's own color mark (EE) belong to the picture
    const note = kind === 0xfe || (kind >= 0xe1 && kind <= 0xef && kind !== 0xe2 && kind !== 0xee);
    if (!note) kept.push(b.subarray(at, end));
    at = end;
  }
  return b;
}

const PNG_NOTES = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
function barePng(b: Uint8Array): Uint8Array {
  const kept = [b.subarray(0, 8)];
  for (let at = 8; at + 12 <= b.length; ) {
    const end = at + 12 + view(b).getUint32(at);
    if (!PNG_NOTES.has(tag(b, at + 4))) kept.push(b.subarray(at, end));
    at = end;
  }
  return joined(kept);
}

function bareWebp(b: Uint8Array): Uint8Array {
  const kept = [b.slice(0, 12)];
  for (let at = 12; at + 8 <= b.length; ) {
    const size = view(b).getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    const name = tag(b, at);
    if (name !== "EXIF" && name !== "XMP ") {
      const chunk = b.slice(at, end);
      // its list of what the file holds no longer names the two
      if (name === "VP8X") chunk[8] &= ~0x0c;
      kept.push(chunk);
    }
    at = end;
  }
  const out = joined(kept);
  view(out).setUint32(4, out.length - 8, true);
  return out;
}

export function bareOf(b: Uint8Array): Uint8Array {
  try {
    if (b[0] === 0xff && b[1] === 0xd8) return bareJpeg(b);
    if (tag(b, 1, 3) === "PNG") return barePng(b);
    if (tag(b, 0) === "RIFF" && tag(b, 8) === "WEBP") return bareWebp(b);
  } catch {
    // not laid out as its kind should be: the check still has to see it
  }
  return b;
}

// A picture as a PNG file, in plain code: a Worker has no picture library. Server and browser alike.

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (bytes: Uint8Array) => {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(kind: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = kind.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
  return out;
}

/** `bgrx`: four bytes a dot, blue first, as PDFium draws. */
export async function toPng(
  bgrx: Uint8Array,
  width: number,
  height: number,
  stride: number
): Promise<Uint8Array> {
  const rows = new Uint8Array(new ArrayBuffer((width * 3 + 1) * height));
  for (let y = 0, at = 0; y < height; y++) {
    at++; // no filter on the row
    for (let x = 0, from = y * stride; x < width; x++, from += 4) {
      rows[at++] = bgrx[from + 2];
      rows[at++] = bgrx[from + 1];
      rows[at++] = bgrx[from];
    }
  }
  const packed = new Uint8Array(
    await new Response(
      new Blob([rows]).stream().pipeThrough(new CompressionStream("deflate"))
    ).arrayBuffer()
  );
  const head = new Uint8Array(13);
  const v = new DataView(head.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  head.set([8, 2, 0, 0, 0], 8);
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk("IHDR", head),
    chunk("IDAT", packed),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

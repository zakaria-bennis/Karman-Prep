/*
 * A QR code for a short link, worked out here so the class board and a photo of paper work need no
 * library and no outside service. Byte mode, error correction M, versions 1 to 6 (up to 106
 * characters): a link is about 45 or 50. Follows ISO/IEC 18004; the masks are scored by its own
 * rules. Pure.
 */

/** Per version: data codewords in each block, then error-correction codewords in each block. */
const VERSIONS: { data: number[]; ec: number }[] = [
  { data: [16], ec: 10 },
  { data: [28], ec: 16 },
  { data: [44], ec: 26 },
  { data: [32, 32], ec: 18 },
  { data: [43, 43], ec: 24 },
  { data: [27, 27, 27, 27], ec: 16 },
];

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
}
const times = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

/** The error-correction codewords for one block (Reed-Solomon over GF(256)). */
function correction(data: readonly number[], n: number): number[] {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = Array<number>(gen.length + 1).fill(0);
    gen.forEach((g, j) => {
      next[j] ^= g;
      next[j + 1] ^= times(g, EXP[i]);
    });
    gen = next;
  }
  const rest = [...data, ...Array<number>(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    if (lead) gen.forEach((g, j) => (rest[i + j] ^= times(g, lead)));
  }
  return rest.slice(data.length);
}

/** The data and its correction, spread across the blocks in the order they are drawn. */
function codewords(text: string, version: number): number[] {
  const { data: sizes, ec } = VERSIONS[version - 1];
  const room = sizes.reduce((a, b) => a + b, 0);
  const bytes = [...new TextEncoder().encode(text)];
  const bits: number[] = [];
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  put(0b0100, 4);
  put(bytes.length, 8);
  bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, room * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; words.length < room; pad ^= 0xec ^ 0x11) words.push(pad);
  let at = 0;
  const blocks = sizes.map((n) => words.slice(at, (at += n)));
  const fixes = blocks.map((b) => correction(b, ec));
  const out: number[] = [];
  for (let i = 0; i < Math.max(...sizes); i++)
    for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ec; i++) for (const f of fixes) out.push(f[i]);
  return out;
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** The 15 format bits for level M and a mask. */
function format(mask: number): number {
  let rest = mask << 10; // level M is 00
  for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
  return ((mask << 10) | rest) ^ 0x5412;
}

/** How hard a finished code is to read: the standard's four penalties. */
function penalty(m: readonly (readonly boolean[])[]): number {
  const n = m.length;
  let score = 0;
  const lines = [...m, ...m.map((_, c) => m.map((row) => row[c]))];
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    const said = line.map((x) => (x ? "1" : "0")).join("");
    for (const like of ["10111010000", "00001011101"])
      for (let i = said.indexOf(like); i >= 0; i = said.indexOf(like, i + 1)) score += 40;
  }
  let dark = 0;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if (m[r][c]) dark++;
      if (
        r + 1 < n &&
        c + 1 < n &&
        m[r][c] === m[r][c + 1] &&
        m[r][c] === m[r + 1][c] &&
        m[r][c] === m[r + 1][c + 1]
      )
        score += 3;
    }
  return score + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
}

/** The code's squares, dark ones true, row by row. Null when the text is too long for it. */
export function qr(text: string): boolean[][] | null {
  const length = new TextEncoder().encode(text).length;
  const version =
    VERSIONS.findIndex((v) => v.data.reduce((a, b) => a + b, 0) * 8 >= 12 + length * 8) + 1;
  if (!version) return null;
  const n = version * 4 + 17;
  const cells = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const kept = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const set = (r: number, c: number, on: boolean) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    cells[r][c] = on;
    kept[r][c] = true;
  };
  // the three corners, each with its white edge
  for (const [r0, c0] of [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ])
    for (let r = -1; r <= 7; r++)
      for (let c = -1; c <= 7; c++) {
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(r0 + r, c0 + c, ring !== 2 && ring < 4);
      }
  // the small square, from version 2
  if (version > 1)
    for (let r = -2; r <= 2; r++)
      for (let c = -2; c <= 2; c++)
        set(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // the format's places, kept free until the mask is known
  const formatAt = (i: number): [[number, number], [number, number]] => [
    i < 6 ? [i, 8] : i < 8 ? [i + 1, 8] : i === 8 ? [8, 7] : [8, 14 - i],
    i < 8 ? [8, n - 1 - i] : [n - 15 + i, 8],
  ];
  for (let i = 0; i < 15; i++) for (const [r, c] of formatAt(i)) set(r, c, false);
  set(n - 8, 8, true);

  // the words, two columns at a time, up then down
  const words = codewords(text, version);
  let bit = 0;
  let up = true;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let k = 0; k < n; k++)
      for (const c of [right, right - 1]) {
        const r = up ? n - 1 - k : k;
        if (kept[r][c]) continue;
        cells[r][c] = Boolean((words[bit >> 3] >> (7 - (bit & 7))) & 1);
        bit++;
      }
    up = !up;
  }

  const drawn = MASKS.map((mask, k) => {
    const m = cells.map((row, r) => row.map((on, c) => (kept[r][c] ? on : on !== mask(r, c))));
    const f = format(k);
    for (let i = 0; i < 15; i++) for (const [r, c] of formatAt(i)) m[r][c] = Boolean((f >> i) & 1);
    return { m, score: penalty(m) };
  });
  return drawn.reduce((a, b) => (b.score < a.score ? b : a)).m;
}

/** The dark squares as one SVG path, each square one unit. */
export const qrPath = (cells: readonly (readonly boolean[])[]): string =>
  cells.flatMap((row, r) => row.map((on, c) => (on ? `M${c} ${r}h1v1h-1z` : ""))).join("");

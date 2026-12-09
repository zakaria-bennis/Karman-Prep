import sharp from "sharp";
const dir = process.argv[2], out = process.argv[3];
const idx = Array.from({ length: 15 }, (_, k) => 1 + k * 10 + 9).map((n) => Math.min(n, 150));
const W = 320, H = 180;
const tiles = await Promise.all(idx.map(async (n, k) => ({
  input: await sharp(`${dir}/${String(n).padStart(4, "0")}.webp`).resize(W, H).composite([{ input: Buffer.from(`<svg width="${W}" height="${H}"><text x="8" y="24" font-size="22" fill="yellow" font-family="Helvetica">${n}</text></svg>`) }]).png().toBuffer(),
  left: (k % 5) * W, top: Math.floor(k / 5) * H,
})));
await sharp({ create: { width: W * 5, height: H * 3, channels: 3, background: "#000" } }).composite(tiles).png().toFile(out);

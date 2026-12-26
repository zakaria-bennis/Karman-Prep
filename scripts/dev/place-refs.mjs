// Real photographs to compare a place with, from Wikimedia Commons, and one sheet of them all with their numbers.
//   node scripts/dev/place-refs.mjs <folder outside the repository> "<search>" ["<search>" ...]
// For looking at, and for the blind test. They never enter the repository or a picture of ours.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const [out, ...searches] = process.argv.slice(2);
if (!searches.length) throw new Error('usage: place-refs.mjs <folder> "<search>" ...');
mkdirSync(out, { recursive: true });
const headers = { "User-Agent": "reference-lookup/1.0" };
const found = new Map();
for (const search of searches) {
  const ask = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: "14",
    gsrsearch: `${search} filetype:bitmap`,
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "1600",
  });
  const answer = await fetch(`https://commons.wikimedia.org/w/api.php?${ask}`, { headers });
  const { query, error } = await answer.json();
  if (error) throw new Error(`Wikimedia Commons: ${error.info}`); // it is often "too busy": try again later
  for (const page of Object.values(query?.pages ?? {})) {
    const info = page.imageinfo?.[0];
    const shape = info ? info.width / info.height : 0;
    if (info?.mime !== "image/jpeg" || info.width < 1600 || shape < 1.2 || shape > 1.9) continue;
    if (found.has(page.pageid)) continue;
    const file = await fetch(info.thumburl, { headers });
    if (!file.ok) continue;
    const picture = Buffer.from(await file.arrayBuffer());
    writeFileSync(join(out, `${page.pageid}.jpg`), picture);
    found.set(page.pageid, picture);
    console.log(page.pageid, page.title, info.extmetadata?.LicenseShortName?.value ?? "");
  }
}
const [W, H, ACROSS] = [480, 330, 4];
const parts = [];
for (const [id, picture] of found) {
  const [left, top] = [(parts.length % ACROSS) * W, Math.floor(parts.length / ACROSS) * H];
  const words = `<svg width="${W}" height="${H}"><text x="6" y="${H - 6}" font-size="16" fill="#fff">${id}</text></svg>`;
  const small = await sharp(picture)
    .resize(W - 6, H - 26)
    .toBuffer();
  parts.push({
    left,
    top,
    input: await sharp(Buffer.from(words))
      .composite([{ input: small, left: 0, top: 0 }])
      .png()
      .toBuffer(),
  });
}
if (parts.length)
  await sharp({
    create: {
      width: W * ACROSS,
      height: H * Math.ceil(parts.length / ACROSS),
      channels: 3,
      background: "#222",
    },
  })
    .composite(parts)
    .jpeg({ quality: 85 })
    .toFile(join(out, "sheet.jpg"));

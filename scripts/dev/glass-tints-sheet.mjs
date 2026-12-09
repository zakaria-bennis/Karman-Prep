// Contact sheets of the glass-tint pictures (glass-tints-shots.mjs): one overview, every tint in a
// row across the screens that matter most, and one sheet per tint with every screen, light and dark,
// on desktop, tablet and phone. Labels are drawn in plain words under each row.
// Usage: node scripts/dev/glass-tints-sheet.mjs [inDir] [outDir] [cityDir]
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const dir = process.argv[2] ?? "tmp/glass-tints";
const out = process.argv[3] ?? "tmp/glass-tints-sheets";
const cityDir = process.argv[4] ?? "tmp/glass-tints-city";
mkdirSync(out, { recursive: true });

const TINTS = ["frost", "blue", "rose", "green", "purple", "teal"];
const NAME = {
  frost: "Frost",
  blue: "Blue",
  rose: "Rose",
  green: "Green",
  purple: "Purple",
  teal: "Teal",
};
const SHOTS = [
  ["1-picked", "Answer picked"],
  ["2-calculator", "Calculator"],
  ["3-reference", "Reference sheet"],
  ["4-exit", "Exit"],
  ["5-wrong", "Wrong, explanation"],
  ["6-right", "Right"],
  ["7-typed", "Typed answer"],
  ["8-typed-wrong", "Typed, explanation"],
  ["9-reading", "Passage"],
];
const GAP = 12;
const LABEL = 34;
const BG = { r: 24, g: 24, b: 30, alpha: 1 };

const text = (words, width, size = 20) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${LABEL}"><text x="4" y="${LABEL - 10}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" fill="#f2efe8">${words}</text></svg>`
  );

async function thumb(file, height) {
  const img = sharp(file);
  const { width: w, height: h } = await img.metadata();
  const width = Math.round((w / h) * height);
  return { input: await img.resize({ height }).toBuffer(), width, height };
}

/** Lays rows of [label, files] out on one sheet. */
async function sheet(rows, height, path, heading) {
  const built = [];
  for (const [label, files] of rows) {
    const thumbs = [];
    for (const [file, caption] of files) thumbs.push({ ...(await thumb(file, height)), caption });
    built.push({ label, thumbs, width: thumbs.reduce((n, t) => n + t.width + GAP, GAP) });
  }
  const width = Math.max(...built.map((r) => r.width), 900);
  const rowH = LABEL + height + LABEL + GAP;
  const total = LABEL + 10 + built.length * rowH + GAP;
  const layers = [{ input: text(heading, width, 24), left: GAP, top: 6 }];
  built.forEach((r, i) => {
    const top = LABEL + 10 + i * rowH;
    layers.push({ input: text(r.label, width, 20), left: GAP, top });
    let left = GAP;
    for (const t of r.thumbs) {
      layers.push({ input: t.input, left, top: top + LABEL });
      layers.push({ input: text(t.caption, t.width, 15), left, top: top + LABEL + height });
      left += t.width + GAP;
    }
  });
  await sharp({ create: { width, height: total, channels: 4, background: BG } })
    .composite(layers)
    .jpeg({ quality: 82 })
    .toFile(path);
  console.log(path);
}

// the overview: each tint across the screens a student sees most
const KEY = [
  ["light-desktop-2-calculator", "Light, calculator"],
  ["dark-desktop-2-calculator", "Dark, calculator"],
  ["light-desktop-5-wrong", "Light, wrong + explanation"],
  ["dark-desktop-5-wrong", "Dark, wrong + explanation"],
  ["light-phone-3-reference", "Light, reference"],
  ["dark-phone-7-typed", "Dark, typed"],
  ["city-light-tablet-5-wrong", "City, light"],
  ["city-dark-phone-5-wrong", "City, dark"],
];
await sheet(
  TINTS.map((t) => [
    NAME[t],
    KEY.map(([k, c]) => [`${k.startsWith("city") ? cityDir : dir}/${t}-${k}.png`, c]),
  ]),
  300,
  `${out}/glass-tints-overview.jpg`,
  "Glass tints in the quiz: made-up questions only"
);

// one sheet per tint: every screen, light and dark, every size
for (const t of TINTS) {
  const rows = [];
  for (const mode of ["light", "dark"])
    for (const size of ["desktop", "tablet", "phone"])
      rows.push([
        `${NAME[t]}, ${mode}, ${size}`,
        SHOTS.map(([s, c]) => [`${dir}/${t}-${mode}-${size}-${s}.png`, c]),
      ]);
  for (const mode of ["light", "dark"])
    for (const size of ["desktop", "tablet", "phone"])
      rows.push([
        `${NAME[t]}, challenge over the city, ${mode}, ${size}`,
        SHOTS.filter(([s]) => !/^[234]-/.test(s)).map(([s, c]) => [
          `${cityDir}/${t}-city-${mode}-${size}-${s}.png`,
          c,
        ]),
      ]);
  await sheet(rows, 260, `${out}/glass-tints-${t}.jpg`, `${NAME[t]} glass in the quiz`);
}

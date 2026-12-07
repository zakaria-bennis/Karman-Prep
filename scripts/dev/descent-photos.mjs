// Prepares the photo look of the descent (/dev/descent?look=photo, 2026-12-06), once, offline.
// From the full-size open-licence photos (sources and licences in public/dev/descent/SOURCES.md):
//   - writes a web-sized copy of each photo, and
//   - for the two valley photos, finds where each ridge's skyline runs, column by column, from how light
//     the picture is (each farther ridge is lighter, through the haze), and writes those lines as JSON.
// The page then cuts each ridge out of the one photo along its line, so the ridges can slide apart as the
// camera comes down, with no extra image per ridge.
//
//   node scripts/dev/descent-photos.mjs --from <folder of the downloaded photos>
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const from = process.argv[process.argv.indexOf("--from") + 1];
const out = "public/dev/descent";
mkdirSync(out, { recursive: true });

const COLS = 960; // how many points along each skyline

/** the valleys: the photo, its web width, and the lightness steps between one ridge and the next */
const VALLEYS = [
  {
    name: "valley-sunrise",
    file: "valley-sunrise-1.jpg",
    width: 3000,
    cuts: [140, 82, 46],
    // checked by eye against the photo (2026-12-07): the middle line hops up onto the hill behind
    // between 63% and 74% across (that piece slid with the wrong ridge, like a pasted patch), and on the
    // right the nearest line wanders through the treetops of the near hill, whose real crest is the
    // middle line there
    fixes: [
      { line: 1, bridge: [0.632, 0.736] },
      { line: 2, follow: 1, blend: [0.8, 0.9] },
      { line: 2, soften: 4 },
    ],
  },
  { name: "valley-sunset", file: "valley-sunset-1.jpg", width: 2400, cuts: [114, 88, 64, 45] },
];
/** the seas of cloud, cropped to the cloud and a little sky */
const SEAS = [
  { name: "sea-dawn", file: "clouds-above-1.jpg", width: 2000, crop: { top: 0.35, right: 0 } },
  { name: "sea-day", file: "clouds-above-2.jpg", width: 2000, crop: { top: 0, right: 0.15 } },
];

for (const v of VALLEYS) {
  const src = path.join(from, v.file);
  await sharp(src)
    .resize(v.width)
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(out, `${v.name}.jpg`));
  const { data, info } = await sharp(src)
    .resize(COLS)
    .greyscale()
    .blur(1.2)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rgb = await sharp(src)
    .resize(COLS)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const L = (x, y) => data[y * w + x];
  // for each step, the first row (from the top) where the picture stays darker than it for 3 rows
  const lines = v.cuts.map((t) =>
    Array.from({ length: w }, (_, x) => {
      for (let y = 1; y < h - 3; y++)
        if (L(x, y) < t && L(x, y + 1) < t && L(x, y + 2) < t) {
          // where between this row and the one above the step falls, so the line is not in stairs
          const a = L(x, y - 1);
          const b = L(x, y);
          return y - 1 + (a > b ? Math.min(1, Math.max(0, (a - t) / (a - b))) : 1);
        }
      return h;
    })
  );
  // a nearer ridge never starts above a farther one; then smooth out single-column specks
  for (let i = 1; i < lines.length; i++)
    lines[i] = lines[i].map((y, x) => Math.max(y, lines[i - 1][x]));
  const smooth = lines.map((l) =>
    l.map((_, x) => [l[x - 1] ?? l[x], l[x], l[x + 1] ?? l[x]].sort((a, b) => a - b)[1])
  );
  for (const f of v.fixes ?? []) {
    const l = smooth[f.line];
    const at = (u) => Math.round(u * (w - 1));
    if (f.bridge) {
      // a straight run across a stretch where the line jumped onto another ridge
      const [a, b] = f.bridge.map(at);
      for (let x = a; x <= b; x++)
        l[x] = l[a - 1] + ((l[b + 1] - l[a - 1]) * (x - a + 1)) / (b - a + 2);
    }
    if (f.follow !== undefined) {
      // from here on this ridge's crest is another line's: ease into it, then keep to it
      const o = smooth[f.follow];
      const [a, b] = f.blend.map(at);
      const y0 = l[a];
      for (let x = a; x < w; x++) {
        const t = Math.min(1, (x - a) / (b - a));
        const ease = t * t * (3 - 2 * t);
        l[x] = Math.max(o[x], y0 + (o[x] - y0) * ease);
      }
    }
    if (f.soften) {
      // treetops: keep their shape, lose the stair steps
      const src2 = l.slice();
      for (let x = 0; x < w; x++) {
        let sum = 0,
          n = 0;
        for (let q = -f.soften; q <= f.soften; q++) {
          sum += src2[Math.min(w - 1, Math.max(0, x + q))];
          n++;
        }
        l[x] = Math.max(sum / n, f.line > 0 ? smooth[f.line - 1][x] : 0);
      }
    }
  }
  // what shows just above each nearer ridge's skyline (the sky, for the farthest): the colour to fill
  // behind that ridge, for when the two slide apart, so the gap reads as more of the same haze
  const haze = smooth.map((_, i) => {
    const next = smooth[i];
    const prev = i > 0 ? smooth[i - 1] : null;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let x = 0; x < w; x++) {
      const y1 = Math.floor(next[x]) - 1;
      const y0 = Math.max(prev ? Math.ceil(prev[x]) : 0, y1 - 8);
      for (let y = y0; y < y1; y++) {
        const o = (y * w + x) * 3;
        r += rgb.data[o];
        g += rgb.data[o + 1];
        b += rgb.data[o + 2];
        n++;
      }
    }
    const c = [r, g, b].map((v2) =>
      Math.round(v2 / Math.max(1, n))
        .toString(16)
        .padStart(2, "0")
    );
    return `#${c.join("")}`;
  });
  // the sky's colour at the very top, to carry the sky up past the photo's edge
  let r = 0,
    g = 0,
    b = 0;
  for (let x = 0; x < w; x++) {
    r += rgb.data[x * 3];
    g += rgb.data[x * 3 + 1];
    b += rgb.data[x * 3 + 2];
  }
  const top = `#${[r, g, b]
    .map((c) =>
      Math.round(c / w)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
  writeFileSync(
    path.join(out, `${v.name}.json`),
    JSON.stringify({
      aspect: +(w / h).toFixed(4),
      top,
      haze,
      lines: smooth.map((l) => l.map((y) => +(y / h).toFixed(4))),
    })
  );
  console.log(v.name, `${w}x${h}`, "haze", haze.join(" "), "top", top);
}

for (const s of SEAS) {
  const src = path.join(from, s.file);
  const meta = await sharp(src).metadata();
  const left = 0;
  const top = Math.round(meta.height * s.crop.top);
  const width = Math.round(meta.width * (1 - s.crop.right));
  await sharp(src)
    .extract({ left, top, width, height: meta.height - top })
    .resize(s.width)
    .jpeg({ quality: 78, mozjpeg: true })
    .toFile(path.join(out, `${s.name}.jpg`));
  console.log(s.name);
}

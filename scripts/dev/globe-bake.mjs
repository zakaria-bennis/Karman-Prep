/*
 * Makes the pictures and the land shapes of the globe on /sat-prep (src/lib/globe) from Natural Earth, which is in the
 * public domain (naturalearthdata.com). Run once; the results are kept in public/globe and src/lib/globe/shapes.json.
 *
 *   node scripts/dev/globe-bake.mjs <NE2_50M_SR_W.tif> <ne_50m_admin_0_countries.geojson>
 *
 * - world.webp: the whole Earth, repainted: the survey's shaded land is gathered into strokes (a Kuwahara filter:
 *   each point takes the calmest patch near it) and its colors are moved to Karman's own.
 * - near.webp: the part from Morocco to Bangladesh, finer, for the moment the globe comes close.
 * - clouds.webp: how high heaped clouds stand, drawn here from numbers.
 * - shapes.json: the borders of the countries with a page, in hundredths of a degree.
 */
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";

const [tif, countries] = process.argv.slice(2);
mkdirSync("public/globe", { recursive: true });
const raw = (img) => img.removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** Each point takes the average of the calmest of the four squares it touches: flat strokes with clean edges. */
function strokes({ data, info }, r) {
  const { width: w, height: h } = info;
  const W = w + 1;
  const sums = [0, 1, 2, 3].map(() => new Float64Array(W * (h + 1)));
  for (let y = 0; y < h; y++) {
    const run = [0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const light = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
      const v = [data[i], data[i + 1], data[i + 2], light * light];
      for (let c = 0; c < 4; c++) {
        run[c] += v[c];
        sums[c][(y + 1) * W + x + 1] = sums[c][y * W + x + 1] + run[c];
      }
    }
  }
  const out = Buffer.alloc(data.length);
  const box = (s, x0, y0, x1, y1) =>
    s[y1 * W + x1] - s[y0 * W + x1] - s[y1 * W + x0] + s[y0 * W + x0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = Infinity;
      let col = [0, 0, 0];
      for (const [dx, dy] of [
        [-r, -r],
        [0, -r],
        [-r, 0],
        [0, 0],
      ]) {
        const x0 = Math.max(0, x + dx);
        const y0 = Math.max(0, y + dy);
        const x1 = Math.min(w, x + dx + r + 1);
        const y1 = Math.min(h, y + dy + r + 1);
        const n = (x1 - x0) * (y1 - y0);
        const c = [0, 1, 2].map((k) => box(sums[k], x0, y0, x1, y1) / n);
        const light = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
        const spread = box(sums[3], x0, y0, x1, y1) / n - light * light;
        if (spread < best) {
          best = spread;
          col = c;
        }
      }
      out.set(col.map(Math.round), (y * w + x) * 3);
    }
  return out;
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const ramp = (stops, t) => {
  const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
  return mix(stops[Math.floor(x)], stops[Math.floor(x) + 1], x % 1);
};
const SEA = [
  [44, 88, 142],
  [66, 124, 178],
  [104, 166, 204],
  [158, 208, 222],
];
const GREEN = [
  [62, 106, 78],
  [104, 148, 92],
  [158, 184, 116],
  [204, 212, 150],
];
const SAND = [
  [168, 122, 92],
  [212, 168, 124],
  [240, 208, 160],
  [250, 228, 188],
];
const SNOW = [
  [142, 156, 196],
  [198, 208, 232],
  [238, 240, 248],
  [255, 255, 255],
];

/** The survey's colors, moved to ours by what each one is: sea, green land, dry land or snow. */
function repaint(px, at) {
  for (let i = 0; i < px.length; i += 3) {
    const [lon, lat] = at(i / 3);
    /* pale sand is as dull as snow in the survey, so where snow can lie is said here */
    const cold = Math.abs(lat) > 46 || lon < -60 || (lon > 66 && lon < 106 && lat > 26);
    const ice = lat < -60 || (lat > 59.5 && lon > -74 && lon < -11);
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    const light = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const sea = Math.min(1, Math.max(0, (b - r - 24) / 40));
    const most = Math.max(r, g, b);
    const dull = 1 - (most - Math.min(r, g, b)) / Math.max(1, most);
    const pale =
      Math.min(1, Math.max(0, (dull - 0.86) / 0.08)) *
      Math.min(1, Math.max(0, (light - 0.62) / 0.12));
    const snow = ice ? 1 : cold ? pale : 0;
    const dry = Math.min(1, Math.max(0, (r - g + 6) / 22));
    let c = mix(ramp(GREEN, (light - 0.5) / 0.38), ramp(SAND, (light - 0.52) / 0.42), dry);
    c = mix(c, ramp(SNOW, (light - 0.55) / 0.42), snow);
    c = mix(c, ramp(SEA, (light - 0.34) / 0.34), sea);
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
  }
  return px;
}

async function paint(img, file, r, quality, part) {
  const got = await raw(img);
  const px = repaint(
    strokes({ data: strokes(got, r), info: got.info }, Math.max(1, r - 1)),
    (i) => [
      part.west + (((i % got.info.width) + 0.5) / got.info.width) * part.wide,
      part.north - ((Math.floor(i / got.info.width) + 0.5) / got.info.height) * part.tall,
    ]
  );
  await sharp(px, { raw: { width: got.info.width, height: got.info.height, channels: 3 } })
    .webp({ quality, effort: 6 })
    .toFile(file);
}
const open = () => sharp(tif, { limitInputPixels: false });
/* longitude -22 to 98, latitude 44 to -14, on a survey of 30 points a degree */
export const NEAR = { west: -22, north: 44, wide: 120, tall: 58 };
await paint(open().resize(3072, 1536, { kernel: "lanczos3" }), "public/globe/world.webp", 2, 74, {
  west: -180,
  north: 90,
  wide: 360,
  tall: 180,
});
await paint(
  open().extract({
    left: (180 + NEAR.west) * 30,
    top: (90 - NEAR.north) * 30,
    width: NEAR.wide * 30,
    height: NEAR.tall * 30,
  }),
  "public/globe/near.webp",
  2,
  66,
  NEAR
);

/* ---- clouds: heaps of round heads, as a painter sets them; how high each point stands, so the light can turn
   around them (shader.ts) ---- */
const [CW, CH] = [2048, 1024];
const sky = new Float32Array(CW * CH);
let seed = 41;
const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wrap = (x) => ((x % CW) + CW) % CW;
/** One round head, `r` degrees wide each way, on the ball. */
function head(lon, lat, r, tall) {
  const squeeze = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const [ry, rx] = [(r / 180) * CH, (r / squeeze / 360) * CW];
  const [cx, cy] = [((lon + 180) / 360) * CW, ((90 - lat) / 180) * CH];
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(CH - 1, cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d >= 1) continue;
      const i = y * CW + wrap(x);
      const h = tall * Math.sqrt(1 - d);
      /* heads melt into each other a little */
      const [hi, lo] = [Math.max(sky[i], h), Math.min(sky[i], h)];
      sky[i] = hi + lo * lo * 0.12;
    }
}
for (let c = 0; c < 150; c++) {
  const lat = Math.asin(next() * 1.8 - 0.9) * (180 / Math.PI);
  const lon = next() * 360 - 180;
  const long = 5 + next() * 15;
  const heads = 14 + Math.floor(next() * 26);
  const lift = next() * 5 - 2.5;
  for (let k = 0; k < heads; k++) {
    const t = next() * 2 - 1;
    const mid = 1 - t * t;
    const squeeze = Math.max(0.3, Math.cos((lat * Math.PI) / 180));
    head(
      lon + (t * long) / squeeze,
      lat + t * lift + (next() - 0.4) * 3.4 * mid,
      0.55 + next() * (0.5 + 2.1 * mid),
      0.45 + 0.5 * next() * mid + 0.05
    );
  }
}
const grey = Buffer.from(Uint8Array.from(sky, (v) => Math.round(255 * Math.min(1, v))));
await sharp(grey, { raw: { width: CW, height: CH, channels: 1 } })
  .blur(1.3)
  .webp({ quality: 90 })
  .toFile("public/globe/clouds.webp");

/* ---- the borders ---- */
const WANT = {
  india: "IND",
  pakistan: "PAK",
  bangladesh: "BGD",
  egypt: "EGY",
  morocco: "MAR",
  algeria: "DZA",
  tunisia: "TUN",
  kenya: "KEN",
};
const all = JSON.parse(readFileSync(countries, "utf8")).features;
const far = (p, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  return l
    ? Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / l
    : Math.hypot(p[0] - a[0], p[1] - a[1]);
};
function thin(ps, e) {
  let [at, most] = [0, 0];
  for (let i = 1; i < ps.length - 1; i++) {
    const d = far(ps[i], ps[0], ps[ps.length - 1]);
    if (d > most) [at, most] = [i, d];
  }
  return most > e
    ? [...thin(ps.slice(0, at + 1), e).slice(0, -1), ...thin(ps.slice(at), e)]
    : [ps[0], ps[ps.length - 1]];
}
const shapes = {};
for (const [slug, code] of Object.entries(WANT)) {
  const f = all.find((x) => x.properties.ADM0_A3 === code);
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  shapes[slug] = polys
    .flatMap((p) => p)
    .map((ring) => {
      /* a ring is thinned in two halves, so it keeps two far corners */
      const half = ring.length >> 1;
      return [
        ...thin(ring.slice(0, half + 1), 0.05).slice(0, -1),
        ...thin(ring.slice(half), 0.05),
      ].slice(0, -1);
    })
    .filter((ring) => ring.length > 6)
    .map((ring) => ring.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100)]));
}
writeFileSync("src/lib/globe/shapes.json", JSON.stringify(shapes) + "\n");

/*
 * Makes what the globe on /sat-prep is drawn from (src/lib/globe), out of Natural Earth, which is in the public domain
 * (naturalearthdata.com). Run once; the results are kept in public/globe and src/lib/globe/shapes.json.
 *
 *   node scripts/dev/globe-bake.mjs <NE2_50M_SR_W.tif> <ne_50m_admin_0_countries.geojson> <ne_50m_admin_1_states_provinces.geojson>
 *
 * - relief.webp: the whole Earth in two grays: red is the land, green how brightly its hills and valleys are lit.
 * - lines.bin: every coast, border and U.S. state line, as runs of points: what it is, how many points, then
 *   longitude and latitude in hundredths of a degree, all 16-bit whole numbers.
 * - shapes.json: the outlines of the countries and states Karman works in, in the same hundredths.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [tif, countries, states] = process.argv.slice(2);
mkdirSync("public/globe", { recursive: true });
const features = (file) => JSON.parse(readFileSync(file, "utf8")).features;
const all = features(countries);
const usa = features(states).filter((f) => f.properties.adm0_a3 === "USA");
const polygons = ({ geometry: g }) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

const COAST = 0;
const BORDER = 1;
const STATE = 2;

const far = (p, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  return l
    ? Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / l
    : Math.hypot(p[0] - a[0], p[1] - a[1]);
};
/** Leaves out the points that no line would miss (Douglas and Peucker). */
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

/* The lines. An edge two neighbors share is a border between them; an edge only one has is the coast. */
const key = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
function edgesOf(list) {
  const edges = new Map();
  for (const f of list)
    for (const ring of polygons(f).flat())
      for (let i = 1; i < ring.length; i++) {
        const [a, b] = [key(ring[i - 1]), key(ring[i])];
        if (a === b) continue;
        const name = a < b ? `${a} ${b}` : `${b} ${a}`;
        const e = edges.get(name) ?? { a: ring[i - 1], b: ring[i], times: 0 };
        e.times++;
        edges.set(name, e);
      }
  return [...edges.values()];
}
/** Joins loose edges into runs, each ending where three meet. */
function runs(edges) {
  const at = new Map();
  for (const e of edges) for (const p of [e.a, e.b]) at.set(key(p), [...(at.get(key(p)) ?? []), e]);
  const used = new Set();
  const walk = (from, first) => {
    const run = [from];
    let [p, e] = [from, first];
    while (e && !used.has(e)) {
      used.add(e);
      p = key(e.a) === key(p) ? e.b : e.a;
      run.push(p);
      const next = at.get(key(p));
      e = next.length === 2 ? next.find((x) => !used.has(x)) : null;
    }
    return run;
  };
  const out = [];
  for (const list of at.values())
    if (list.length !== 2)
      for (const e of list)
        if (!used.has(e)) {
          const end = at.get(key(e.a)) === list ? e.a : e.b;
          out.push(walk(end, e));
        }
  for (const e of edges) if (!used.has(e)) out.push(walk(e.a, e));
  return out;
}
/** The map's own edge, at 180 degrees and at the pole, is no coast. */
const seam = ({ a, b }) =>
  (Math.abs(a[0]) > 179.9 && Math.abs(b[0]) > 179.9) || (a[1] < -89 && b[1] < -89);
const world = edgesOf(all).filter((e) => !seam(e));
const inner = edgesOf(usa).filter((e) => e.times > 1);
const out = [];
for (const [what, edges, e] of [
  [COAST, world.filter((x) => x.times === 1), 0.07],
  [BORDER, world.filter((x) => x.times > 1), 0.07],
  [STATE, inner, 0.05],
])
  for (const run of runs(edges)) {
    const half = run.length >> 1;
    /* thinned in two halves, so a closed ring keeps two far corners */
    const ps =
      run.length > 3
        ? [...thin(run.slice(0, half + 1), e).slice(0, -1), ...thin(run.slice(half), e)]
        : run;
    const wide = Math.max(...run.map((p) => far(p, run[0], run[0])));
    if (what === COAST && wide < 0.35) continue;
    out.push(
      what,
      ps.length,
      ...ps.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100)])
    );
  }
writeFileSync("public/globe/lines.bin", Buffer.from(Int16Array.from(out).buffer));

/* Ours. */
const COUNTRY = {
  india: "IND",
  pakistan: "PAK",
  bangladesh: "BGD",
  egypt: "EGY",
  morocco: "MAR",
  algeria: "DZA",
  tunisia: "TUN",
  kenya: "KEN",
};
const US_STATE = {
  georgia: "GA",
  texas: "TX",
  louisiana: "LA",
  tennessee: "TN",
  mississippi: "MS",
  florida: "FL",
  "south-carolina": "SC",
  "west-virginia": "WV",
};
const outline = (f, e) =>
  polygons(f)
    .map((p) => p[0])
    .map((ring) => {
      const half = ring.length >> 1;
      return [...thin(ring.slice(0, half + 1), e).slice(0, -1), ...thin(ring.slice(half), e)].slice(
        0,
        -1
      );
    })
    .filter((ring) => ring.length > 6)
    .map((ring) => ring.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100)]));
const shapes = {};
for (const [slug, code] of Object.entries(COUNTRY))
  shapes[slug] = outline(
    all.find((f) => f.properties.ADM0_A3 === code),
    0.05
  );
for (const [slug, code] of Object.entries(US_STATE))
  shapes[slug] = outline(
    usa.find((f) => f.properties.postal === code),
    0.03
  );
writeFileSync("src/lib/globe/shapes.json", JSON.stringify(shapes) + "\n");

/* The relief: the survey's own shading, without its colors. What is land comes from the outlines. */
const [W, H] = [2400, 1200];
const land = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="-180 -90 360 180"><path fill="#fff" d="${all
    .flatMap((f) => polygons(f).flat())
    .map((r) => `M${r.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join("L")}Z`)
    .join("")}"/></svg>`
);
const mask = await sharp(land).flatten({ background: "#000" }).extractChannel(0).raw().toBuffer();
const gray = sharp(tif).resize(W, H).grayscale();
const light = await gray.clone().extractChannel(0).raw().toBuffer();
/* against the country round it, so a bright desert and a dark forest are engraved alike */
const wide = await sharp(light, { raw: { width: W, height: H, channels: 1 } })
  .blur(26)
  .extractChannel(0)
  .raw()
  .toBuffer();
const rgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  rgb[i * 3] = mask[i];
  rgb[i * 3 + 1] = mask[i] > 8 ? Math.max(0, Math.min(255, 128 + (light[i] - wide[i]) * 3.1)) : 128;
}
await sharp(rgb, { raw: { width: W, height: H, channels: 3 } })
  .webp({ quality: 50 })
  .toFile("public/globe/relief.webp");
console.log("numbers in lines.bin", out.length);

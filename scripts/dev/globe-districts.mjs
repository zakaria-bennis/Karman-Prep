/*
 * Adds the states where Karman works with school districts (src/data/partners) to the globe's outlines
 * (src/lib/globe/shapes.json), beside the ones globe-bake.mjs makes. The outlines are the U.S. Census Bureau's, in
 * the public domain. The tools are not project dependencies: install us-atlas@3.0.1 and topojson-client@3.1.0 in a
 * scratch folder and name it. Run it again after globe-bake.mjs, or when a district in a new state joins:
 *
 *   node scripts/dev/globe-districts.mjs <scratch folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const from = createRequire(join(process.argv[2], "x.js"));
const { feature } = from("topojson-client");
const atlas = from("us-atlas/states-10m.json");
const FILE = "src/lib/globe/shapes.json";

const partners = readFileSync("src/data/partners/partner-districts.ts", "utf8");
const names = partners.slice(partners.indexOf("STATE_NAMES"), partners.indexOf("PartnerState {"));
const states = [...names.matchAll(/^ {2}[A-Z]{2}: "(.+)",$/gm)].map((m) => m[1]);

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

const all = feature(atlas, atlas.objects.states).features;
const shapes = JSON.parse(readFileSync(FILE, "utf8"));
for (const name of states) {
  const { geometry: g } = all.find((f) => f.properties.name === name);
  const polygons = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  shapes[name.toLowerCase().replace(/ /g, "-")] = polygons
    .map(([ring]) => {
      const half = ring.length >> 1;
      return [
        ...thin(ring.slice(0, half + 1), 0.04).slice(0, -1),
        ...thin(ring.slice(half), 0.04),
      ].slice(0, -1);
    })
    // a small island goes; Colorado has four corners and stays
    .filter((ring, _, rings) => ring.length > 6 || rings.length === 1)
    .map((ring) => ring.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100)]));
}
writeFileSync(FILE, JSON.stringify(shapes) + "\n");
console.log(
  states.map((n) => `${n} ${shapes[n.toLowerCase().replace(/ /g, "-")].length}`).join(", ")
);

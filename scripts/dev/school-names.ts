// Cuts the federal school lists into the small files the Schools page's call form reads as a name is typed
// (public/school-names/, src/lib/marketing/school-names.ts): every open public school with an 11th or 12th
// grade, and every private school that goes to one. Both lists are public data of the U.S. Department of
// Education (NCES), free to use. Once a year, download and unzip the newest
//   Common Core of Data, school directory:  https://nces.ed.gov/ccd/files.asp        (ccd_sch_029_….csv)
//   Private School Universe Survey, CSV:    https://nces.ed.gov/surveys/pss/pssdata.asp  (pss…_pu.csv)
// and run: npx tsx scripts/dev/school-names.ts <ccd.csv> <pss.csv>
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { filesOf, fold, type SchoolName } from "../../src/lib/marketing/school-names";

const OUT = "public/school-names";
const [ccd, pss] = process.argv.slice(2);
if (!ccd || !pss) throw new Error("usage: npx tsx scripts/dev/school-names.ts <ccd.csv> <pss.csv>");

/** The rows of a CSV file, by column name. */
function rows(file: string): Record<string, string>[] {
  const [head, ...rest] = readFileSync(file, "latin1")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) =>
      [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) =>
        (m[1]?.replaceAll('""', '"') ?? m[2] ?? "").trim()
      )
    );
  return rest.map((cells) =>
    Object.fromEntries(head.map((h, i) => [h.replace(/^\W+/, ""), cells[i] ?? ""]))
  );
}

const SMALL = new Set(["of", "the", "and", "at", "for", "in", "on", "de", "la", "del"]);
/** Initials and marks that stay in capitals. */
const CAPS =
  /^(?:[ivx]+|ps|is|jhs|ms|hs|stem|steam|kipp|idea|yes|isd|usd|ymca|bia|nyc|la|sda|[^aeiouy\d\W]{2,4})$/i;
const KNOWN = /^(?:st|mt|ft|dr|jr|sr|mr|ms|mrs|ctr|sch|schl|hts|tech|ltd|twp|cty)$/i;
/** "LINCOLN H S" is "Lincoln High School". Names already in both cases keep their own capitals. */
function tidy(raw: string): string {
  const loud = raw === raw.toUpperCase();
  const words = raw
    .replace(/\s+/g, " ")
    .replace(/^[^\p{L}\d#(]+|[\s,;:_-]+$/gu, "")
    .replace(/\bH\.? ?S\.?(?= |$)/gi, "High School")
    .replace(/\bSr\.? High School/gi, "Senior High School")
    .replace(/\bJr\.?[/ -]Sr\.? High/gi, "Junior/Senior High")
    .replace(/\bSchl?\b\.?/gi, "School")
    .replace(/\bHigh$/i, "High School")
    .replace(/\b(High School|School)(?: \1)+\b/g, "$1")
    .trim()
    .split(" ");
  if (!loud) return words.join(" ");
  return words
    .map((w, i) => {
      if (i > 0 && SMALL.has(w.toLowerCase())) return w.toLowerCase();
      if (/^(?:High|School|Senior|Junior\/Senior)$/.test(w)) return w;
      if (CAPS.test(w) && !KNOWN.test(w)) return w.toUpperCase();
      return w
        .toLowerCase()
        .replace(/(^|[-/(&.])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
        .replace(/^(Mc|O'|D')([a-z])/, (_, a: string, b: string) => a + b.toUpperCase());
    })
    .join(" ");
}

const open = new Set(["Open", "New", "Added", "Reopened", "Changed Boundary/Agency"]);
const found: SchoolName[] = [
  ...rows(ccd)
    .filter(
      (r) =>
        open.has(r.UPDATED_STATUS_TEXT) && (r.G_11_OFFERED === "Yes" || r.G_12_OFFERED === "Yes")
    )
    .map((r) => ({ name: tidy(r.SCH_NAME), place: `${tidy(r.LCITY)}, ${r.LSTATE}` })),
  // the highest grade: 16 is 11th, 17 is 12th
  ...rows(pss)
    .filter((r) => Number(r.HIGR2024) >= 16)
    .map((r) => ({ name: tidy(r.PINST), place: `${tidy(r.PCITY)}, ${r.PSTABB}` })),
];
const schools = [...new Map(found.map((s) => [fold(`${s.name}|${s.place}`), s])).values()].sort(
  (a, b) => a.name.localeCompare(b.name) || a.place.localeCompare(b.place)
);

const files = new Map<string, [string, string][]>();
for (const s of schools)
  for (const f of filesOf(s)) files.set(f, [...(files.get(f) ?? []), [s.name, s.place]]);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let bytes = 0;
let most = 0;
for (const [f, list] of files) {
  const text = JSON.stringify(list);
  bytes += text.length;
  most = Math.max(most, text.length);
  writeFileSync(`${OUT}/${f}.json`, text);
}
console.log(
  `${schools.length} schools in ${files.size} files, ${(bytes / 1e6).toFixed(1)} MB, the largest ${Math.round(most / 1024)} KB`
);

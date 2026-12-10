// Lighthouse, mobile (its default: a mid-range phone on a slow 4G connection, simulated), on every public
// page (SITE_PAGES), as a visitor from the US (no consent banner). Writes each page's report (HTML and
// JSON) and one table of the scores, the three load numbers and the audits that did not pass.
// Runs in CI (.github/workflows/public-audit.yml) against a production build.
//
//   node scripts/dev/public-lighthouse.mjs --base http://localhost:3000 --out audit/lighthouse
//     [--pages /,/faq] [--runs 3]
// Needs the `lighthouse` command (LIGHTHOUSE=path overrides) and Chrome (CHROME_PATH overrides).
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { publicPages } from "./public-pages.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3000");
const out = arg("out", "public-audit/lighthouse");
const given = arg("pages", "").split(",").filter(Boolean);
const pages = given.length ? given : publicPages();
const runs = Number(arg("runs", "1"));
const slug = (p) => (p === "/" ? "home" : p.slice(1).replaceAll("/", "-"));
mkdirSync(out, { recursive: true });

function lighthouse(path, file, retried = false) {
  const res = spawnSync(
    process.env.LIGHTHOUSE ?? "lighthouse",
    [
      base + path,
      "--only-categories=performance,accessibility,best-practices,seo",
      "--output=json",
      "--output=html",
      `--output-path=${file}`,
      "--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage",
      '--extra-headers={"cf-ipcountry":"US"}',
      "--max-wait-for-load=60000",
      "--quiet",
    ],
    { stdio: "inherit" }
  );
  if (res.status !== 0) {
    // a trace can fail to record once (NO_NAVSTART); one more try
    if (!retried) return lighthouse(path, file, true);
    throw new Error(`lighthouse exited ${res.status} on ${path}`);
  }
  return JSON.parse(readFileSync(`${file}.report.json`, "utf8"));
}

/** The first element a report's details name (an LCP insight nests it a level or two down). */
function firstNode(d, depth = 0) {
  if (!d || typeof d !== "object" || depth > 5) return null;
  if (d.type === "node" && (d.snippet || d.selector)) return d;
  for (const v of Object.values(d)) {
    const n = firstNode(v, depth + 1);
    if (n) return n;
  }
  return null;
}

const rows = [];
for (const path of pages) {
  try {
    // with several runs, keep the one with the middle performance score
    const tries = [];
    for (let i = 0; i < runs; i++) {
      const file = `${out}/${slug(path)}${runs > 1 ? `-run${i + 1}` : ""}`;
      tries.push({ file, lhr: lighthouse(path, file) });
    }
    tries.sort((a, b) => a.lhr.categories.performance.score - b.lhr.categories.performance.score);
    const { file, lhr } = tries[Math.floor(tries.length / 2)];
    if (runs > 1)
      for (const ext of ["json", "html"])
        renameSync(`${file}.report.${ext}`, `${out}/${slug(path)}.report.${ext}`);
    const score = (c) => Math.round((lhr.categories[c]?.score ?? 0) * 100);
    const num = (a) => lhr.audits[a]?.numericValue ?? NaN;
    const misses = ["accessibility", "best-practices", "seo"].flatMap((c) =>
      lhr.categories[c].auditRefs
        .filter((r) => r.weight > 0 && lhr.audits[r.id].score !== null)
        .filter((r) => lhr.audits[r.id].score < 1)
        .map((r) => r.id)
    );
    const lcpEl = Object.entries(lhr.audits)
      .filter(([id]) => /largest-contentful-paint-element|lcp/.test(id))
      .map(([, a]) => firstNode(a.details))
      .find(Boolean);
    // what each audit that did not pass points at: elements, or the console's messages
    const why = Object.fromEntries(
      misses.map((id) => [
        id,
        (lhr.audits[id].details?.items ?? [])
          .slice(0, 4)
          .map((it) =>
            String(
              it.node?.selector ??
                it.node?.snippet ??
                it.description ??
                it.source?.url ??
                it.url ??
                ""
            ).slice(0, 140)
          ),
      ])
    );
    rows.push({
      page: path,
      landed: new URL(lhr.finalDisplayedUrl).pathname,
      performance: score("performance"),
      accessibility: score("accessibility"),
      bestPractices: score("best-practices"),
      seo: score("seo"),
      fcp: num("first-contentful-paint"),
      lcp: num("largest-contentful-paint"),
      cls: num("cumulative-layout-shift"),
      tbt: num("total-blocking-time"),
      si: num("speed-index"),
      misses,
      lcpEl: lcpEl ? `${lcpEl.selector ?? ""} ${lcpEl.snippet ?? ""}`.slice(0, 160) : null,
      why,
      warning: lhr.runtimeError?.message ?? null,
      runs: tries.map((t) => Math.round(t.lhr.categories.performance.score * 100)),
    });
    console.log(JSON.stringify(rows.at(-1)));
  } catch (e) {
    rows.push({ page: path, error: String(e).slice(0, 300) });
    console.log(`ERR ${path}: ${e}`);
  }
}

const s = (ms) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(1)} s` : "-");
const md = [
  `### Lighthouse ${process.env.LIGHTHOUSE_VERSION ?? ""}, mobile${runs > 1 ? `, middle of ${runs} runs` : ""}`,
  "",
  "| Page | Perf | A11y | Best pr. | SEO | FCP | LCP | CLS | TBT | Not passed (a11y, best practices, SEO) |",
  "|---|---|---|---|---|---|---|---|---|---|",
  ...rows.map((r) =>
    r.error
      ? `| ${r.page} | error: ${r.error} |||||||||`
      : `| ${r.page}${r.landed !== r.page ? ` (lands on ${r.landed})` : ""} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${r.seo} | ${s(r.fcp)} | ${s(r.lcp)} | ${r.cls.toFixed(3)} | ${Math.round(r.tbt)} ms | ${r.misses.join(", ") || "none"} |`
  ),
  "",
  ...rows.filter((r) => r.lcpEl).map((r) => `- ${r.page} LCP element: \`${r.lcpEl}\``),
  "",
  "#### What the audits that did not pass point at",
  "",
  ...[
    ...new Set(
      rows.flatMap((r) =>
        Object.entries(r.why ?? {}).map(
          ([id, items]) => `${id}: ${items.join(" ; ") || "(no items)"}`
        )
      )
    ),
  ].map(
    (line) =>
      `- ${line.replaceAll("|", "/")} (${rows
        .filter((r) =>
          Object.entries(r.why ?? {}).some(
            ([id, items]) => `${id}: ${items.join(" ; ") || "(no items)"}` === line
          )
        )
        .map((r) => r.page)
        .join(", ")})`
  ),
  "",
];
writeFileSync(`${out}/lighthouse.json`, JSON.stringify(rows, null, 2));
writeFileSync(`${out}/lighthouse.md`, md.join("\n") + "\n");
console.log(`\n${md.join("\n")}\n`);

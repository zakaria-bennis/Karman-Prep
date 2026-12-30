// The day each public page last changed, for sitemap.xml: search engines use it to choose what to read
// again. It comes from git, so nobody keeps it by hand: the newest commit to the files that only that page
// uses, or to its own sections of site-copy.ts. What pages share (the header, the prices) counts for none.
//
// next.config.mjs runs this once per build and hands the answer to src/app/sitemap.ts. Where the whole
// history is not there (a shallow checkout, no git), there are no dates, and the sitemap leaves them out: a
// missing date is allowed, a wrong one teaches a search engine to ignore them all.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const COPY = "src/lib/marketing/site-copy.ts";
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const git = (...args) =>
  execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 64e6,
    stdio: ["ignore", "pipe", "ignore"],
  });

/** The marketing pages' addresses, from routes.ts. */
export function sitePages(source = read("src/components/site/routes.ts")) {
  const address = new Map([...source.matchAll(/^ {2}(\w+): "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
  const list = source.slice(source.indexOf("SITE_PAGES = ["));
  return [...list.matchAll(/ROUTES\.(\w+)/g)].map((m) => address.get(m[1]));
}

/** The file of ours an import means, or null for a package. */
function resolve(from, spec) {
  if (!/^(@\/|\.)/.test(spec)) return null;
  const base = spec.startsWith("@/")
    ? `src/${spec.slice(2)}`
    : path.posix.join(path.posix.dirname(from), spec);
  return (
    ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
      .map((end) => base + end)
      .find((f) => fs.statSync(path.join(ROOT, f), { throwIfNoEntry: false })?.isFile()) ?? null
  );
}

/** Every file of ours a page is built from. */
function filesOf(page) {
  const seen = new Set([`src/app/(site)${page === "/" ? "" : page}/page.tsx`]);
  for (const file of seen) {
    if (!/\.tsx?$/.test(file)) continue;
    for (const [, spec] of read(file).matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) {
      const found = resolve(file, spec);
      if (found) seen.add(found);
    }
  }
  return seen;
}

/** The website's own code. A page that shows a piece of the portal is not a new page when the portal changes. */
const SITE = /^src\/(app\/\(site\)|components\/site|lib\/marketing)\/|\/terms-section\.ts$/;

/** Each page's own files: the website's files that no other marketing page is built from. */
export function ownFiles(pages = sitePages()) {
  const all = new Map(pages.map((page) => [page, filesOf(page)]));
  const uses = new Map();
  for (const files of all.values()) for (const f of files) uses.set(f, (uses.get(f) ?? 0) + 1);
  return new Map([...all].map(([page, files]) => [page, [...files].filter((f) => uses.get(f) === 1 && SITE.test(f))]));
}

/** The day each section of site-copy.ts last changed, by its number. */
function copyDays() {
  const days = new Map();
  let section = null;
  let day = "";
  for (const line of git("blame", "--line-porcelain", "--", COPY).split("\n")) {
    if (line.startsWith("committer-time "))
      day = new Date(Number(line.slice(15)) * 1000).toISOString().slice(0, 10);
    if (!line.startsWith("\t")) continue;
    section = line.match(/^\t## (\d+) /)?.[1] ?? section;
    if (section && day > (days.get(section) ?? "")) days.set(section, day);
  }
  return days;
}

/** { "/program": "2026-12-30", ... }, or {} where git cannot say. */
export function pageDates() {
  try {
    if (git("rev-parse", "--is-shallow-repository").trim() !== "false") return {};
    const copy = copyDays();
    return Object.fromEntries(
      [...ownFiles()].map(([page, files]) => {
        const time = Number(git("log", "-1", "--format=%ct", "--", ...files));
        const words = files
          .filter((f) => /\.tsx?$/.test(f))
          .flatMap((f) => [...read(f).matchAll(/\bsection\((\d+)\)/g)].map((m) => copy.get(m[1]) ?? ""));
        return [page, [new Date(time * 1000).toISOString().slice(0, 10), ...words].sort().at(-1)];
      })
    );
  } catch {
    return {};
  }
}

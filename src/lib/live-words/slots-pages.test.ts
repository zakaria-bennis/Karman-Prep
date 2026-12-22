// The live sections are only safe while every place that draws them waits for the live words, on a
// page drawn per visit, in server code. Read from the source, so a new use of a live section (a page
// built once, a client component, the chat assistant) fails here before it can show old words.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ALSO_DRAWS_LIVE, LIVE_PAGES } from "./slots";

const SRC = join(__dirname, "..", "..");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
  });
const ALL = files(SRC).map((p) => ({ path: relative(SRC, p), src: readFileSync(p, "utf8") }));

const LIVE = [...new Set(Object.values(LIVE_PAGES).flatMap((p) => p.live))].sort((a, b) => a - b);

/** Every file that reads a live section, and the pages (by address) that draw it. */
const READERS: Record<string, string[]> = {
  "app/(site)/page.tsx": ["/"],
  "app/(site)/billing/page.tsx": ["/billing"],
  "app/(site)/preview/home/page.tsx": ["/preview/home"],
  "app/(site)/preview/opening/page.tsx": ["/preview/opening"],
  "app/(site)/program/page.tsx": ["/program"],
  "components/site/program/ProgramSections.tsx": ["/program"],
  "components/site/private/PrivateSections.tsx": ["/private-tutoring"],
  "components/site/deal/pricing-data.ts": ["/pricing", "/billing"],
  "components/site/company/FaqSections.tsx": ["/faq"],
};

const pageFile = (path: string) => `app/(site)${path === "/" ? "" : path}/page.tsx`;

describe("live sections", () => {
  it("are read only by the files listed here", () => {
    const readers = ALL.filter((f) =>
      LIVE.some((n) => new RegExp(`\\bsection\\(${n}\\)`).test(f.src))
    ).map((f) => f.path);
    expect(readers.sort()).toEqual(Object.keys(READERS).sort());
  });

  it("are never read by a client component or by a section(n) with a variable", () => {
    for (const f of ALL.filter((x) => Object.keys(READERS).includes(x.path)))
      expect(f.src.slice(0, 40), f.path).not.toContain("use client");
    // Feature.tsx reads section(n): it must never be given a live section (no page uses it today)
    const dynamicReaders = ALL.filter((f) => /\bsection\([a-z_]\w*\)/i.test(f.src)).map(
      (f) => f.path
    );
    expect(dynamicReaders).toEqual(["components/site/Feature.tsx"]);
    const featureUsers = ALL.filter((f) => /from "@\/components\/site\/Feature"/.test(f.src));
    expect(featureUsers.map((f) => f.path)).toEqual([]);
  });

  it("each sit on pages drawn per visit that wait for the live words before drawing", () => {
    const pages = [
      ...new Set([
        ...Object.keys(LIVE_PAGES),
        ...Object.keys(ALSO_DRAWS_LIVE),
        ...Object.values(READERS).flat(),
      ]),
    ];
    for (const path of pages) {
      const file = pageFile(path);
      const src = ALL.find((f) => f.path === file)?.src;
      expect(src, file).toBeDefined();
      expect(src, file).toContain('export const dynamic = "force-dynamic"');
      const body = src!.slice(src!.indexOf("export default async function"));
      expect(body.length, `${file} has an async default export`).toBeLessThan(src!.length);
      const wait = body.indexOf("await liveWords()");
      expect(wait, `${file} awaits liveWords()`).toBeGreaterThan(0);
      // nothing drawn or read before the wait
      const first = body.search(/\bsection\(|pricingData\(|<SitePage/);
      expect(first === -1 || first > wait, file).toBe(true);
    }
  });

  it("are not read at the top of a module, where a visit's words could never reach", () => {
    for (const f of ALL.filter((x) => Object.keys(READERS).includes(x.path))) {
      const top = f.src
        .split("\n")
        .filter((l) => /^(const|let|var|export const) /.test(l) && /\bsection\(\d+\)/.test(l));
      expect(top, f.path).toEqual([]);
    }
  });
});

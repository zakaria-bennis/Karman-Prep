// No title on the website ends with a full stop (founder, 2026-12-27). A question keeps its question mark. This reads
// every title there is: the site's written words, the pages made to be found in a search, and titles written straight
// into a page.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FREE_TEST } from "./free-test-copy";
import * as college from "./search/college-scores";
import { COUNTRIES } from "./search/countries";
import * as words from "./search/countries/words";
import * as guides from "./search/guides";
import { BUILT_STATES } from "./search/states";
import { WRITTEN_COPY } from "./site-copy";

const TITLE = /(^|\s)(title|headline|heading|h1|h2|h3)$/i;
const STOP = /[^.]\.["”]?\s*$/;

/** Every title inside some words, with the way to it. */
function titles(o: unknown, at: string, seen = new Set<unknown>()): [string, string][] {
  if (!o || typeof o !== "object" || seen.has(o)) return [];
  seen.add(o);
  return Object.entries(o).flatMap(([k, v]): [string, string][] =>
    typeof v === "string"
      ? TITLE.test(k)
        ? [[`${at}.${k}`, v]]
        : []
      : titles(v, `${at}.${k}`, seen)
  );
}
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx$/.test(f) && !/\.test\.tsx$/.test(f) ? [path] : [];
  });

describe("titles end without a full stop", () => {
  it("in the site's words and the search pages", () => {
    const all = [
      ...titles(WRITTEN_COPY, "site-copy"),
      ...titles({ college, words, COUNTRIES, guides, BUILT_STATES, FREE_TEST }, "search"),
    ];
    expect(all.length).toBeGreaterThan(80);
    expect(all.filter(([, t]) => STOP.test(t))).toEqual([]);
  });

  it("in the pages themselves", () => {
    const found = [...files("src/app/(site)"), ...files("src/components/site")].flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/<h[1-3]\b[^>]*>([^<]*?)\s*<\/h[1-3]>/g)]
        .filter((m) => STOP.test(m[1].trim()))
        .map((m) => `${f}: ${m[1].trim()}`)
    );
    expect(found).toEqual([]);
  });
});

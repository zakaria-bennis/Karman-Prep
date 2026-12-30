// @vitest-environment node
// What robots.txt keeps out, and the script that tells Bing about new pages.
import { describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  changedPages,
  indexNowKey,
  sitemapPages,
} from "../../../scripts/site/tell-search-engines.mjs";
import { ownFiles, pageDates } from "../../../scripts/build/page-dates.mjs";
import { PUBLIC_SITEMAP_PATHS } from "./public-pages";

const rules = [robots().rules].flat();
/** robots.txt matching: a rule is the start of an address, and $ marks its end. */
const blocked = (path: string) =>
  rules
    .flatMap((r) => r.disallow ?? [])
    .some((d) => (d.endsWith("$") ? path === d.slice(0, -1) : path.startsWith(d)));

describe("search engines", () => {
  it("may read every page in the sitemap, and no portal", () => {
    PUBLIC_SITEMAP_PATHS.forEach((p) => expect(blocked(p), p).toBe(false));
    [
      "/tutor",
      "/tutor/students",
      "/school",
      "/school/x",
      "/admin/people",
      "/dashboard/student",
    ].forEach((p) => expect(blocked(p), p).toBe(true));
    // a public page whose name starts like a portal's
    ["/tutoring", "/tutors", "/schools"].forEach((p) => expect(blocked(p), p).toBe(false));
  });

  it("are told with one key, and only about our own addresses", () => {
    expect(indexNowKey()).toMatch(/^[0-9a-f]{32}$/);
    const pages = sitemapPages(
      "<urlset><url><loc>https://karmanprep.com/faq</loc><lastmod>2026-12-30</lastmod></url><url><loc>https://karmanprep.com/about</loc></url><url><loc>https://example.com/x</loc></url></urlset>"
    );
    expect([...pages]).toEqual([
      ["https://karmanprep.com/faq", "2026-12-30"],
      ["https://karmanprep.com/about", ""],
    ]);
    // after a publish: only what has a new date, or none
    const all = [...pages.keys()];
    expect(changedPages(pages, {})).toEqual(all);
    expect(changedPages(pages, { [all[0]]: "2026-12-29" })).toEqual(all);
    expect(changedPages(pages, { [all[0]]: "2026-12-30" })).toEqual([all[1]]);
  });

  it("get a date for each page from the files only that page is built from", () => {
    const own = ownFiles();
    for (const path of PUBLIC_SITEMAP_PATHS)
      expect(own.get(path), path).toContain(`src/app/(site)${path === "/" ? "" : path}/page.tsx`);
    expect(own.get("/program")).toContain("src/components/site/program/ProgramSections.tsx");
    expect([...own.values()].flat()).not.toContain("src/components/site/SitePage.tsx");
    // a shallow checkout has no dates at all, never wrong ones
    const dates = Object.entries(pageDates());
    if (dates.length) expect(dates.map(([path]) => path)).toEqual([...own.keys()]);
    for (const [path, date] of dates) expect(date, path).toMatch(/^20\d\d-\d\d-\d\d$/);
  });

  it("read the dates in the sitemap, and none where the build had none", () => {
    vi.stubEnv("KP_PAGE_DATES", '{"/faq":"2026-12-29"}');
    const dated = sitemap().filter((p) => p.lastModified);
    expect(dated.map((p) => [new URL(p.url).pathname, p.lastModified])).toEqual([
      ["/faq", "2026-12-29"],
    ]);
    vi.unstubAllEnvs();
  });
});

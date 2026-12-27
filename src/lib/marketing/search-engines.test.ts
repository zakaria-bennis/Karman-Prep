// @vitest-environment node
// What robots.txt keeps out, and the script that tells Bing about new pages.
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { indexNowKey, sitemapUrls } from "../../../scripts/site/tell-search-engines.mjs";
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
    expect(
      sitemapUrls(
        "<urlset><url><loc>https://karmanprep.com/faq</loc></url><url><loc>https://example.com/x</loc></url></urlset>"
      )
    ).toEqual(["https://karmanprep.com/faq"]);
  });
});

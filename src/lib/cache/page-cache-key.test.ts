import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pageCacheKey } from "./page-cache-key";

const hash = "5c60542ad6b3df0469d9e9739e00e2d8a32ba3e3c3a6956cfa8ed42360ceff21";

describe("pageCacheKey", () => {
  it("turns a Next.js 16.3 route key into the plain path OpenNext filed the page under", () => {
    expect(pageCacheKey(`/route-cache/APP_PAGE/${hash}/$/about`)).toBe("/about");
    expect(pageCacheKey(`route-cache/APP_ROUTE/${hash}/$/robots.txt`)).toBe("/robots.txt");
    expect(pageCacheKey(`/route-cache/APP_PAGE/${hash}/$/index`)).toBe("/index");
  });

  it("leaves any other key alone", () => {
    expect(pageCacheKey("/about")).toBe("/about");
    expect(pageCacheKey("f00d")).toBe("f00d");
    expect(pageCacheKey(`/route-cache/APP_PAGE/short/$/about`)).toBe(
      `/route-cache/APP_PAGE/short/$/about`
    );
  });

  it("is still needed: Next.js names entries by route and OpenNext 1.19 does not read those names", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    // When OpenNext for Cloudflare is upgraded past 1.19, it reads route keys itself: remove
    // page-cache-key.ts and the wrapper in open-next.config.ts in the same change.
    expect(all["@opennextjs/cloudflare"]).toMatch(/1\.19\./);
  });
});

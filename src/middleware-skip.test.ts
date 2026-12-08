// The launched site skips Clerk's middleware for the marketing pages (middleware.ts, CLERK_SKIP_PATHS).
// A page in that list that reads the signed-in account breaks: Clerk's auth() throws there for every
// visitor (Reserve a seat showed the error screen this way, found 2026-12-07). This reads each skipped
// page's file and fails if it reads the account; such a page belongs in PAGES_WITH_ACCOUNT instead.
import fs from "node:fs";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", async (original) => {
  const actual = await original<typeof import("@clerk/nextjs/server")>();
  return { ...actual, clerkMiddleware: () => () => new Response(null) };
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const APP = path.join(process.cwd(), "src/app");
const READS_ACCOUNT =
  /\b(safeAuth|reserveProfile|reserveBuyer|currentUser)\b|\bauth\(\)|from "@clerk\/nextjs\/server"/;

/** The file that draws a path: a page under (site) or at the top of src/app, or a route file. */
function pageFile(route: string): string | null {
  const parts = route === "/" ? [] : route.slice(1).split("/");
  const names = ["page.tsx", "page.ts", "route.ts"];
  for (const root of [path.join(APP, "(site)"), APP])
    for (const name of names) {
      const file = path.join(root, ...parts, name);
      if (fs.existsSync(file)) return file;
    }
  // robots.txt and sitemap.xml are drawn by robots.ts and sitemap.ts
  const meta = path.join(APP, route.replace(/\.(txt|xml)$/, ".ts"));
  return fs.existsSync(meta) ? meta : null;
}

it("no page that skips Clerk's middleware reads the signed-in account", async () => {
  vi.stubEnv("NEXT_PUBLIC_KARMAN_LAUNCHED", "true");
  const { CLERK_SKIP_PATHS } = await import("./middleware");
  const checked: string[] = [];
  for (const route of CLERK_SKIP_PATHS) {
    const file = pageFile(route);
    expect(file, `no page file found for ${route}`).not.toBeNull();
    const source = fs.readFileSync(file!, "utf8");
    expect(READS_ACCOUNT.test(source), `${route} reads the account but skips Clerk`).toBe(false);
    checked.push(route);
  }
  expect(checked).toContain("/pricing");
  expect(checked).not.toContain("/reserve");
  expect(checked).not.toContain("/call");
  expect(checked).not.toContain("/reserve/welcome");
});

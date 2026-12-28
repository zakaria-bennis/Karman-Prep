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
  // the country pages are drawn from the address, by one file for English and one for every other language; a
  // country's name may have a hyphen in it (united-kingdom, south-korea)
  const country = route.match(/^\/sat-prep\/[a-z-]+(\/[a-z]{2})?(\/us-universities)?$/);
  if (country) {
    const [, lang, guide = ""] = country;
    const under = `${lang ? "/[lang]" : ""}${guide}`;
    return path.join(APP, "(site)/sat-prep/[country]", under, "page.tsx");
  }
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
  // what the country pages and the guides are drawn with
  for (const route of ["country-route", "guide-route"]) {
    const drawn = fs.readFileSync(`src/components/site/search/${route}.tsx`, "utf8");
    expect(READS_ACCOUNT.test(drawn)).toBe(false);
  }
  expect(checked).toContain("/sat-prep/morocco/fr");
  expect(checked).toContain("/pricing");
  expect(checked).not.toContain("/reserve");
  expect(checked).not.toContain("/call");
  expect(checked).not.toContain("/reserve/welcome");
});

// An address the app does not have also skips Clerk's middleware after launch (src/lib/routes/known.ts):
// Next.js draws it with the marketing catch-all, which calls notFound(), so the (site) not-found page,
// inside the root and (site) layouts. None of them may read the account, nor anything they import from
// the app. The root layout is the one exception, read on its own below.
const NOT_FOUND_CHAIN = [
  "(site)/[...missing]/page.tsx",
  "(site)/not-found.tsx",
  "(site)/layout.tsx",
  "not-found.tsx",
];

/** A file's own imports from the app ("@/..." and "./..."), resolved to files on disk. */
function importsOf(file: string): string[] {
  const source = fs.readFileSync(file, "utf8");
  const specs = [...source.matchAll(/^import[^"']*["']([^"']+)["']/gm)].map((m) => m[1]);
  const out: string[] = [];
  for (const spec of specs) {
    const base = spec.startsWith("@/")
      ? path.join(process.cwd(), "src", spec.slice(2))
      : spec.startsWith(".")
        ? path.resolve(path.dirname(file), spec)
        : null;
    if (!base) continue;
    const hit = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
      .map((ext) => base + ext)
      .find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (hit && /\.(tsx?)$/.test(hit)) out.push(hit);
  }
  return out;
}

it("draws an unknown address without reading the account, layouts and their imports included", () => {
  for (const rel of NOT_FOUND_CHAIN) {
    const file = path.join(APP, rel);
    for (const f of [file, ...importsOf(file)]) {
      const source = fs.readFileSync(f, "utf8");
      expect(
        READS_ACCOUNT.test(source),
        `${path.relative(process.cwd(), f)} reads the account`
      ).toBe(false);
    }
  }
  // the catch-all does nothing but call notFound()
  const missing = fs.readFileSync(path.join(APP, "(site)/[...missing]/page.tsx"), "utf8");
  expect(missing).toMatch(/notFound\(\)/);
});

it("lets the root layout ask about the account only for an admin's view-as cookies, and safely", () => {
  const layout = fs.readFileSync(path.join(APP, "layout.tsx"), "utf8");
  // its one way to the account: viewAsFor, which asks only when a view-as cookie is set
  expect(layout.replace(/\bviewAsFor\b/g, "")).not.toMatch(READS_ACCOUNT);
  const admin = fs.readFileSync(path.join(process.cwd(), "src/lib/auth/real-admin.ts"), "utf8");
  expect(admin).toMatch(
    /if \(!cookies\.role && !cookies\.userId\) return \{ role: null, userId: null \}/
  );
  // without Clerk's middleware safeAuth throws; isRealAdmin catches it and answers false
  expect(admin).toMatch(
    /try \{\s*const \{ userId \} = await safeAuth\(\);[\s\S]*?\} catch \{\s*return false;/
  );
});

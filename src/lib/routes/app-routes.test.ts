// @vitest-environment node
// The address list (app-routes.ts) and the matcher that reads it (known.ts). The list must be a fresh
// generation of src/app; the matcher must know every shape the app uses and fail closed on doubt.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { APP_ROUTES } from "./app-routes";
import { TOP_SEGMENTS, backstopFrom, isUnknownAddress } from "./known";
import { SITE_PAGES } from "@/components/site/routes";
import { OUT, appRoutes, render } from "../../../scripts/routes/app-routes.mjs";

/** Known to the list alone, with no backstop, so each shape is tested on the matcher itself. */
const known = (p: string) => !isUnknownAddress(p, []);

describe("the generated list", () => {
  it("is what `npm run routes:gen` writes from src/app today", () => {
    expect(fs.readFileSync(OUT, "utf8")).toBe(render(appRoutes()));
  });

  it("agrees with a plain walk of src/app that does not use the generator", () => {
    // every page and route file, found without the generator's rules, must be one address it lists
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/^(page|route)\.[a-z]+$/.test(e.name)) files.push(full);
      }
    };
    const app = path.join(process.cwd(), "src/app");
    walk(app);
    const addresses = files.map((f) => {
      const dirs = path.relative(app, path.dirname(f)).split(path.sep).filter(Boolean);
      return "/" + dirs.filter((d) => !/^\(.+\)$/.test(d) && !d.startsWith("@")).join("/");
    });
    const metadata = [
      "/sitemap.xml",
      "/robots.txt",
      "/favicon.ico",
      "/apple-icon.png",
      "/manifest.webmanifest",
    ];
    // the catch-all is the one page file the list leaves out
    expect(addresses).toContain("/[...missing]");
    expect(files.length - 1 + metadata.length).toBe(APP_ROUTES.length);
    for (const a of addresses.filter((x) => x !== "/[...missing]")) {
      expect(APP_ROUTES, a).toContain(a);
      // a dynamic segment written as a sample value, so the matcher is tried on a real-looking address
      const sample = a.replace(/\[\[?\.\.\.[^\]]+\]\]?/g, "x/y").replace(/\[[^\]]+\]/g, "x");
      expect(known(sample), sample).toBe(true);
    }
  });

  it("leaves out the marketing catch-all, which would match every address", () => {
    expect(APP_ROUTES).not.toContain("/[...missing]");
    expect(APP_ROUTES).toContain("/");
  });

  it("is not undone by a rewrite in next.config.mjs (a rewritten address would look unknown)", () => {
    const config = fs.readFileSync(path.join(process.cwd(), "next.config.mjs"), "utf8");
    expect(config).not.toMatch(/\brewrites\s*\(/);
  });

  describe("on shapes the app does not use yet", () => {
    let dir = "";
    const make = (...files: string[]) => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), "app-routes-"));
      for (const f of files) {
        fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        fs.writeFileSync(path.join(dir, f), "");
      }
      return dir;
    };
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    it("drops groups, @slots and _private folders from the path", () => {
      const routes = appRoutes(
        make(
          "(g)/a/page.tsx",
          "b/@side/c/page.tsx",
          "_private/x/page.tsx",
          "d/_parts/page.tsx",
          "e/route.ts",
          "e/page.test.tsx",
          "sitemap.ts",
          "manifest.ts"
        )
      );
      expect(routes).toEqual(["/a", "/b/c", "/e", "/manifest.webmanifest", "/sitemap.xml"]);
    });

    it("stops on an intercepting route or a social image, rather than leave an address off", () => {
      expect(() => appRoutes(make("feed/(..)photo/page.tsx"))).toThrow(/intercepting/);
      expect(() => appRoutes(make("blog/opengraph-image.tsx"))).toThrow(/metadata/);
      expect(() => appRoutes(make("icon.png"))).toThrow(/metadata/);
    });

    it("stops on a page or route file, a folder name or a link it does not understand", () => {
      expect(() => appRoutes(make("a/route.tsx"))).toThrow(/page or route file/);
      expect(() => appRoutes(make("a/page.md"))).toThrow(/page or route file/);
      expect(() => appRoutes(make("%5Fhidden/page.tsx"))).toThrow(/folder name/);
      expect(() => appRoutes(make("a/[id/page.tsx"))).toThrow(/folder name/);
      expect(() => appRoutes(make("a/[a.b]/page.tsx"))).toThrow(/folder name/);
      const root = make("real/page.tsx");
      fs.symlinkSync(path.join(root, "real"), path.join(root, "linked"));
      expect(() => appRoutes(root)).toThrow(/symbolic link/);
    });
  });
});

describe("the matcher", () => {
  it("knows each shape, from a real address in the app", () => {
    // plain pages, in a route group ((site), school's (portal)) or not
    for (const p of [
      "/pricing",
      "/private-tutoring/start",
      "/admin",
      "/tutor",
      "/school/classes/c1",
    ])
      expect(known(p), p).toBe(true);
    // one dynamic segment, and two
    expect(known("/admin/bank/q_123")).toBe(true);
    expect(known("/join/TUTR-8KQ2")).toBe(true);
    expect(known("/admin/messages/parent-1/student-2")).toBe(true);
    expect(known("/join/student/tok/start")).toBe(true);
    // a catch-all: one segment or more
    expect(known("/tutor/sessions/42/note")).toBe(true);
    // an optional catch-all: none or more
    expect(known("/auth/sign-in")).toBe(true);
    expect(known("/auth/sign-in/factor-one")).toBe(true);
    // route handlers
    expect(known("/api/stripe/webhook")).toBe(true);
    expect(known("/api/calendar/feed/secret-token")).toBe(true);
    // metadata files
    for (const p of ["/sitemap.xml", "/robots.txt", "/favicon.ico"]) expect(known(p), p).toBe(true);
  });

  it("does not know an address the app lacks", () => {
    for (const p of [
      "/pricng",
      "/pricing/x",
      "/dashboard/nope",
      "/api/nope",
      "/join/student/tok/other",
      "/admin/bank/q_123/extra",
    ])
      expect(known(p), p).toBe(false);
  });

  it("knows every marketing page and every public page that reads the account", async () => {
    const { CLERK_SKIP_PATHS, PAGES_WITH_ACCOUNT } = await import("@/middleware");
    for (const p of [...SITE_PAGES, ...PAGES_WITH_ACCOUNT, ...CLERK_SKIP_PATHS])
      expect(known(p), p).toBe(true);
  });

  it("fails closed: an odd address counts as known and goes through Clerk", () => {
    for (const p of [
      "/%64ashboard",
      "/dashboard%2Fnope",
      "//pricing",
      "/pricing/../admin",
      "/pricing/./x",
      "/pricng/",
      "/pricng//x",
      // a suffix Next.js may strip to draw the page underneath (access review, 2026-12-07)
      "/admin.rsc",
      "/billing.rsc",
      "/tutor.rsc",
      "/school.rsc",
      "/onboarding.rsc",
      "/portal.rsc",
      "/reserve.rsc",
      "/call.rsc",
      "/dashboard/student.rsc",
      "/admin.segments/x.segment.rsc",
      "/pricng.rsc",
      "/calculator-notices.txt",
      "/pri cng",
      "/prïcng",
      "",
      "pricng",
      "/",
    ])
      expect(known(p), JSON.stringify(p)).toBe(true);
    expect(known(null as unknown as string)).toBe(true);
  });

  it("compares without regard to case, so /DASHBOARD is not let through", () => {
    expect(known("/DASHBOARD/parent/s1")).toBe(true);
    expect(isUnknownAddress("/Dashboard/nope", backstopFrom([]))).toBe(false);
  });

  it("puts every folder of pages under the backstop unless all its pages are marketing ones", () => {
    expect(backstopFrom([])).toEqual(TOP_SEGMENTS);
    expect(backstopFrom(["/pricing"])).not.toContain("pricing");
    expect(backstopFrom(["/private-tutoring"])).toContain("private-tutoring");
  });
});

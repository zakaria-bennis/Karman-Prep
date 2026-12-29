// The website and the portals share no small style sheet. The build puts style sheets together into bigger files, one
// after the other along every page that has the last one in, and never asks what that costs the other pages: one font
// or one button both sides had was enough to pack the quiz's 120 kB into the file every public page waits for (2026-12-28).
// So each side registers its own fonts, the light and dark button's styles load with every page (app/layout.tsx), and the
// valley's rules are plain ones (site-valley.css): the build may not pack a plain sheet into a page that never asked for
// it, so the file that holds it takes in nothing of the portals'. Seen in production builds; without it, no gain at all.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const SRC = join(process.cwd(), "src");
const code = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f)
);
const importers = (from: RegExp) =>
  code.filter((f) => from.test(readFileSync(join(SRC, f), "utf8")));
/** The website, and the pages drawn in its frame: signing in and signing up. */
const PUBLIC = /^(app\/\(site\)|app\/auth|app\/onboarding|app\/dev|components\/(site|auth))\//;

it("no portal borrows the website's fonts", () => {
  const site = importers(/from "@\/components\/site\/(hanken-font|display-font|home\/fonts)"/);
  expect(site.length).toBeGreaterThan(20);
  expect(site.filter((f) => !PUBLIC.test(f))).toEqual([]);
});

it("no public page borrows the portal's", () => {
  const portal = importers(/from "(@\/components\/portal|\.)\/(fonts|plan-font)"/);
  expect(portal.length).toBeGreaterThan(10);
  expect(portal.filter((f) => PUBLIC.test(f) && !f.startsWith("app/dev/"))).toEqual([]);
});

it("the light and dark button brings no sheet of its own", () => {
  expect(readFileSync(join(SRC, "components/shared/SunMoonSwitch.tsx"), "utf8")).not.toMatch(
    /import[^;]*\.css"/
  );
  expect(readFileSync(join(SRC, "app/layout.tsx"), "utf8")).toContain(
    'import "./sun-moon-switch.css";'
  );
});

it("the valley's rules stay plain, loaded by the website's frame", () => {
  const frame = importers(/import "\.\/site-valley\.css"/);
  expect(frame).toEqual(["components/site/SitePage.tsx"]);
  expect(importers(/SiteValley\.module/)).toEqual([]);
});

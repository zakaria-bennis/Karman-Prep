// Every page a student opens under /learn names itself in the browser's tab: without its own title a page
// carries the marketing site's. A page that only sends the student on needs none.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pages = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pages(join(dir, e.name)) : e.name === "page.tsx" ? [join(dir, e.name)] : []
  );

const draws = pages(__dirname)
  .map((path) => ({ path: path.slice(__dirname.length), code: readFileSync(path, "utf8") }))
  .filter(({ code }) => /return\s*\(?\s*</.test(code));

describe("the browser's tab under /learn", () => {
  it.each(draws)("$path names its page", ({ code }) => {
    expect(code).toMatch(/export (const metadata|async function generateMetadata)/);
    // the site's name is added to every title once, by the layout
    expect(code).not.toMatch(/title:.*\| Karman/);
  });
});

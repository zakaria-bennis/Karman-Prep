// Next.js loads the root not-found.tsx, and every stylesheet it reaches, on every route of the app. When it
// imported the marketing site's styles, each student page carried them too. This keeps it self-contained.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(process.cwd(), "src/app", file), "utf8");
const imports = (source: string) =>
  [...source.matchAll(/^import\s[^"']*["']([^"']+)["']/gm)].map((match) => match[1]);

describe("the app-wide 404 page", () => {
  it("imports no stylesheet and nothing that draws the marketing site's frame", () => {
    for (const path of imports(read("not-found.tsx"))) {
      expect(path).not.toMatch(/\.css$|site-styles|components\/site\/(?!routes$)/);
    }
  });

  it("keeps the painting out of what every route loads", () => {
    const loader = readFileSync(join(process.cwd(), "src/components/lost/LostMist.tsx"), "utf8");
    expect(imports(loader)).toEqual(["react"]);
    expect(loader).toContain('import("./paint-mist")');
  });

  it("leaves the marketing styles to the (site) layout alone", () => {
    expect(imports(read("(site)/layout.tsx"))).toContain("./site-styles");
    expect(imports(read("(site)/not-found.tsx")).join("\n")).not.toMatch(/\.css$|site-styles/);
  });

  // the floating light and dark switch would sit under the full-screen page: a mouse cannot press it,
  // but Tab could reach it and Enter would save to the student's account
  it("hides the floating light and dark switch on both 404 pages and the error page", () => {
    const toggle = readFileSync(
      join(process.cwd(), "src/components/shared/ThemeToggle.tsx"),
      "utf8"
    );
    expect(toggle).toContain("data-floating-mode={floating || undefined}");
    for (const page of ["not-found.tsx", "(site)/not-found.tsx", "error.tsx"]) {
      expect(read(page)).toContain("[data-floating-mode]{display:none!important}");
    }
  });
});

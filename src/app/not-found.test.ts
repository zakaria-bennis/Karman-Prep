// Next.js loads the root not-found.tsx, and every stylesheet it reaches, on every route of the app. When it
// imported the marketing site's styles, each student page carried them too. This keeps it self-contained.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SITE } from "@/lib/marketing/site-copy";

const read = (file: string) => readFileSync(join(process.cwd(), "src/app", file), "utf8");
const imports = (source: string) =>
  [...source.matchAll(/^import\s[^"']*["']([^"']+)["']/gm)].map((match) => match[1]);

describe("the app-wide 404 page", () => {
  it("imports no stylesheet and nothing that draws the marketing site's frame", () => {
    for (const path of imports(read("not-found.tsx"))) {
      expect(path).not.toMatch(/\.css$|site-styles|components\/site\/(?!routes$)/);
    }
  });

  it("keeps the stars and the fox out of what every route loads", () => {
    const lost = (file: string) =>
      readFileSync(join(process.cwd(), "src/components/lost", file), "utf8");
    expect(imports(lost("LateAdrift.tsx"))).toEqual(["react", "./Adrift"]);
    expect(lost("LateAdrift.tsx")).toContain('import("./late")');
    expect(imports(lost("Adrift.tsx"))).toEqual(["react", "@/components/shared/KarmanLogo"]);
    for (const screen of ["not-found.tsx", "error.tsx", "global-error.tsx"])
      for (const path of imports(read(screen)))
        expect(path, screen).not.toMatch(/\.css$|lost\/(late|scene)$|site-copy|components\/site\//);
  });

  it("says the site's own words for a missing page", () => {
    const page = read("not-found.tsx");
    for (const word of ["title", "text", "home"])
      expect(page).toContain(`"${SITE[`not found ${word}`]}"`);
  });

  it("leaves the marketing styles to the (site) layout alone", () => {
    expect(imports(read("(site)/layout.tsx"))).toContain("./site-styles");
    expect(imports(read("(site)/not-found.tsx")).join("\n")).not.toMatch(/\.css$|site-styles/);
  });
});

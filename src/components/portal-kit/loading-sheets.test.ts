// A loading.tsx that shares a style sheet with its page changes the order the page's sheets load in,
// and the parent's phone menu collapsed that way (2026-12-16). The portals' shared frame, and the
// three loading files that draw it, import nothing but that frame's own sheet.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const from = (code: string) => [...code.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);

describe("the portals' loading frame", () => {
  it("has one sheet, its own, the wide panels and the loading logo", () => {
    expect(from(read("components/portal-kit/PortalLoading.tsx"))).toEqual([
      "next/navigation",
      "@/components/shared/LoadingLogo",
      "./LoadingWide",
      "./loadingShapes",
      "./portalLoading.module.css",
    ]);
  });

  it("draws the wide screens' panels with one sheet of their own", () => {
    expect(from(read("components/portal-kit/LoadingWide.tsx"))).toEqual([
      "react",
      "./loadingShapes",
      "./loadingWide.module.css",
    ]);
  });

  it("reads its measures from a file with no style sheet", () => {
    expect(from(read("components/portal-kit/loadingShapes.ts"))).toEqual([]);
  });

  it("brings in, with the loading logo, only that logo's own sheets", () => {
    expect(from(read("components/shared/LoadingLogo.tsx"))).toEqual([
      "./KarmanLogo",
      "./logoMotion.module.css",
      "./loadingLogo.module.css",
    ]);
    // the logo carries its rules inside the drawing, and imports no sheet
    expect(
      from(read("components/shared/KarmanLogo.tsx")).filter((p) => p.endsWith(".css"))
    ).toEqual([]);
  });

  it.each(["dashboard/parent", "tutor", "admin"])("is all %s/loading.tsx draws", (portal) => {
    const allowed = [
      "@/components/portal-kit/PortalLoading",
      "@/components/portal-kit/loadingShapes",
      "next/navigation",
      "./_portal/nav",
    ];
    for (const path of from(read(`app/${portal}/loading.tsx`))) expect(allowed).toContain(path);
  });
});

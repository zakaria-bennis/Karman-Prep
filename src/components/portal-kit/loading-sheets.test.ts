// A loading.tsx that shares a style sheet with its page changes the order the page's sheets load in,
// and the parent's phone menu collapsed that way (2026-12-16). The portals' shared frame, and the
// three loading files that draw it, import nothing but that frame's own sheet.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const from = (code: string) => [...code.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);

describe("the portals' loading frame", () => {
  it("has one sheet, its own", () => {
    expect(from(read("components/portal-kit/PortalLoading.tsx"))).toEqual([
      "./portalLoading.module.css",
    ]);
  });

  it.each(["dashboard/parent", "tutor", "admin"])("is all %s/loading.tsx draws", (portal) => {
    const allowed = ["@/components/portal-kit/PortalLoading", "next/navigation", "./_portal/nav"];
    for (const path of from(read(`app/${portal}/loading.tsx`))) expect(allowed).toContain(path);
  });
});

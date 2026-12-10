// The root layout wraps every page, so one read of the request there (a cookie, a header) draws every
// page afresh on each visit, the public ones too, which then cannot be built once (launch checklist,
// "Server-side caching enabled for public pages", 2026-12-10). The per-visitor parts are asked in the
// browser instead (ConsentGate, ViewAsBannerLater). This keeps it so.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(__dirname, "layout.tsx"), "utf8");

describe("the root layout reads nothing from the request", () => {
  it("imports no request reader", () => {
    expect(src).not.toMatch(/from "next\/headers"/);
    expect(src).not.toMatch(/consent\/server|real-admin|supabase\/server/);
  });

  it("waits on nothing while it draws", () => {
    expect(src).not.toMatch(/async function RootLayout/);
    expect(src).not.toMatch(/\bawait\b/);
  });
});

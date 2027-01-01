import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ADMIN_MENU, isOldTool, placeOf, titleOf, wayBack } from "../nav";
import { attendanceRisk, bandInName, bandOf } from "@/lib/admin/portal/classes";
import { shortfall } from "@/lib/admin/portal/bank";
import { alertKind, leadWords } from "@/lib/admin/portal/today";

describe("the way back", () => {
  const pages = (dir: string, at: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory()
        ? pages(join(dir, f.name), `${at}/${f.name.startsWith("[") ? "x1" : f.name}`)
        : f.name === "page.tsx"
          ? [at]
          : []
    );
  const all = pages("src/app/admin", "/admin").filter((p) => !/\/(_|\()/.test(p));

  it("a place on the menu has none", () => {
    for (const m of ADMIN_MENU) expect(wayBack(m.href)).toBeNull();
  });
  it("a lesson leads back to the curriculum it was opened from", () => {
    expect(wayBack("/admin/curriculum/rw-01")).toEqual({
      label: "Curriculum",
      href: "/admin/curriculum",
      name: "Lesson",
    });
  });
  it("every other page leads to a page that is there, and never to itself", () => {
    expect(all.length).toBeGreaterThan(30);
    for (const p of all) {
      const back = wayBack(p);
      if (!back) continue;
      expect(back.href, p).not.toBe(p);
      expect(existsSync(`src/app${back.href}/page.tsx`), `${p} to ${back.href}`).toBe(true);
      expect(back.name, p).not.toBe("");
    }
  });
});

describe("the menu", () => {
  it("lights the place an older URL belongs to", () => {
    expect(placeOf("/admin")).toBe("today");
    expect(placeOf("/admin/people/abc")).toBe("people");
    expect(placeOf("/admin/bank/review")).toBe("questions");
    expect(placeOf("/admin/questions/inspect")).toBe("questions");
    expect(placeOf("/admin/scholarship/x")).toBe("claims");
    expect(placeOf("/admin/crm/u-1")).toBe("leads");
    expect(placeOf("/admin/moderation")).toBe("settings");
  });
  it("names pages in one or two words", () => {
    for (const p of [
      "/admin",
      "/admin/money",
      "/admin/bank/review",
      "/admin/bank/reports",
      "/admin/cohorts/1",
      "/admin/crm/u-1",
    ])
      expect(titleOf(p).split(" ").length).toBeLessThanOrEqual(2);
    expect(titleOf("/admin/bank/review")).toBe("Review");
  });
  it("keeps the older tools in their own look", () => {
    expect(isOldTool("/admin/questions/preview")).toBe(true);
    expect(isOldTool("/admin/curriculum/rw-00")).toBe(true);
    expect(isOldTool("/admin/curriculum")).toBe(false);
    expect(isOldTool("/admin/crm/u-1")).toBe(false);
    expect(isOldTool("/admin/bank")).toBe(false);
    expect(isOldTool("/admin/people")).toBe(false);
  });
});

describe("classes", () => {
  it("watches at the two classes that may be missed, and loses the guarantee past them", () => {
    expect(attendanceRisk(null)).toBe("unknown");
    expect(attendanceRisk(1)).toBe("fine");
    expect(attendanceRisk(2)).toBe("watch");
    expect(attendanceRisk(3)).toBe("lost");
  });
  it("places a starting score in its band", () => {
    expect(bandOf(1150)).toBe("1000 to 1200");
    expect(bandOf(1250)).toBe("1200 to 1400");
    expect(bandOf(1500)).toBe("1400 to 1600");
    expect(bandOf(null)).toBeNull();
    expect(bandInName("Fall Cohort 1200 to 1400")).toBe("1200 to 1400");
    expect(bandInName("Lincoln High")).toBeNull();
  });
});

describe("the bank", () => {
  it("counts what each level still needs to reach 30", () => {
    expect(shortfall({ levels: [30, 31, 0, 10, 29, 30, 30] })).toBe(30 + 20 + 1);
  });
});

describe("today", () => {
  it("sorts alerts", () => {
    expect(alertKind("sale", "SALE: Pro")).toBe("sale");
    expect(alertKind("dispute", "Payment DISPUTED: $2,495, Dana")).toBe("failed");
    expect(alertKind("dispute", "Dispute LOST: $2,495, Dana")).toBe("failed");
    expect(alertKind("dispute", "Dispute settled: $2,495, Dana")).toBe("installment");
    expect(alertKind("installment", "Cohort PAUSED: installment not paid")).toBe("failed");
    expect(alertKind("installment", "Cohort installment 2 of 3 paid")).toBe("installment");
    expect(alertKind("bank-failed", "Bank payment FAILED")).toBe("failed");
    expect(alertKind("given-back", "Not added: extra hours, refunded or disputed")).toBe("failed");
  });
  it("says where a lead came from", () => {
    expect(leadWords("private")).toBe("Asked for a call about Private");
    expect(leadWords("cohort-march-2027")).toBe("Applied for a cohort");
  });
});

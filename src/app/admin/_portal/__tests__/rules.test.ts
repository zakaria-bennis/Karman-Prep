import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isWorkshop, placeOf, titleOf } from "../nav";
import { MISSES_ALLOWED, attendanceRisk, bandInName, bandOf } from "@/lib/admin/portal/classes";
import { shortfall } from "@/lib/admin/portal/bank";
import { alertKind, amountIn, leadWords } from "@/lib/admin/portal/today";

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
    expect(isWorkshop("/admin/questions/preview")).toBe(true);
    expect(isWorkshop("/admin/bank")).toBe(false);
    expect(isWorkshop("/admin/people")).toBe(false);
  });
});

describe("classes", () => {
  it("allows 18 less 16 plus one make-up", () => {
    expect(MISSES_ALLOWED).toBe(3);
    expect(attendanceRisk(null)).toBe("unknown");
    expect(attendanceRisk(1)).toBe("fine");
    expect(attendanceRisk(3)).toBe("watch");
    expect(attendanceRisk(4)).toBe("lost");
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
  it("reads the dollars in a sale alert", () => {
    expect(amountIn("SALE: Private 20, $2,495, Rachel Johnson")).toBe(2495);
    expect(amountIn("Refund: Pro")).toBe(0);
  });
  it("sorts alerts", () => {
    expect(alertKind("sale", "SALE: Pro")).toBe("sale");
    expect(alertKind("installment", "Cohort PAUSED: installment not paid")).toBe("failed");
    expect(alertKind("installment", "Cohort installment 2 of 3 paid")).toBe("installment");
    expect(alertKind("bank-failed", "Bank payment FAILED")).toBe("failed");
  });
  it("says where a lead came from", () => {
    expect(leadWords("private")).toBe("Asked for a call about Private");
    expect(leadWords("cohort-march-2027")).toBe("Applied for a cohort");
  });
});

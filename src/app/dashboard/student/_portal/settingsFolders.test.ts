import { expect, it } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { hasGuarantee, hasProgramGuarantee, sellsGuarantee, setsFor } from "./settingsFolders";

const keys = (plan: Parameters<typeof setsFor>[0]) => setsFor(plan, false).flatMap((s) => s.keys);

it("a plan with no sessions has no Notifications page, and the others do", () => {
  expect(keys("practice")).not.toContain("notify");
  expect(keys("cohort")).toContain("notify");
  expect(keys("private")).toContain("notify");
});

it("the Cohort and Private have their Guarantee folder, and keep it while the claim is open", () => {
  const who = (planId: string, claimPlan: string | null = null) =>
    ({ planId, claimPlan, proGuarantee: null }) as unknown as PortalData;
  for (const plan of ["cohort", "private-10", "private-20"]) {
    expect(hasProgramGuarantee(who(plan), "cohort")).toBe(true);
    expect(hasGuarantee(who(plan), "cohort")).toBe(true);
  }
  // the class is over: their own guarantee, and not the advertisement for Pro's
  expect(hasProgramGuarantee(who("free", "cohort"), "practice")).toBe(true);
  expect(sellsGuarantee(who("free", "cohort"))).toBe(false);
  expect(hasProgramGuarantee(who("free"), "practice")).toBe(false);
  expect(hasProgramGuarantee(who("pro"), "practice")).toBe(false);
});

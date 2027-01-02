// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

/**
 * After the Cohort or Private plan ends, the guarantee's claim window keeps the score-report list in
 * Settings, but the starting-score dialog must never come back (review of PR 544). A Private student
 * who bought the Cohort before keeps the Scholarship folder. Invented ids.
 */
const m = vi.hoisted(() => ({
  claim: { plan: "cohort" as "cohort" | null, heldCohort: true, bought: true },
  stays: vi.fn(async (..._: unknown[]) => true),
  entryPlans: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({}).client;
  return { createAdminClient: () => db };
});
vi.mock("@/lib/plans", async (actual) => ({
  ...(await actual<typeof import("@/lib/plans")>()),
  getClaimState: async () => m.claim,
}));
vi.mock("@/lib/guarantee/claim-store", () => ({ guaranteeStays: m.stays }));
vi.mock("@/lib/score-reports/entry", () => ({
  // no official start: no report, no placement exam
  loadEntry: async (_db: unknown, _s: unknown, plan: string) => {
    m.entryPlans.push(plan);
    return { done: false, hasScore: false, placementDue: null, placementOpen: false, reports: [] };
  },
}));

import { loadPortalData } from "./load";
import { studentPlan } from "@/lib/student/plan-gate";
import { useEntryAsk } from "@/app/dashboard/student/_portal/entryAsk";

const ctx = (plan: Parameters<typeof studentPlan>[0]) => ({
  clerkId: "user_invented_student",
  isImpersonating: false,
  userId: "00000000-0000-4000-8000-000000000001",
  firstName: "Invented",
  email: null,
  testDate: null,
  testType: null,
  plan: studentPlan(plan),
  homeworkOpen: 0,
  hasTutor: false,
  inSchool: false,
  hasChat: false,
  showCalendar: false,
});

describe("the portal in the guarantee's claim window", () => {
  it("lists the reports but never asks for the starting score", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.claim = { plan: "cohort", heldCohort: true, bought: true };
    const data = await loadPortalData(ctx("free"));
    expect(data.entry).not.toBeNull();
    expect(data.entry?.done).toBe(true);
    const { result } = renderHook(() => useEntryAsk(data.entry));
    expect(result.current[0]).toBe(false);
    expect(data.heldCohort).toBe(true);
  });

  it("shows nothing once the window is closed", async () => {
    m.claim = { plan: null, heldCohort: false, bought: false };
    const data = await loadPortalData(ctx("free"));
    expect(data.entry).toBeNull();
    expect(data.heldCohort).toBe(false);
  });

  it("keeps the Guarantee folder after it for a claim made in time, and never asks on a taught plan", async () => {
    m.claim = { plan: null, heldCohort: true, bought: true };
    expect((await loadPortalData(ctx("free"))).guaranteeStays).toBe(true);
    expect(m.stays).toHaveBeenLastCalledWith("user_invented_student", m.claim);
    m.stays.mockClear();
    expect((await loadPortalData(ctx("private-10"))).guaranteeStays).toBe(false);
    expect(m.stays).not.toHaveBeenCalled();
  });

  it("keeps the Scholarship folder for a Private student who bought the Cohort before", async () => {
    m.claim = { plan: "cohort", heldCohort: true, bought: true };
    m.entryPlans = [];
    const data = await loadPortalData(ctx("private-10"));
    expect(data.heldCohort).toBe(true);
    // the Private student's own way in is unchanged
    expect(m.entryPlans).toEqual(["private"]);
  });
});

it("gives a student on a tutor's roster the menu with Homework, as a school class does", async () => {
  m.claim = { plan: null, heldCohort: false, bought: false };
  const menuFor = async (more: { inSchool?: boolean; onRoster?: boolean }) =>
    (await loadPortalData({ ...ctx("pro"), hasTutor: true, ...more })).givenWork;
  expect(await menuFor({ onRoster: true })).toBe(true);
  expect(await menuFor({ inSchool: true })).toBe(true);
  expect(await menuFor({})).toBe(false);
});

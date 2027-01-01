// Pro bought while a paid Cohort seat waits: the family reads that it ends with the seat, whether or not the student
// has opened the seat's link yet (2027-01-01: with the link unopened, nothing was said).
import { beforeEach, expect, it, vi } from "vitest";
import { FIRST_COHORT } from "@/lib/marketing/offer";

const m = vi.hoisted(() => ({
  plan: {} as { cohortOpens?: { at: string | null } },
  seat: null as { programId: string | null; full: boolean } | null,
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planIds: ["free"], ...m.plan }) }));
vi.mock("./cohort-now", () => ({ seatToClaim: async () => m.seat }));
vi.mock("server-only", () => ({}));
vi.mock("./billed-plans", () => ({ billedByAnother: async () => false }));
vi.mock("./package-rules", () => ({ billedPlanNames: async () => [] }));
import { proBesideSeatLine } from "./deposit-line";

const START = Date.parse(`${FIRST_COHORT.startDate}T12:00:00Z`);
beforeEach(() => {
  vi.useFakeTimers({ now: START - 60 * 86_400_000 });
  m.plan = {};
  m.seat = null;
});

it("says the day a plan ends for a seat whose link is not opened yet, as for one that is", async () => {
  expect(await proBesideSeatLine("kid", "month", "Cal")).toBeNull();
  m.seat = { programId: FIRST_COHORT.id, full: false };
  const waiting = await proBesideSeatLine("kid", "month", "Cal");
  expect(waiting).toMatch(/^Cal's Cohort opens on .+, two weeks before the first class/);
  expect(waiting).toContain("This plan ends that day");
  expect(await proBesideSeatLine("kid", "year", "Cal")).toContain(
    "keeps running for its 12 months"
  );
});

it("names the link, not a day gone by, once the seat would open at once", async () => {
  vi.setSystemTime(START - 3 * 86_400_000);
  m.seat = { programId: FIRST_COHORT.id, full: true };
  const line = await proBesideSeatLine("kid", "month", "Cal");
  expect(line).toContain("as soon as Cal opens its link");
  expect(line).not.toMatch(/Cohort opens on/);
});

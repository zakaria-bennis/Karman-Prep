// The line under a student's plan, for a parent: who gives it, and the last day of one that was canceled.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ sources: [] as object[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ sources: m.sources }) }));
import { planHeldLine } from "./plan-held";

const school = { planId: "pro-given", kind: "school", endsAt: "2027-12-31T18:00:00Z" };
const NONE = { renewing: false, endsAt: null };
beforeEach(() => void (m.sources = []));

it("says who gives the plan, and until when", async () => {
  expect(await planHeldLine("kid", NONE)).toBeNull();
  m.sources = [school];
  expect(await planHeldLine("kid", NONE)).toBe("Pro from their school until December 31, 2027.");
  m.sources = [{ ...school, kind: "tutor-affiliate", endsAt: null }];
  expect(await planHeldLine("kid", NONE)).toBe("Pro from their tutor.");
});

it("says the last day of a canceled plan, and what stays on after it", async () => {
  const canceled = { renewing: true, endsAt: "2027-04-01T18:00:00Z" };
  expect(await planHeldLine("kid", { renewing: true, endsAt: null })).toBeNull();
  expect(await planHeldLine("kid", canceled)).toBe("Ends April 1, 2027.");
  m.sources = [school];
  expect(await planHeldLine("kid", canceled)).toBe(
    "Ends April 1, 2027. The Pro from their school stays on until December 31, 2027."
  );
});

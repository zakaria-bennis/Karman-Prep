// When a tutor plan that is off today stopped: the past is judged as it was, so a student taken off while it
// ran keeps what they had, and one already on Free gains nothing.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  held: null as string | null,
  failed: [] as { external_event_id: string; received_at: string }[],
  paid: [] as string[],
}));
vi.mock("@/lib/billing/holds", () => ({ heldBy: async () => m.held }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let key = "";
      const q = {
        select: () => q,
        eq: (c: string, v: string) => ((key = c === "external_event_id" ? v : key), q),
        contains: (_c: string, v: { lines: string[] }) => (
          expect(v.lines).toEqual(["Subscription sub_1."]),
          q
        ),
        order: () => q,
        limit: async () => ({ data: m.failed, error: null }),
        maybeSingle: async () => ({ data: m.paid.includes(key) ? { id: "1" } : null, error: null }),
      };
      return q;
    },
  }),
}));
import { affiliateRanAt } from "./rules";
import { tutorPlanStoppedAt } from "./stopped";

const DUE = "2026-12-10T12:00:00.000Z";
const plan: { createdAt: string; trialEnd: string | null; currentPeriodEnd: string } = {
  createdAt: "2026-06-10T12:00:00Z",
  trialEnd: null,
  currentPeriodEnd: "2027-01-10T12:00:00Z",
};
const ran = async (status: string, at: string, over: Partial<typeof plan> = {}) => {
  const p = { ...plan, ...over };
  const stoppedAt = await tutorPlanStoppedAt({ id: "sub_1", status, ...p });
  return affiliateRanAt({ status, ...p, stoppedAt }, at);
};
/** Newest first, as they are read. */
const refused = (invoice: string, ...days: string[]) =>
  days.map((d) => ({ external_event_id: `renewal-failed:${invoice}:retry`, received_at: d }));
beforeEach(() => Object.assign(m, { held: null, failed: [], paid: [] }));

describe("a disputed bill", () => {
  it("ran until the dispute, not after", async () => {
    m.held = DUE;
    expect(await ran("paused", "2026-12-01T00:00:00Z")).toBe(true);
    expect(await ran("paused", "2026-12-11T00:00:00Z")).toBe(false);
  });
  it("had stopped already when a renewal before it was never paid", async () => {
    m.held = "2026-12-28T00:00:00Z";
    m.failed = refused("in_2", DUE);
    expect(await ran("paused", "2026-12-20T00:00:00Z")).toBe(false);
    m.paid = ["renewal-paid:in_2"];
    expect(await ran("paused", "2026-12-20T00:00:00Z")).toBe(true);
  });
  it("is off all along when nothing says since when", async () => {
    expect(await ran("paused", "2026-12-01T00:00:00Z")).toBe(false);
  });
});

describe("an unpaid bill", () => {
  it("ran for its grace days after the first refusal of the latest bill, though Stripe's month moved on", async () => {
    m.failed = [
      ...refused("in_2", "2026-12-20T12:00:00Z", "2026-12-14T12:00:00Z", DUE),
      ...refused("in_1", "2026-09-10T12:00:00Z"),
    ];
    const later = { currentPeriodEnd: "2027-04-10T12:00:00Z" };
    expect(await ran("unpaid", "2026-12-13T11:00:00Z", later)).toBe(true);
    expect(await ran("unpaid", "2026-12-13T13:00:00Z", later)).toBe(false);
    expect(await ran("unpaid", "2027-02-01T00:00:00Z", later)).toBe(false);
  });
  it("never ran when its very first bill was refused", async () => {
    m.failed = refused("in_1", "2026-06-10T13:00:00.000Z");
    const first = { trialEnd: "2026-06-10T12:00:00Z" };
    expect(await ran("unpaid", "2026-06-11T12:00:00Z", first)).toBe(false);
  });
});

it("asks nothing for a plan that is not paused or unpaid", async () => {
  m.held = DUE;
  expect(await tutorPlanStoppedAt({ id: "sub_1", status: "past_due" })).toBeNull();
});

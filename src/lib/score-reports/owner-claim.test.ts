// The score-report upload after the plan (review of PR 544): a student whose Cohort or Private plan
// ended with the SAT may still send the report that claims the guarantee, through day
// GUARANTEE.claimDays after their own SAT, and not a day later. Each child has their own window.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
import type { PlanDataSource, PlanGrant } from "@/lib/plans/plan-data";

const m = vi.hoisted(() => ({
  clerkId: "kid_a",
  now: new Date(),
  sent: null as { kind: string; created_at: string } | null,
}));
const SATS: Record<string, string> = { kid_a: "2027-03-06", kid_b: "2027-05-01" };

vi.mock("server-only", () => ({}));
vi.mock("./check", () => ({ readReport: vi.fn(), SCORE_REPORT_MODEL: "none" }));
vi.mock("@/lib/scholarship/pdf-read", () => ({ readPdfFacts: vi.fn() }));
vi.mock("@/lib/reserve/service", () => ({ findReservation: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "clerk_session" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => ({ clerkId: m.clerkId, isImpersonating: false }),
}));
vi.mock("@/lib/supabase/server", () => {
  const chain = (result: unknown) => {
    const q: Record<string, unknown> = {};
    for (const k of ["select", "eq", "in", "order"]) q[k] = () => q;
    q.maybeSingle = async () => result;
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [] }).then(ok);
    return q;
  };
  return {
    createAdminClient: () => ({
      from: (table: string) =>
        chain(
          table === "users"
            ? { data: { role: "student", first_name: "Invented", last_name: "Kid" } }
            : { data: m.sent ?? [] }
        ),
    }),
  };
});
vi.mock("@/lib/plans", async (actual) => {
  const real = await actual<typeof import("@/lib/plans")>();
  const grant = (userId: string): PlanGrant => ({
    id: `g-${userId}`,
    userId,
    planId: "cohort",
    source: "purchase",
    sourceRef: `cs_${userId}`,
    sponsorUserId: null,
    startsAt: "2026-12-01T00:00:00Z",
    expiresAt: null,
    revokedAt: null,
    createdAt: "2026-12-01T00:00:00Z",
  });
  const source: PlanDataSource = {
    subscriptions: async () => [],
    grants: async (id) => [grant(id)],
    sponsoredGrants: async () => [],
    insertGrant: async () => {
      throw new Error("not used");
    },
    restoreGrant: async () => {
      throw new Error("not used");
    },
    revokeGrants: async () => 0,
    answeredQuestionCount: async () => 0,
    satTestDate: async (id) => SATS[id] ?? null,
    cohortSats: async (id) => ({ classDays: SATS[id] ? [SATS[id]] : [], seatDays: {} }),
    testerPlan: async () => null,
    saveTesterPlan: async () => {},
  };
  return {
    ...real,
    getPlan: (id: string) => real.getPlan(id, source, m.now, {}),
    getClaimPlan: (id: string, _source: unknown, now: Date) =>
      // the test's own day stands for the real now; the moment a report was sent is taken as it is
      real.getClaimPlan(id, source, Math.abs(now.getTime() - Date.now()) < 60_000 ? m.now : now),
  };
});

import { ownerFor, ownerOfReport } from "./store";

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const noonCentral = (day: string) => new Date(`${day}T18:00:00Z`);

describe("ownerFor after the SAT", () => {
  beforeEach(() => {
    m.clerkId = "kid_a";
  });

  it(`accepts on day ${GUARANTEE.claimDays}, for the report after the test only`, async () => {
    m.now = noonCentral(addDays(SATS.kid_a!, GUARANTEE.claimDays));
    const who = await ownerFor();
    expect(who.ok).toBe(true);
    expect(who.ok && who.owner.afterOnly).toBe(true);
  });

  it(`refuses on day ${GUARANTEE.claimDays + 1} (the route answers 403)`, async () => {
    m.now = noonCentral(addDays(SATS.kid_a!, GUARANTEE.claimDays + 1));
    expect(await ownerFor()).toEqual({ ok: false, error: "plan" });
  });

  it("lets a final report sent in time be typed in after that day, and no other", async () => {
    m.now = noonCentral(addDays(SATS.kid_a!, GUARANTEE.claimDays + 5));
    const sentOn = (n: number, kind = "after") => {
      m.sent = { kind, created_at: noonCentral(addDays(SATS.kid_a!, n)).toISOString() };
      return ownerOfReport("r");
    };
    const inTime = await sentOn(GUARANTEE.claimDays - 1);
    expect(inTime.ok && inTime.owner.afterOnly).toBe(true);
    expect((await sentOn(GUARANTEE.claimDays + 2)).ok).toBe(false);
    expect((await sentOn(10, "before")).ok).toBe(false);
    m.sent = null;
  });

  it("gives each child their own window", async () => {
    // day 61 for the March child is day 5 for the May child
    m.now = noonCentral(addDays(SATS.kid_a!, GUARANTEE.claimDays + 1));
    expect((await ownerFor()).ok).toBe(false);
    m.clerkId = "kid_b";
    const b = await ownerFor();
    expect(b.ok).toBe(true);
    // before the May SAT the plan itself is live: both reports may go in
    m.now = noonCentral(addDays(SATS.kid_b!, -1));
    const live = await ownerFor();
    expect(live.ok && live.owner.afterOnly).toBeFalsy();
  });
});

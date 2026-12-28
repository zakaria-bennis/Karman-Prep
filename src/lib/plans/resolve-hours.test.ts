// Private hours outlast the SAT while any are not yet held (founder, 2026-12-17). Split from
// resolve.test.ts for size; the shared stand-ins are in resolve.fake.ts.
import { describe, expect, it, vi } from "vitest";
import type { GrantPlanId } from "./catalog";
import { getPlan, type PlanGrant } from "./resolve";
import { at, STUDENT, grant, fakeSource } from "./resolve.fake";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));

// founder, 2026-12-17: "we should never just take out users' hours just because their SAT day ended"
describe("Private hours outlast the SAT while any are not yet held", () => {
  const pack = (planId: GrantPlanId = "private-10", extra: Partial<PlanGrant> = {}) =>
    grant(STUDENT, planId, "purchase", extra);
  const AFTER = new Date("2026-12-20T12:00:00Z"); // two weeks after the Dec 5 SAT

  it("no SAT date at all: open, and the hours are never asked", async () => {
    const { source } = fakeSource({ grants: [pack()], hoursLeft: false });
    const asked = vi.spyOn(source, "privateHoursLeft" as never);
    expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("private-10");
    expect(asked).not.toHaveBeenCalled();
  });

  it("SAT passed, no new date, hours left: the package stays, with no end", async () => {
    const { source } = fakeSource({ grants: [pack()], satTestDate: "2026-12-05", hoursLeft: true });
    const plan = await getPlan(STUDENT, source, AFTER);
    expect(plan.planId).toBe("private-10");
    expect(plan.sources[0]?.endsAt).toBeNull();
    // weeks later, with nothing run in between (no portal visit, no nightly roll): still open
    expect((await getPlan(STUDENT, source, new Date("2027-02-01T12:00:00Z"))).planId).toBe(
      "private-10"
    );
  });

  it("SAT passed and every hour held: today's end stands", async () => {
    const { source } = fakeSource({
      grants: [pack()],
      satTestDate: "2026-12-05",
      hoursLeft: false,
    });
    expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("free");
  });

  it("two packages: both stay while hours are left", async () => {
    const { source } = fakeSource({
      grants: [pack("private-10"), pack("private-20")],
      satTestDate: "2026-12-05",
      hoursLeft: true,
    });
    expect((await getPlan(STUDENT, source, AFTER)).planIds).toEqual(["private-20", "private-10"]);
  });

  it("a revoked (refunded) package, or one past its own expiry, still ends", async () => {
    for (const extra of [{ revokedAt: at(-1) }, { expiresAt: "2026-12-10T00:00:00Z" }]) {
      const { source } = fakeSource({
        grants: [pack("private-10", extra)],
        satTestDate: "2026-12-05",
        hoursLeft: true,
      });
      expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("free");
    }
  });

  it("when the hours can't be read, the package stays open", async () => {
    const { source } = fakeSource({
      grants: [pack()],
      satTestDate: "2026-12-05",
      hoursLeft: "fail",
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("private-10");
  });

  it("a Cohort seat still ends with its SAT, hours or not", async () => {
    const { source } = fakeSource({
      grants: [grant(STUDENT, "cohort", "purchase")],
      satTestDate: "2026-12-05",
      hoursLeft: true,
    });
    expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("free");
  });

  // founder, 2026-12-28: "One move, then ask us"
  describe("when the student's date moved more than once", () => {
    const moved = (agreed = false) => ({
      grants: [pack("private-10", { startsAt: "2026-09-01T00:00:00Z" })],
      satTestDate: "2027-03-06",
      moves: [
        { from: "2026-11-07", to: "2026-12-05", agreed: false, at: "2026-10-01T00:00:00Z" },
        { from: "2026-12-05", to: "2027-03-06", agreed, at: "2026-11-20T00:00:00Z" },
      ],
    });

    it("the package ends with the date after the one move, and goes on once agreed to", async () => {
      const waits = fakeSource({ ...moved(), hoursLeft: false }).source;
      expect((await getPlan(STUDENT, waits, new Date("2026-12-04T12:00:00Z"))).planId).toBe(
        "private-10"
      );
      expect((await getPlan(STUDENT, waits, AFTER)).planId).toBe("free");
      const agreed = fakeSource({ ...moved(true), hoursLeft: false }).source;
      expect((await getPlan(STUDENT, agreed, AFTER)).planId).toBe("private-10");
    });

    it("hours left keep it open all the same", async () => {
      const { source } = fakeSource({ ...moved(), hoursLeft: true });
      expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("private-10");
    });

    it("a Cohort seat with no class yet follows the same date", async () => {
      const seat = grant(STUDENT, "cohort", "purchase", { startsAt: "2026-09-01T00:00:00Z" });
      const { source } = fakeSource({ ...moved(), grants: [seat] });
      expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("free");
    });
  });

  it("asks about the hours only once the SAT is over", async () => {
    const { source } = fakeSource({ grants: [pack()], satTestDate: "2027-03-13", hoursLeft: true });
    const asked = vi.spyOn(source, "privateHoursLeft" as never);
    expect((await getPlan(STUDENT, source, AFTER)).planId).toBe("private-10");
    expect(asked).not.toHaveBeenCalled();
  });
});

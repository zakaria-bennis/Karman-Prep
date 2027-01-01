// What a student is told when their Pro payment failed or a plan of theirs is over (plan-word.ts, resolvePlan).
import { describe, expect, it, vi } from "vitest";
import type { PlanGrant, SubscriptionRecord } from "@/lib/plans/plan-data";
import { resolvePlan } from "@/lib/plans/resolve";
import { planEndToSay } from "./plan-word";

vi.mock("server-only", () => ({}));

const now = new Date("2027-04-20T15:00:00Z");
const pro = (over: Partial<SubscriptionRecord>): SubscriptionRecord => ({
  userId: "s1",
  planId: "pro",
  status: "active",
  currentPeriodEnd: "2027-05-01T00:00:00Z",
  stripeSubscriptionId: "sub_1",
  ...over,
});
const seat = (over: Partial<PlanGrant> = {}): PlanGrant => ({
  id: "g1",
  userId: "s1",
  planId: "cohort",
  source: "purchase",
  sourceRef: null,
  sponsorUserId: null,
  startsAt: "2027-01-10T00:00:00Z",
  expiresAt: "2027-04-10T00:00:00Z",
  revokedAt: null,
  createdAt: "2027-01-10T00:00:00Z",
  ...over,
});
const plan = (subscriptions: SubscriptionRecord[], grants: PlanGrant[] = []) =>
  resolvePlan({ userId: "s1", subscriptions, grants, satTestDate: null, now });

describe("a Pro payment that failed", () => {
  it("is said on Free, and to a student whose school gives them Pro, never beside a paid plan", () => {
    const owed = pro({ status: "past_due" });
    expect(plan([owed]).proOverdue).toBe(true);
    expect(plan([owed, pro({ stripeSubscriptionId: "sub_2" })]).proOverdue).toBeUndefined();
    expect(plan([owed], [seat({ expiresAt: null })]).proOverdue).toBeUndefined();
    expect(plan([pro({ status: "canceled" })]).proOverdue).toBeUndefined();
  });
});

describe("a plan that ended", () => {
  const ended = pro({ status: "canceled", canceledAt: "2027-04-01T12:00:00Z" });
  it("is the last one, and only when nothing took its place", () => {
    expect(plan([ended]).ended).toEqual({ planId: "pro", at: "2027-04-01T12:00:00Z" });
    expect(plan([ended], [seat()]).ended?.planId).toBe("cohort");
    expect(plan([ended, pro({ stripeSubscriptionId: "sub_2" })]).ended).toBeUndefined();
  });
  it("is a school's or a tutor's Pro too, once they are off it (G132)", () => {
    const taken = { planId: "practice" as const, revokedAt: "2027-04-12T00:00:00Z" };
    const school = seat({ ...taken, source: "school", expiresAt: "2027-08-01T00:00:00Z" });
    expect(plan([], [school]).ended).toEqual({ planId: "school", at: taken.revokedAt, left: true });
    expect(planEndToSay(plan([], [school]).ended, now.getTime(), undefined)?.left).toBe(true);
    const code = seat({ ...taken, source: "tutor-affiliate", sponsorUserId: "t", expiresAt: null });
    expect(plan([], [code]).ended?.planId).toBe("tutor");
    // the school's time ran out
    expect(
      plan([], [{ ...school, revokedAt: null, expiresAt: "2027-04-15T00:00:00Z" }]).ended
    ).toEqual({ planId: "school", at: "2027-04-15T00:00:00Z" });
    // a plan of their own goes on
    expect(plan([pro({})], [school]).ended).toBeUndefined();
  });
  it("is not a Cohort that was refunded or paused", () => {
    expect(plan([], [seat({ revokedAt: "2027-03-01T00:00:00Z" })]).ended).toBeUndefined();
  });
  it("is said until it is put away, and not to someone back months later", () => {
    const at = { planId: "cohort" as const, at: "2027-04-10T15:00:00Z" };
    const word = planEndToSay(at, now.getTime(), undefined);
    expect(word).toEqual({ planId: "cohort", day: "2027-04-10", key: "cohort:2027-04-10" });
    expect(planEndToSay(at, now.getTime(), word?.key)).toBeNull();
    expect(planEndToSay(at, Date.parse("2027-08-01T00:00:00Z"), undefined)).toBeNull();
    expect(planEndToSay(undefined, now.getTime(), undefined)).toBeNull();
  });

  it("names the school's own last day, not the day its last hours reach into", () => {
    const day = (at: string) =>
      planEndToSay({ planId: "school", at }, now.getTime(), undefined)?.day;
    expect(day("2027-04-11T12:00:00+00:00")).toBe("2027-04-10");
    // taken off, or closed, in the evening of the 9th
    expect(day("2027-04-10T01:30:00Z")).toBe("2027-04-09");
  });
});

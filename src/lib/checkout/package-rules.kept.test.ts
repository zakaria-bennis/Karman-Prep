// A later SAT date ends the Pro a late package kept (package-rules.ts, endKeptPlans). Split from
// package-rules.test.ts for size; the shared stand-ins are in package-rules.fake.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", async () =>
  (await import("./package-rules.fake")).stripeModule()
);
vi.mock("@/lib/billing/alerts", async () => (await import("./package-rules.fake")).alertsModule());
vi.mock("@/lib/plans", async () => (await import("./package-rules.fake")).plansModule());
vi.mock("@/lib/supabase/server", async () =>
  (await import("./package-rules.fake")).supabaseModule()
);
vi.mock("./cohort-now", () => ({ holdsCohort: vi.fn(), holdsCohortCached: vi.fn() }));

import { endKeptPlans, endReplacedPlans } from "./package-rules";
import { PAID, STUDENT, m, pro, resetFake } from "./package-rules.fake";

beforeEach(resetFake);

describe("a later SAT date ends the Pro a late package kept (review of PR 477, 2026-12-08)", () => {
  const ended = () => m.events.filter((e) => e.source === "package-plan-end");
  /** The payment lands on the SAT day (Pro kept); then the student saves the next SAT. */
  async function keptThenNewDate(paid = PAID) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-06T08:00:00Z")); // 02:00 Central on the SAT day
    m.users[0].sat_test_date = "2027-03-06";
    expect(await endReplacedPlans(STUDENT, paid)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    m.alert.mockClear();
    m.users[0].sat_test_date = "2027-05-01";
  }
  afterEach(() => vi.useRealTimers());

  it("ends it once; a second save, a webhook retry or a reopened receipt does nothing", async () => {
    await keptThenNewDate();
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(m.updates).toEqual([{ id: "sub_pro", status: "canceled" }]);
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(ended()).toHaveLength(1);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("asks Stripe nothing while the saved date has still passed (each portal load)", async () => {
    await keptThenNewDate();
    m.users[0].sat_test_date = "2027-03-06";
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("does nothing for a package that kept nothing, or a student with no package", async () => {
    // a package paid in time: its own run (the webhook) ends the plan, not this
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    m.grants = [];
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  it("when Stripe will not cancel: the date's save goes on, the founder is told the truth, and the next load ends it", async () => {
    await keptThenNewDate();
    m.cancel.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(ended()).toHaveLength(0);
    expect(m.alert).toHaveBeenCalledTimes(1);
    const [key, kind, text] = m.alert.mock.calls[0] as unknown as [
      string,
      string,
      { lines: string[] },
    ];
    expect([key, kind]).toEqual([`plan-end-retry:${STUDENT}:cs_paid`, "plan-end-retry"]);
    const said = text.lines.join(" ");
    expect(said).toContain("tried again the next time the student opens their portal");
    expect(said).toContain("cancel it immediately, with no refund");
    expect(said).toContain("Synthetic Stripe outage");
    // never the webhook's words: no payment is sent again on this path
    expect(said).not.toContain("Stripe will send the payment again");
    // the student's next portal load
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
    expect(ended()).toHaveLength(1);
  });

  it("when Stripe fails on a read: the founder is told, and the next load ends it", async () => {
    await keptThenNewDate();
    m.sessionRetrieve.mockRejectedValueOnce(
      Object.assign(new Error("Synthetic read failure"), { statusCode: 500 })
    );
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.alert).toHaveBeenCalledWith(
      `plan-end-retry:${STUDENT}:cs_paid`,
      "plan-end-retry",
      expect.objectContaining({
        lines: expect.arrayContaining([expect.stringContaining("Synthetic read failure")]),
      })
    );
    expect(m.cancel).not.toHaveBeenCalled();
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
  });

  it("two saves at once end it once, and tell the founder nothing", async () => {
    await keptThenNewDate();
    // Stripe refuses to cancel what is already cancelled
    m.cancel.mockImplementation(async (id: string) => {
      if (m.stripeSubs[id]?.status === "canceled")
        throw new Error("This subscription is already canceled");
      m.stripeSubs[id] = { ...m.stripeSubs[id]!, status: "canceled" };
      return { id, status: "canceled" };
    });
    const both = await Promise.all([endKeptPlans(STUDENT), endKeptPlans(STUDENT)]);
    expect(both.flat()).toContain("Pro");
    expect(m.stripeSubs.sub_pro?.status).toBe("canceled");
    expect(ended()).toHaveLength(1);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("a Pro started after the late payment is left running, and the founder is told once", async () => {
    await keptThenNewDate();
    // the kept Pro was ended by hand; the student then started a new one after paying for Private
    m.subs = [pro("sub_new")];
    m.stripeSubs = { sub_new: { status: "active", created: 5000 } };
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid",
      "package-plan-left",
      expect.anything()
    );
    // settled: the next loads ask nothing
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  it("a late package refunded ends nothing, and is not asked of Stripe again", async () => {
    await keptThenNewDate();
    m.charge = { refunded: true, amount_refunded: 149500, disputed: false };
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  // local development reads the live database with a test key: a live checkout it cannot find is not
  // gone, and must stay for production to settle
  it.each([
    ["a test checkout under a test key", "cs_test_a1", "sk_test_x", true],
    ["a live checkout under a live key", "cs_live_a1", "sk_live_x", true],
    [
      "a test checkout under a live key (a test row on the live database)",
      "cs_test_a1",
      "sk_live_x",
      true,
    ],
    ["a live checkout under a test key (local development)", "cs_live_a1", "sk_test_x", false],
  ])("a checkout Stripe does not know: %s (%s)", async (_, id, key, settles) => {
    vi.stubEnv("STRIPE_SECRET_KEY", key);
    m.grants[0].source_ref = id;
    await keptThenNewDate({ ...PAID, id });
    m.sessionRetrieve.mockRejectedValue(
      Object.assign(new Error(`No such checkout.session: '${id}'`), { code: "resource_missing" })
    );
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    // settled: never asked again; not settled: asked again on the next load, with nothing written
    expect(m.sessionRetrieve).toHaveBeenCalledTimes(settles ? 0 : 1);
    expect(
      m.events.some((e) => e.source === "package-plan-end" && e.external_event_id === id)
    ).toBe(settles);
    vi.unstubAllEnvs();
  });

  it("paid in the last half hour before the SAT day: in time, so Pro ends at once and nothing is kept", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-06T05:45:00Z")); // 23:45 Central the evening before
    m.users[0].sat_test_date = "2027-03-06";
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(m.events.some((e) => e.source === "package-plan-kept")).toBe(false);
    // just after midnight the date has passed, and nothing is left to end
    vi.setSystemTime(new Date("2027-03-06T06:15:00Z"));
    m.cancel.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("one checkout that fails does not stop the student's other checkouts", async () => {
    await keptThenNewDate();
    // an older package, also kept, whose checkout Stripe cannot read just now
    m.grants.unshift({
      user_id: STUDENT,
      plan_id: "private-10",
      source: "purchase",
      source_ref: "cs_older",
      revoked_at: null,
    });
    m.events.push({ source: "package-plan-kept", external_event_id: "cs_older" });
    m.sessionRetrieve.mockImplementation(async (id: string) => {
      if (id === "cs_older") throw Object.assign(new Error("Synthetic"), { statusCode: 500 });
      return { id, created: 1000, payment_intent: "pi_1" };
    });
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
    expect(m.alert).toHaveBeenCalledWith(
      `plan-end-retry:${STUDENT}:cs_older`,
      "plan-end-retry",
      expect.anything()
    );
  });
});

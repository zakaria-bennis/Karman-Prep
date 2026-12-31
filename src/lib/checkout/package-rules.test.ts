import { beforeEach, describe, expect, it, vi } from "vitest";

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
const hours = vi.hoisted(() => ({ toUse: vi.fn() }));
vi.mock("./private-hours", () => ({ hoursToUse: hours.toUse }));

import {
  alertCohortOverPrivate,
  endClaimedPlan,
  endReplacedPlans,
  endedLine,
  packageSaleEndsFor,
  paidInTime,
} from "./package-rules";
import { PAID, STUDENT, m, pro, resetFake } from "./package-rules.fake";

beforeEach(resetFake);

describe("a paid package ends the renewing plan", () => {
  it("cancels a Pro plan that started before the purchase, at once, with Stripe's default (no refund)", async () => {
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    const [id, params] = m.cancel.mock.calls[0];
    expect(id).toBe("sub_pro");
    expect(params).not.toHaveProperty("prorate");
    expect(params).not.toHaveProperty("invoice_now");
    expect(m.updates).toEqual([{ id: "sub_pro", status: "canceled" }]);
    // the receipt page says so, now that it is true
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description: expect.stringContaining("Pro plan has ended"),
    });
  });

  it("HIGH 1: an old paid checkout reopened later never cancels a Pro plan bought after it", async () => {
    // December: Private, Pro cancelled
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    // April: a new Pro; the old /checkout/pay link is reopened, or the webhook is resent
    m.subs = [pro("sub_new")];
    m.stripeSubs.sub_new = { status: "active", created: 5000 };
    m.cancel.mockClear();
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("HIGH 1: even before it ever ran, a plan that started after the payment is left alone", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 2000 };
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid:user_1",
      "package-plan-left",
      expect.anything()
    );
  });

  it("HIGH 1: does nothing when the package's grant is revoked, or its payment refunded or disputed", async () => {
    m.grants[0].revoked_at = "2026-12-03T00:00:00Z";
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    m.grants[0].revoked_at = null;
    for (const charge of [
      { refunded: true, amount_refunded: 149500, disputed: false },
      { refunded: false, amount_refunded: 100, disputed: false },
      { refunded: false, amount_refunded: 0, disputed: true },
    ]) {
      m.charge = charge;
      expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    }
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("HIGH 2: keeps Pro when the package does not count on the account, and tells the founder", async () => {
    m.planIds = ["pro"]; // the grant is written but does not count
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-no-access:cs_paid:user_1",
      "package-no-access",
      expect.objectContaining({ subject: expect.stringContaining("Pro kept") })
    );
  });

  // founder, 2026-12-17: its hours never end with the SAT, so a late package is an ordinary one
  it.each([
    ["on the SAT day itself", "2027-03-06T08:00:00Z"],
    ["after the SAT has passed", "2027-03-10T15:00:00Z"],
  ])(
    "a bank payment that lands %s ends Pro like any package: never paid twice",
    async (_, when) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(when));
      try {
        m.users[0].sat_test_date = "2027-03-06";
        m.charge = { ...m.charge, created: Date.parse("2027-03-03T15:00:00Z") / 1000 };
        expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
        expect(m.alert).not.toHaveBeenCalledWith(
          "package-no-access:cs_paid:user_1",
          expect.anything(),
          expect.anything()
        );
      } finally {
        vi.useRealTimers();
      }
    }
  );

  it("MEDIUM 5: a subscription Stripe does not know is marked ended, with no retry loop", async () => {
    m.subs = [pro("sub_unknown")];
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.updates).toEqual([{ id: "sub_unknown", status: "canceled" }]);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("counts a cancel the payment page and the webhook raced for as done, with no alert", async () => {
    m.cancel.mockImplementation(async (id: string) => {
      m.stripeSubs[id] = { ...m.stripeSubs[id]!, status: "canceled" };
      throw new Error("Synthetic: already cancelled");
    });
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("cancels a past due, unpaid or not-yet-paid plan too", async () => {
    for (const status of ["past_due", "unpaid", "incomplete"]) {
      m.events = [];
      m.subs = [pro("sub_x", status)];
      m.stripeSubs.sub_x = { status, created: 500 };
      expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    }
  });

  it("throws when Stripe refuses, recording nothing and leaving the email to the last try", async () => {
    m.cancel.mockRejectedValue(new Error("Synthetic Stripe failure"));
    await expect(endReplacedPlans(STUDENT, PAID)).rejects.toThrow("Synthetic Stripe failure");
    expect(m.alert).not.toHaveBeenCalled();
    expect(m.updates).toEqual([]);
    expect(m.events).toEqual([]);
  });

  it("leaves a tutor plan alone", async () => {
    m.subs = [
      {
        user_id: STUDENT,
        stripe_subscription_id: "sub_t",
        plan_id: "tutor-affiliate",
        status: "active",
      },
    ];
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("words the line for whoever paid", () => {
    expect(endedLine(["Pro"])).toBe(
      "Your Pro plan has ended, so you won't be billed for it again. Private includes everything in it."
    );
    expect(endedLine(["Pro"], "Ava")).toMatch(/^Ava's Pro plan has ended/);
    expect(endedLine([])).toBeNull();
  });
});

describe("MEDIUM C: a plan is judged against when the package was paid", () => {
  it("cancels a Pro started after the checkout opened but before it was paid", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 2000 }; // checkout 1000, Pro 2000
    m.charge = { ...m.charge, created: 3000 }; // paid 3000
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledWith("sub_pro", expect.anything());
  });

  it("leaves a Pro started after the payment running, tells the founder, and still records the run", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 4000 };
    m.charge = { ...m.charge, created: 3000 };
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid:user_1",
      "package-plan-left",
      expect.objectContaining({
        lines: expect.arrayContaining([expect.stringContaining("sub_pro")]),
      })
    );
    expect(m.events).toEqual([expect.objectContaining({ external_event_id: "cs_paid:user_1" })]);
  });

  it("LOW 4: reads every page of a customer's plans, not the first 20", async () => {
    m.subs = [];
    m.stripeSubs = { sub_late: { status: "active", created: 500 } };
    m.listed = [
      ...Array.from({ length: 30 }, (_, i) => ({
        id: `sub_old_${i}`,
        status: "canceled",
        created: 100,
        metadata: { userId: STUDENT, planId: "pro" },
      })),
      {
        id: "sub_late",
        status: "active",
        created: 500,
        metadata: { userId: STUDENT, planId: "pro" },
      },
    ];
    expect(await endReplacedPlans(STUDENT, { ...PAID, customer: "cus_1" })).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledWith("sub_late", expect.anything());
  });

  it("finds and cancels a Pro that Stripe has but our records do not yet", async () => {
    m.subs = [];
    m.stripeSubs = { sub_stripe_only: { status: "active", created: 500 } };
    m.listed = [
      {
        id: "sub_stripe_only",
        status: "active",
        created: 500,
        metadata: { userId: STUDENT, planId: "pro" },
      },
      // another student's plan on the same parent's customer is not touched
      {
        id: "sub_other",
        status: "active",
        created: 500,
        metadata: { userId: "user_2", planId: "pro" },
      },
    ];
    expect(await endReplacedPlans(STUDENT, { ...PAID, customer: "cus_1" })).toEqual(["Pro"]);
    expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_1" }));
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(m.cancel).toHaveBeenCalledWith("sub_stripe_only", expect.anything());
  });

  it("is done quietly only when there is truly no plan, in our records or in Stripe", async () => {
    m.subs = [];
    expect(await endReplacedPlans(STUDENT, { ...PAID, customer: "cus_1" })).toEqual([]);
    expect(m.alert).not.toHaveBeenCalled();
    expect(m.events).toEqual([expect.objectContaining({ external_event_id: "cs_paid:user_1" })]);
  });
});

describe("LOW G: the receipt line names the student when a parent paid", () => {
  it("says the student's name to a parent, and Your to the student", async () => {
    expect(await endReplacedPlans(STUDENT, { ...PAID, buyerId: "user_parent" })).toEqual(["Pro"]);
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description: expect.stringMatching(/^Private 10\. Ava's Pro plan has ended/),
    });
  });
  it("says Your when the student paid", async () => {
    await endReplacedPlans(STUDENT, { ...PAID, buyerId: STUDENT });
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description: expect.stringMatching(/^Private 10\. Your Pro plan has ended/),
    });
  });
});

describe("HIGH 2: a package is sold only until the SAT day starts, in Central", () => {
  it("has no end with no SAT date, and ends at midnight Central as the SAT day starts", async () => {
    expect(await packageSaleEndsFor(STUDENT)).toBeNull();
    m.users[0].sat_test_date = "2027-03-06";
    expect((await packageSaleEndsFor(STUDENT))?.toISOString()).toBe("2027-03-06T06:00:00.000Z");
  });

  it("counts a payment in time through 23:30 Central the day before, not from 00:30 on the day", async () => {
    m.users[0].sat_test_date = "2027-03-06";
    const ends = await packageSaleEndsFor(STUDENT);
    expect(paidInTime(ends, new Date("2027-03-05T18:00:00Z"))).toBe(true); // the day before, noon
    expect(paidInTime(ends, new Date("2027-03-06T05:30:00Z"))).toBe(true); // Mar 5, 23:30 CST
    expect(paidInTime(ends, new Date("2027-03-06T06:30:00Z"))).toBe(false); // Mar 6, 00:30 CST
    expect(paidInTime(null, new Date("2030-01-01T00:00:00Z"))).toBe(true); // no SAT date
  });
});

describe("a guest Pro claimed by a student who already holds Private", () => {
  const CLAIMED = { stripe_subscription_id: "sub_guest", plan_id: "pro" };
  it("cancels it when it started before the Private payment", async () => {
    m.stripeSubs = { sub_guest: { status: "active", created: 500 } };
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledWith("sub_guest", expect.anything());
  });
  it("leaves it running and tells the founder when it started after", async () => {
    m.stripeSubs = { sub_guest: { status: "active", created: 5000 } };
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid:sub_guest",
      "package-plan-left",
      expect.anything()
    );
  });
  it("does nothing without a standing package that counts, or once it was refunded", async () => {
    m.stripeSubs = { sub_guest: { status: "active", created: 500 } };
    m.planIds = ["pro"];
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    m.planIds = ["private-10", "pro"];
    m.charge = { refunded: true, amount_refunded: 149500, disputed: false };
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    m.charge = { refunded: false, amount_refunded: 0, disputed: false };
    m.grants = [];
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });
});

describe("the Cohort paid for by a student with Private hours to use", () => {
  it("tells the founder once per payment, and cancels nothing", async () => {
    hours.toUse.mockResolvedValue({ total: 4.5, booked: 1 });
    await alertCohortOverPrivate(STUDENT, "cs_cohort");
    expect(m.alert).toHaveBeenCalledWith(
      "cohort-over-private:cs_cohort",
      "cohort-over-private",
      expect.objectContaining({
        lines: expect.arrayContaining([expect.stringContaining("4.5 Private hours still to use")]),
      })
    );
    expect(m.cancel).not.toHaveBeenCalled();
  });
  it("when the hours cannot be checked, the founder is told to check by hand", async () => {
    hours.toUse.mockRejectedValue(new Error("Synthetic"));
    await expect(alertCohortOverPrivate(STUDENT, "cs_cohort")).rejects.toThrow("Synthetic");
    expect(m.alert).toHaveBeenCalledWith(
      "cohort-over-private-check:cs_cohort",
      "cohort-over-private",
      expect.anything()
    );
  });
  it("says nothing of a package whose hours are all used", async () => {
    m.planIds = ["cohort", "private-10"];
    hours.toUse.mockResolvedValue(null);
    await alertCohortOverPrivate(STUDENT, "cs_cohort");
    expect(m.alert).not.toHaveBeenCalled();
  });
});

describe("one payment for two students", () => {
  const second = () => {
    m.subs = [pro(), { ...pro("sub_two"), user_id: "user_2" }];
    m.stripeSubs.sub_two = { status: "active", created: 500 };
    m.grants = [...m.grants, { ...m.grants[0], user_id: "user_2" }];
  };

  it("ends each one's plan, once", async () => {
    second();
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(await endReplacedPlans("user_2", PAID)).toEqual(["Pro"]);
    expect(m.cancel.mock.calls.map(([id]) => id)).toEqual(["sub_pro", "sub_two"]);
    expect(await endReplacedPlans("user_2", PAID)).toEqual([]);
    expect(m.cancel).toHaveBeenCalledTimes(2);
  });

  it("a record that names the checkout alone still counts as done", async () => {
    m.events.push({ source: "package-plan-end", external_event_id: PAID.id });
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });
});

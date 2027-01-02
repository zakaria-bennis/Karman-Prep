// A Cohort seat ends a running Pro plan exactly as a Private package does (billing test,
// 2026-12-17): offer.ts says the Cohort includes "Everything in Pro", so billing both is double
// billing. Same code path, same guards, same founder alerts; and the checkout says so before paying.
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

import {
  endPlanOrAlert,
  endKeptPlans,
  endPlansForSeat,
  endReplacedPlans,
  endedLine,
  endsOnPaymentLine,
  replacesRenewing,
  retryWait,
} from "./package-rules";
import { STUDENT, m, pro, resetFake } from "./package-rules.fake";
import { NEXT_PROGRAMS } from "@/lib/marketing/offer";

const SEAT = { id: "cs_seat", created: 1000, planId: "cohort", paymentIntent: "pi_1" };

beforeEach(() => {
  resetFake();
  m.grants = [
    {
      user_id: STUDENT,
      plan_id: "cohort",
      source: "purchase",
      source_ref: "cs_seat",
      revoked_at: null,
    },
  ];
  m.planIds = ["cohort", "pro"];
});

describe("a paid Cohort seat ends the renewing plan", () => {
  it("cancels a Pro plan that started before the seat was paid, at once, with no refund", async () => {
    expect(await endReplacedPlans(STUDENT, SEAT)).toEqual(["Pro"]);
    const [id, params] = m.cancel.mock.calls[0];
    expect(id).toBe("sub_pro");
    expect(params).toEqual({
      cancellation_details: { comment: "Replaced by the Cohort (checkout cs_seat)" },
    });
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description:
        "9-week Cohort. Your Pro plan has ended, so it isn't billed again. The Cohort includes everything in it.",
    });
  });

  it("keeps the deposit's own receipt words, then says the plan ended", async () => {
    m.piDescription = "9-week Cohort, deposit";
    expect(await endReplacedPlans(STUDENT, SEAT)).toEqual(["Pro"]);
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description:
        "9-week Cohort, deposit. Your Pro plan has ended, so it isn't billed again. The Cohort includes everything in it.",
    });
  });

  it("runs once per seat, as a package's does", async () => {
    await endReplacedPlans(STUDENT, SEAT);
    m.cancel.mockClear();
    expect(await endReplacedPlans(STUDENT, SEAT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("keeps Pro while the seat gives no access yet, and tells the founder in the Cohort's name", async () => {
    m.planIds = ["pro"];
    expect(await endReplacedPlans(STUDENT, SEAT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.objectContaining({
        subject: "The Cohort bought, but it gives no access yet: Pro kept",
      })
    );
  });

  it("ends the kept plan once the seat counts", async () => {
    m.planIds = ["pro"];
    await endReplacedPlans(STUDENT, SEAT);
    m.planIds = ["cohort", "pro"];
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
  });

  it("leaves a plan alone for anything that does not include Pro", async () => {
    expect(await endReplacedPlans(STUDENT, { ...SEAT, planId: "practice" })).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.events).toEqual([]);
  });

  it("knows which purchases replace a renewing plan", () => {
    expect(["cohort", "private-10", "private-20"].every(replacesRenewing)).toBe(true);
    expect(["practice", "pro", "free", "school", "tutor-affiliate"].some(replacesRenewing)).toBe(
      false
    );
  });
});

describe("a seat held with the deposit, not open yet (founder, 2026-12-28)", () => {
  const AT = "2027-02-15T06:00:00.000Z";
  beforeEach(() => {
    m.planIds = ["pro"];
    m.cohortOpens = { at: AT };
    m.deposits = [
      { checkout_session_id: "cs_seat", program_id: "p", paid_at: "2026-12-29T00:00:00.000Z" },
    ];
  });

  it("keeps Pro on until the seat opens, and tells the founder of no problem", async () => {
    expect(await endReplacedPlans(STUDENT, SEAT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
    expect(m.update).toHaveBeenCalledWith(
      "sub_pro",
      expect.objectContaining({ cancel_at: Date.parse(AT) / 1000, proration_behavior: "none" })
    );
  });

  it("keeps the moment the seat opened before the plan is ended", async () => {
    m.cohortOpens = undefined;
    m.planIds = ["cohort", "pro"];
    m.deposits[0].program_id = NEXT_PROGRAMS[0].id;
    m.cancel.mockImplementationOnce(async (id: string) => {
      expect(m.deposits[0].opens_at).toBe(AT);
      return { id, status: "canceled" };
    });
    await endReplacedPlans(STUDENT, SEAT);
    expect(m.cancel).toHaveBeenCalledTimes(1);
  });

  it("ends a plan still running once the seat is open, one bought since included", async () => {
    await endReplacedPlans(STUDENT, SEAT);
    m.subs.push(pro("sub_later"));
    m.stripeSubs.sub_later = {
      status: "active",
      created: 2000,
      metadata: { ends_with_cohort: "cs_seat" },
    };
    m.cohortOpens = undefined;
    m.planIds = ["cohort", "pro"];
    await endKeptPlans(STUDENT);
    expect(m.cancel.mock.calls.map(([id]) => id).sort()).toEqual(["sub_later", "sub_pro"]);
  });
});

describe("a reserved seat claimed by an account that pays for Pro", () => {
  it("ends the plan with the seat's own checkout", async () => {
    await endPlansForSeat(STUDENT, "cs_seat");
    expect(m.sessionRetrieve).toHaveBeenCalledWith("cs_seat");
    expect(m.cancel).toHaveBeenCalledTimes(1);
  });

  it("does nothing for a seat with no checkout, and never throws into the claim", async () => {
    await endPlansForSeat(STUDENT, null);
    await endPlansForSeat(STUDENT, "reservation:abc");
    m.sessionRetrieve.mockRejectedValueOnce(new Error("Synthetic Stripe failure"));
    await expect(endPlansForSeat(STUDENT, "cs_seat")).resolves.toBeUndefined();
    expect(m.cancel).not.toHaveBeenCalled();
  });
});

describe("said before paying", () => {
  it("tells the student the running plan ends once the seat is paid", async () => {
    expect(await endsOnPaymentLine(STUDENT, "cohort")).toBe(
      "Your Pro plan ends once this is paid, so it isn't billed again. The Cohort includes everything in it. Any time left on it isn't refunded."
    );
  });

  it("tells a student that the plan is the one their parent pays for", async () => {
    m.subs = [{ ...pro(), stripe_customer_id: "cus_parent" }];
    m.payer = "user_parent";
    expect(await endsOnPaymentLine(STUDENT, "cohort")).toBe(
      "The Pro plan your parent pays for ends once this is paid, so it isn't billed again. The Cohort includes everything in it. Any time left on it isn't refunded."
    );
    m.payer = STUDENT;
  });

  it("names Pro once when an old Practice subscription bills beside it", async () => {
    m.subs = [pro(), { ...pro("sub_practice"), plan_id: "practice" }];
    expect(await endsOnPaymentLine(STUDENT, "cohort")).toBe(
      "Your Pro plan ends once this is paid, so it isn't billed again. The Cohort includes everything in it. Any time left on it isn't refunded."
    );
  });

  it("names the student to a parent, and Private for a package", async () => {
    expect(await endsOnPaymentLine(STUDENT, "private-20", "Ava")).toBe(
      "Ava's Pro plan ends once this is paid, so it isn't billed again. Private includes everything in it. Any time left on it isn't refunded."
    );
  });

  it("says when a parent's reserved seat ends it: once the student opens their own link", async () => {
    expect(await endsOnPaymentLine(STUDENT, "cohort", "Ava", "when Ava opens their own link")).toBe(
      "Ava's Pro plan ends when Ava opens their own link, so it isn't billed again. The Cohort includes everything in it. Any time left on it isn't refunded."
    );
  });

  it("says nothing with no plan billing, or for a plan that ends nothing", async () => {
    m.subs = [pro("sub_old", "canceled")];
    expect(await endsOnPaymentLine(STUDENT, "cohort")).toBeNull();
    m.subs = [pro()];
    expect(await endsOnPaymentLine(STUDENT, "practice")).toBeNull();
  });

  it("the paid screen's line names what was bought", () => {
    expect(endedLine(["Practice"], null, "cohort")).toBe(
      "Your Practice plan has ended, so it isn't billed again. The Cohort includes everything in it."
    );
  });
});

describe("a plan that will not end (review of PR 406, 2026-12-17)", () => {
  it("tells the founder once and does not throw, so the payment's other steps go on", async () => {
    // Stripe cannot be read at all: endReplacedPlans throws
    m.retrieve.mockRejectedValue(new Error("Synthetic Stripe outage"));
    await expect(endPlanOrAlert(STUDENT, SEAT)).resolves.toBeUndefined();
    expect(m.alert).toHaveBeenCalledWith(
      "end-plan-failed:cs_seat",
      "end-plan-failed",
      expect.objectContaining({
        subject: "The Cohort paid, but the student's Pro plan did not end",
      })
    );
  });

  it("tries a short Stripe error again before telling anyone, and ends the plan", async () => {
    retryWait.ms = () => 0;
    m.subs = [pro()];
    const busy = Object.assign(new Error("Synthetic connection drop"), {
      type: "StripeConnectionError",
    });
    const real = m.retrieve.getMockImplementation();
    m.retrieve.mockRejectedValueOnce(busy).mockRejectedValueOnce(busy);
    if (real) m.retrieve.mockImplementation(real);
    await endPlanOrAlert(STUDENT, SEAT);
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("a cancel Stripe refuses once and then makes sends no email at all", async () => {
    retryWait.ms = () => 0;
    m.subs = [pro()];
    const busy = Object.assign(new Error("Synthetic 503"), { statusCode: 503 });
    m.cancel.mockRejectedValueOnce(busy);
    await endPlanOrAlert(STUDENT, SEAT);
    expect(m.cancel).toHaveBeenCalledTimes(2);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("after three short errors, or at once for any other error, the founder is told", async () => {
    retryWait.ms = () => 0;
    const busy = Object.assign(new Error("Synthetic 503"), { statusCode: 503 });
    m.retrieve.mockRejectedValue(busy);
    await endPlanOrAlert(STUDENT, SEAT);
    expect(m.retrieve).toHaveBeenCalledTimes(3);
    expect(m.alert).toHaveBeenCalledTimes(1);
    m.retrieve.mockClear();
    m.alert.mockClear();
    m.retrieve.mockRejectedValue(new Error("No such subscription"));
    await endPlanOrAlert(STUDENT, SEAT);
    expect(m.retrieve).toHaveBeenCalledTimes(1);
    expect(m.alert).toHaveBeenCalledTimes(1);
  });
});

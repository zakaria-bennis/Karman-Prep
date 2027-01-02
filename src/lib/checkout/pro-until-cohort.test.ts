// A Pro plan beside a Cohort seat held with the deposit (founder, 2026-12-28): it goes on until the seat
// opens and ends there, so nobody is without Pro and nobody pays for both.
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
vi.mock("./cohort-now", () => ({
  seatToClaim: async () => null,
  holdsCohort: vi.fn(),
  holdsCohortCached: vi.fn(),
}));

import { givenProLine, proBesideSeatLine, seatOpensLine } from "./deposit-line";
import { freeProOf, seatEndsYear, sweepDeposits, syncProWithCohort } from "./pro-until-cohort";
import { STUDENT, m, pro, resetFake } from "./package-rules.fake";
import { NEXT_PROGRAMS } from "@/lib/marketing/offer";

const AT = "2027-02-15T06:00:00.000Z";
const S = Date.parse(AT) / 1000;
const PAID_AT = "2026-12-29T00:00:00.000Z";
const MARK = { ends_with_cohort: "cs_seat" };
const [MAY] = NEXT_PROGRAMS;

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
  m.deposits = [
    {
      checkout_session_id: "cs_seat",
      program_id: MAY.id,
      paid_at: PAID_AT,
      paid_in_full_at: null,
    },
  ];
  m.planIds = ["pro"];
  m.cohortOpens = { at: AT };
});

describe("keeping a Pro plan in step with the seat", () => {
  it("sets its end to the opening, with no credit, once", async () => {
    await syncProWithCohort(STUDENT);
    expect(m.update).toHaveBeenCalledWith("sub_pro", {
      cancel_at: S,
      proration_behavior: "none",
      metadata: MARK,
    });
    await syncProWithCohort(STUDENT);
    expect(m.update).toHaveBeenCalledTimes(1);
    expect(m.retrieve).toHaveBeenCalledTimes(1);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("does the same for a trial", async () => {
    m.subs = [pro("sub_pro", "trialing")];
    m.stripeSubs.sub_pro = { status: "trialing", created: 500 };
    await syncProWithCohort(STUDENT);
    expect(m.stripeSubs.sub_pro?.cancel_at).toBe(S);
  });

  it("moves the end when the class moves", async () => {
    await syncProWithCohort(STUDENT);
    m.cohortOpens = { at: "2027-03-22T05:00:00.000Z" };
    await syncProWithCohort(STUDENT);
    expect(m.stripeSubs.sub_pro?.cancel_at).toBe(Date.parse("2027-03-22T05:00:00.000Z") / 1000);
  });

  it("lets it renew again when the class has no day, or the deposit was given back", async () => {
    await syncProWithCohort(STUDENT);
    m.cohortOpens = { at: null };
    await syncProWithCohort(STUDENT);
    expect(m.stripeSubs.sub_pro?.cancel_at).toBeNull();
    m.cohortOpens = { at: AT };
    await syncProWithCohort(STUDENT);
    m.cohortOpens = undefined;
    m.grants[0].revoked_at = PAID_AT;
    await freeProOf("cs_seat");
    expect(m.stripeSubs.sub_pro?.cancel_at).toBeNull();
  });

  it("leaves a plan its payer already set to end", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 500, cancel_at_period_end: true };
    await syncProWithCohort(STUDENT);
    m.stripeSubs.sub_pro = { status: "active", created: 500, cancel_at: 5 };
    await syncProWithCohort(STUDENT);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("leaves a 12-month plan bought after the deposit, and ends one bought before", async () => {
    m.subs = [{ ...pro(), billing_term: "year" }];
    m.stripeSubs.sub_pro = { status: "active", created: Date.parse(PAID_AT) / 1000 + 5 };
    await syncProWithCohort(STUDENT);
    expect(m.update).not.toHaveBeenCalled();
    m.stripeSubs.sub_pro = { status: "active", created: 500 };
    await syncProWithCohort(STUDENT);
    expect(m.update).toHaveBeenCalledTimes(1);
  });

  it("does nothing for a seat that is open, or one not on these terms", async () => {
    m.planIds = ["cohort", "pro"];
    m.cohortOpens = undefined;
    await syncProWithCohort(STUDENT);
    m.deposits = [];
    m.planIds = ["pro"];
    await syncProWithCohort(STUDENT);
    expect(m.retrieve).not.toHaveBeenCalled();
  });

  it("keeps the opening moment, after the plan's end is set", async () => {
    m.update.mockRejectedValueOnce(new Error("Synthetic Stripe failure"));
    await syncProWithCohort(STUDENT);
    expect(m.deposits[0].opens_at).toBeUndefined();
    await syncProWithCohort(STUDENT);
    expect(m.deposits[0].opens_at).toBe(AT);
    // a student with no plan to end, too
    m.subs = [];
    m.deposits[0].opens_at = null;
    await syncProWithCohort(STUDENT);
    expect(m.deposits[0].opens_at).toBe(AT);
  });

  it("never throws: the founder hears when an end could not be set", async () => {
    m.update.mockRejectedValueOnce(new Error("Synthetic Stripe failure"));
    await expect(syncProWithCohort(STUDENT)).resolves.toBeUndefined();
    expect(m.alert).toHaveBeenCalledTimes(1);
  });

  it("looks at every recent deposit's student each day", async () => {
    expect(await sweepDeposits(new Date("2027-01-10T00:00:00.000Z"))).toBe(1);
    expect(m.stripeSubs.sub_pro?.cancel_at).toBe(S);
    expect(await sweepDeposits(new Date("2028-01-10T00:00:00.000Z"))).toBe(0);
  });
});

describe("said before paying", () => {
  const now = new Date(PAID_AT);

  it("a deposit names the day Pro opens, and keeps a plan until then", async () => {
    const day = "Everything in Pro opens on February 15, two weeks before the first class.";
    expect(
      await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT, now })
    ).toBe(
      `${day} Pay in full and it opens one month before. The deposit is refunded in full if you cancel before the first class. Your Pro plan stays on until the Cohort opens and ends that day. It's billed as usual until then, including when a free trial ends. The last payment before then covers only the days left. Time already paid for after that day isn't refunded.`
    );
    m.subs = [];
    expect(
      await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT, now })
    ).toBe(
      `${day} Pay in full and it opens one month before. The deposit is refunded in full if you cancel before the first class.`
    );
  });

  it("a parent hears the same conditional words whatever the student's plans", async () => {
    m.subs = [];
    const line = await seatOpensLine({
      full: false,
      startDay: null,
      student: null,
      name: "Ava",
      unsure: true,
      now,
    });
    expect(line).toBe(
      "Everything in Pro opens two weeks before the first class. Pay in full and it opens one month before. The deposit is refunded in full if you cancel before the first class. If Ava already has a Pro plan, it stays on until the Cohort opens and ends that day. It's billed as usual until then, including when a free trial ends. The last payment before then covers only the days left. Time already paid for after that day isn't refunded. All this counts once Ava opens the seat's link. Until then the plan goes on and is billed as usual."
    );
  });

  it("says nothing of a wait once the class starts within two weeks", async () => {
    const late = new Date("2027-02-20T12:00:00.000Z");
    expect(
      await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT, now: late })
    ).toBeNull();
  });

  it("paid in full names the day a month before, and keeps a plan until then", async () => {
    expect(
      await seatOpensLine({ full: true, startDay: MAY.startDate, student: STUDENT, now })
    ).toBe(
      "Everything in Pro opens on February 1, one month before the first class. Your Pro plan stays on until the Cohort opens and ends that day. It's billed as usual until then, including when a free trial ends. The last payment before then covers only the days left. Time already paid for after that day isn't refunded."
    );
  });

  it("a student on the free trial hears that it is billed until the seat opens", async () => {
    m.subs[0].status = "trialing";
    for (const full of [true, false])
      expect(
        await seatOpensLine({ full, startDay: MAY.startDate, student: STUDENT, now })
      ).toContain("billed as usual until then, including when a free trial ends");
  });

  it("inside the last month, paying in full opens it right away", async () => {
    const near = new Date("2027-02-05T12:00:00.000Z");
    expect(
      await seatOpensLine({ full: true, startDay: MAY.startDate, student: null, now: near })
    ).toBeNull();
    expect(
      await seatOpensLine({ full: false, startDay: MAY.startDate, student: null, now: near })
    ).toBe(
      "Everything in Pro opens on February 15, two weeks before the first class. Pay in full and it opens right away. The deposit is refunded in full if you cancel before the first class."
    );
  });

  it("names the 12 months, which are one payment, and the day the seat ends them", async () => {
    m.subs = [{ ...pro(), billing_term: "year" }];
    const line = await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT });
    expect(line).toContain(
      "Your 12-month Pro plan stays on until the Cohort opens and ends that day. Time already paid for after that day isn't refunded."
    );
    expect(line).not.toContain("billed as usual");
    // in its free days the one payment is still ahead: said before the seat is paid (2027-01-01)
    m.subs[0].status = "trialing";
    expect(
      await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT })
    ).toContain("Its one payment is taken when the free trial ends, for the days left");
    // the parent pays for it: the student cannot cancel it, and is sent to them
    Object.assign(m.subs[0], { stripe_customer_id: "cus_parent" });
    m.payer = "user_parent";
    const theirs = await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT });
    expect(theirs).toContain("The unpaid 12-month Pro plan your parent pays for stays on");
    expect(theirs).toContain("To pay nothing for it, ask them to cancel it before");
    m.payer = STUDENT;
    // one canceled already ends before the seat opens: nothing is said of it
    Object.assign(m.subs[0], { cancel_at_period_end: true, current_period_end: PAID_AT });
    expect(
      await seatOpensLine({ full: false, startDay: MAY.startDate, student: STUDENT })
    ).not.toContain("stays on");
    Object.assign(m.subs[0], { cancel_at_period_end: false, status: "active" });
    expect(await seatEndsYear(STUDENT, Date.parse(PAID_AT) - 1)).toBe(AT);
    // begun after the deposit, they run on
    expect(await seatEndsYear(STUDENT, Date.parse(PAID_AT) + 1)).toBeNull();
  });

  it("Pro bought while the seat waits: the day it ends, or that 12 months keep running", async () => {
    expect(await proBesideSeatLine(STUDENT, "month")).toBe(
      "Your Cohort opens on February 15, two weeks before the first class, and it includes everything in Pro. This plan ends that day. The last payment before then covers only the days left. Time already paid for after that day isn't refunded."
    );
    expect(await proBesideSeatLine(STUDENT, "year", "Ava")).toContain(
      "keeps running for its 12 months"
    );
    m.cohortOpens = undefined;
    expect(await proBesideSeatLine(STUDENT, "month")).toBeNull();
  });
});

describe("paying for Pro with Pro from a tutor or a school", () => {
  it("says before paying what is had already and what paying adds, and nothing to anyone else", async () => {
    m.cohortOpens = undefined;
    m.planIds = ["free"];
    expect(await givenProLine(STUDENT)).toBeNull();
    m.planIds = ["practice"];
    expect(await givenProLine(STUDENT)).toMatch(
      /^You already have Pro from your school\. Live workshops, the parent portal/
    );
  });
});

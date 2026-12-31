import { describe, expect, it } from "vitest";
import {
  AFFILIATE_SEAT_LIMIT,
  affiliateAccess,
  affiliateCapabilities,
  generateAffiliateCode,
  mayBuyTutorPlan,
  normalizeAffiliateCode,
  seatSummary,
  tutorGraceEndsAt,
  tutorPlanEndsAt,
} from "./rules";

const NOW = new Date("2026-11-08T12:00:00.000Z");
const sub = (status: string, currentPeriodEnd: string | null = null) => ({
  status,
  currentPeriodEnd,
});

describe("affiliate access", () => {
  it.each(["active", "trialing"])("grants access while the subscription is %s", (status) => {
    expect(affiliateAccess(sub(status), NOW)).toBe("active");
  });

  // due November 8 at noon: Stripe has moved the period on to December 8
  const UNPAID = sub("past_due", "2026-12-08T12:00:00.000Z");
  it("keeps access for three days after a failed payment, and no longer", () => {
    expect(affiliateAccess(UNPAID, new Date("2026-11-11T11:59:00.000Z"))).toBe("active");
    expect(affiliateAccess(UNPAID, new Date("2026-11-11T12:00:00.000Z"))).toBe("lapsed");
    expect(affiliateAccess(sub("past_due"), NOW)).toBe("lapsed");
    expect(affiliateAccess(sub("past_due", "not a date"), NOW)).toBe("lapsed");
    // paid: on again
    expect(affiliateAccess({ ...UNPAID, status: "active" }, new Date("2026-11-20"))).toBe("active");
  });

  it.each([
    ["2027-01-15", "2026-12-18"],
    ["2027-03-31", "2027-03-03"],
    // begun January 31, or January 28: the later one, so nobody gets less than three days
    ["2027-02-28", "2027-02-03"],
    ["2027-03-30", "2027-03-03"],
    ["2028-02-29", "2028-02-03"],
  ])("a month that ends %s and was not paid for stops on %s", (end, stops) => {
    expect(tutorGraceEndsAt({ currentPeriodEnd: `${end}T12:00:00.000Z` })).toBe(
      `${stops}T12:00:00.000Z`
    );
  });

  it.each(["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"])(
    "lapses a %s subscription",
    (status) => {
      expect(affiliateAccess(sub(status, "2026-12-01T00:00:00.000Z"), NOW)).toBe("lapsed");
    }
  );

  it("lapses a tutor with no subscription at all", () => {
    expect(affiliateAccess(null, NOW)).toBe("lapsed");
  });
});

describe("affiliate capabilities", () => {
  it("lets an active tutor do everything", () => {
    expect([...affiliateCapabilities("active")].sort()).toEqual(
      ["assign", "regenerate_code", "remove", "view_progress", "view_roster"].sort()
    );
  });

  it("leaves a lapsed tutor with the roster and removal only", () => {
    expect([...affiliateCapabilities("lapsed")].sort()).toEqual(["remove", "view_roster"]);
  });
});

describe("affiliate codes", () => {
  it("normalizes case, spaces and a missing dash", () => {
    expect(normalizeAffiliateCode(" abcd efgh ")).toBe("ABCD-EFGH");
    expect(normalizeAffiliateCode("abcdefgh")).toBe("ABCD-EFGH");
    expect(normalizeAffiliateCode("ab-cd-ef-gh")).toBe("ABCD-EFGH");
  });

  it("rejects ambiguous letters, wrong lengths and junk", () => {
    expect(normalizeAffiliateCode("ABCD-EFG0")).toBeNull();
    expect(normalizeAffiliateCode("ABCD-EFGI")).toBeNull();
    expect(normalizeAffiliateCode("ABCD-EFG")).toBeNull();
    expect(normalizeAffiliateCode("ABCD-EFGHJ")).toBeNull();
    expect(normalizeAffiliateCode("<script>")).toBeNull();
    expect(normalizeAffiliateCode("")).toBeNull();
  });

  it("generates codes in the stored format from the given random bytes", () => {
    const code = generateAffiliateCode(() => new Uint8Array([0, 1, 2, 3, 4, 5, 6, 31]));
    expect(code).toBe("ABCD-EFG9");
    expect(normalizeAffiliateCode(code)).toBe(code);
  });

  it("only produces valid codes for any byte values", () => {
    for (let seed = 0; seed < 256; seed += 1) {
      const code = generateAffiliateCode(() =>
        Uint8Array.from({ length: 8 }, (_, i) => (seed * 7 + i * 31) % 256)
      );
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    }
  });
});

describe("seat summary", () => {
  it("caps every tutor at the 40 seats the tutors page promises", () => {
    expect(AFFILIATE_SEAT_LIMIT).toBe(40);
    expect(seatSummary(12, 50)).toEqual({ used: 12, limit: 50, remaining: 38, full: false });
    expect(seatSummary(50, 50)).toEqual({ used: 50, limit: 50, remaining: 0, full: true });
  });

  it("never reports negative remaining seats", () => {
    expect(seatSummary(52, 50)).toEqual({ used: 52, limit: 50, remaining: 0, full: true });
  });
});

describe("who may buy the tutor plan", () => {
  it("is a new account, a plain student record, or a tutor coming back", () => {
    expect(mayBuyTutorPlan(null, [])).toBe(true);
    expect(mayBuyTutorPlan("student", [])).toBe(true);
    expect(mayBuyTutorPlan("affiliate_tutor", [])).toBe(true);
  });

  it.each(["parent", "tutor", "admin", "teacher"])("is never a %s account", (role) => {
    expect(mayBuyTutorPlan(role, [])).toBe(false);
  });

  it("is not a student who holds a plan of their own", () => {
    expect(mayBuyTutorPlan("student", [{ kind: "subscription", planId: "practice" }])).toBe(false);
    expect(mayBuyTutorPlan("student", [{ kind: "purchase", planId: "cohort" }])).toBe(false);
    expect(mayBuyTutorPlan("student", [{ kind: "tutor-affiliate", planId: "practice" }])).toBe(
      false
    );
  });

  it("ignores the testing switch's pick and a tutor plan just paid for", () => {
    expect(mayBuyTutorPlan("student", [{ kind: "tester", planId: "pro" }])).toBe(true);
    expect(mayBuyTutorPlan("student", [{ kind: "subscription", planId: "tutor-affiliate" }])).toBe(
      true
    );
  });
});

describe("a first payment that was refused", () => {
  // the free days were ended when the plan was made: the card had them before
  const repeat = {
    status: "past_due",
    createdAt: "2026-12-29T10:00:05.000Z",
    trialEnd: "2026-12-29T10:00:02.000Z",
  };

  it("has no grace days when the card already had its free ones", () => {
    const plan = { ...repeat, currentPeriodEnd: "2027-01-29T10:00:02.000Z" };
    expect(affiliateAccess(plan, new Date("2026-12-29T10:01:00.000Z"))).toBe("lapsed");
    expect(tutorGraceEndsAt(plan)).toBeNull();
    // and at the end of a month, where the start is counted back less exactly
    const late = {
      status: "past_due",
      createdAt: "2027-01-29T10:00:05.000Z",
      trialEnd: "2027-01-29T10:00:02.000Z",
      currentPeriodEnd: "2027-02-28T10:00:02.000Z",
    };
    expect(affiliateAccess(late, new Date("2027-01-30T10:00:00.000Z"))).toBe("lapsed");
  });

  it("keeps them for that plan's later months, and after a full two weeks", () => {
    const later = { ...repeat, currentPeriodEnd: "2027-02-28T10:00:02.000Z" };
    expect(affiliateAccess(later, new Date("2027-01-30T10:00:00.000Z"))).toBe("active");
    const full = {
      status: "past_due",
      createdAt: "2026-12-29T10:00:00.000Z",
      trialEnd: "2027-01-12T10:00:00.000Z",
      currentPeriodEnd: "2027-02-12T10:00:00.000Z",
    };
    expect(affiliateAccess(full, new Date("2027-01-13T10:00:00.000Z"))).toBe("active");
  });
});

describe("a canceled plan's last day", () => {
  const end = "2027-01-15T12:00:00.000Z";
  it("is the end of the period, or the day Stripe was given; a plan that renews has none", () => {
    expect(tutorPlanEndsAt({ currentPeriodEnd: end })).toBeNull();
    expect(tutorPlanEndsAt({ currentPeriodEnd: end, cancelAtPeriodEnd: false })).toBeNull();
    expect(tutorPlanEndsAt({ currentPeriodEnd: end, cancelAtPeriodEnd: true })).toBe(end);
    const day = "2027-01-10T12:00:00.000Z";
    expect(tutorPlanEndsAt({ currentPeriodEnd: end, cancelAt: day })).toBe(day);
  });
});

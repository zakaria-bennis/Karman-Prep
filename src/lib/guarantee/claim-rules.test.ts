import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { GUARANTEE } from "@/lib/marketing/offer";
import { NO_START, UNKNOWN_START } from "./official-start";
import { claimOf, resultOf, viewOf, type FinalReport, type GuaranteeRead } from "./claim-rules";
import { CLAIM_WORDS, freeInstead, outcomesFor, whyFor } from "./claim-words";

const DAY = 86_400_000;
const FIRST = Date.parse("2027-01-04T23:00:00Z");
const at = (day: number) => new Date(FIRST + day * DAY).toISOString();
const SAT = "2027-03-06";

const start = {
  ...NO_START,
  start: { id: "s", score: 1180, source: "report" as const, at: at(-3) },
};
const report: FinalReport = {
  id: "r1",
  total: 1230,
  testDate: SAT,
  sentDay: "2027-03-20",
  fake: false,
};
/** A Cohort student who did everything, after the SAT. */
const cohort = (missed = 0): GuaranteeRead => ({
  counts: {
    plan: "cohort",
    now: Date.parse("2027-03-20T18:00:00Z"),
    firstAt: at(0),
    held: Array.from({ length: 18 }, (_, i) => ({
      startsAt: at(Math.floor(i * 3.4)),
      status: i < missed ? "no_show" : "completed",
    })),
    exams: Array.from({ length: 9 }, (_, w) => ({ at: at(w * 7 + 2) })),
    due: Array.from({ length: 20 }, (_, i) => ({ done: i !== 3 })),
  },
  start,
  purchase: { plan: "cohort", satDay: SAT },
  report,
  claim: null,
});
/** Private 10, one session a week, the last on March 8. */
const privately = (): GuaranteeRead => ({
  ...cohort(),
  counts: {
    ...cohort().counts,
    plan: "private-10",
    now: Date.parse("2027-04-20T18:00:00Z"),
    held: Array.from({ length: 10 }, (_, i) => ({ startsAt: at(i * 7), status: "completed" })),
    until: at(63),
  },
  purchase: { plan: "private-10", satDay: "2027-04-03" },
  report: { ...report, testDate: "2027-04-03", sentDay: "2027-04-17" },
});
const why = (r: GuaranteeRead, over: Partial<FinalReport> = {}) => {
  const c = claimOf(r, { ...r.report!, ...over });
  return c.owed ? c.result : c.why;
};

describe("what a final score comes to", () => {
  it("is offer.ts's three outcomes: +160 from 1180 on the Cohort", () => {
    expect(resultOf("cohort", 1180, 1340)).toBeNull();
    expect(resultOf("cohort", 1180, 1330)).toBe("half");
    expect(resultOf("cohort", 1180, 1260)).toBe("half");
    expect(resultOf("cohort", 1180, 1250)).toBe("full");
    expect(resultOf("private-20", 1180, 1270)).toBe("full");
  });

  it("asks only for a higher score from 1460, and a 1600 always counts", () => {
    expect(resultOf("private-20", 1460, 1460)).toBe("higher");
    expect(resultOf("private-20", 1460, 1470)).toBeNull();
    expect(resultOf("cohort", 1600, 1600)).toBeNull();
  });
});

describe("a claim", () => {
  it("is owed to a Cohort student who did everything and missed the target", () => {
    expect(why(cohort())).toBe("full");
    expect(why(cohort(2))).toBe("full");
    expect(why(cohort(), { total: 1300 })).toBe("half");
  });

  it("is turned back by a requirement plainly missed", () => {
    expect(why(cohort(3))).toBe("work");
    const lazy = cohort();
    expect(
      why({ ...lazy, counts: { ...lazy.counts, due: [{ done: true }, { done: false }] } })
    ).toBe("work");
    const none = cohort();
    expect(why({ ...none, counts: { ...none.counts, exams: [] } })).toBe("work");
  });

  it("leaves one untaken test to the admin, and tells them", () => {
    const r = cohort();
    const one = { ...r, counts: { ...r.counts, exams: r.counts.exams.slice(1) } };
    expect(why(one)).toBe("full");
    expect(viewOf(one).behind).toEqual([
      { key: "tests", state: "warn", say: "1 week with no test" },
    ]);
  });

  it("follows the report: read, real, the right SAT, in time, and under the target", () => {
    expect(why(cohort(), { total: null })).toBe("unread");
    expect(why(cohort(), { fake: true })).toBe("fake");
    expect(why(cohort(), { testDate: "2027-05-01" })).toBe("sat-other");
    expect(why(cohort(), { sentDay: "2027-05-05" })).toBe("full");
    expect(why(cohort(), { sentDay: "2027-05-06" })).toBe("sent-late");
    expect(why(cohort(), { total: 1340 })).toBe("kept");
  });

  it("asks Private for an SAT within 30 days of the last session", () => {
    expect(why(privately())).toBe("full");
    expect(why(privately(), { testDate: "2027-03-06" })).toBe("sat-early");
    expect(why(privately(), { testDate: "2027-05-01" })).toBe("sat-late");
  });

  it("needs a purchase and a start", () => {
    expect(why({ ...cohort(), purchase: null })).toBe("plan");
    expect(why({ ...cohort(), start: NO_START })).toBe("no-start");
  });

  it("goes once; after a refusal, only with another report (G75)", () => {
    const claim = {
      id: "c",
      finalScore: 1230,
      result: "full" as const,
      remedy: null,
      reason: "The name does not match.",
      sentAt: at(70),
      reportId: "r1",
    };
    expect(why({ ...cohort(), claim: { ...claim, status: "submitted" } })).toBe("claimed");
    const refused = { ...cohort(), claim: { ...claim, status: "refused" as const } };
    expect(why(refused)).toBe("answered");
    expect(why(refused, { id: "r2" })).toBe("full");
  });
});

describe("the page", () => {
  it("counts classes out of 16, tests out of nine and practice as a percent", () => {
    const v = viewOf(cohort(1));
    expect(v.gauges).toEqual([
      { key: "classes", count: 16, of: GUARANTEE.minClassesAttended, done: true },
      { key: "tests", count: 9, of: 9, done: true },
      { key: "practice", count: 95, of: 90, done: true },
    ]);
    expect(v).toMatchObject({ start: 1180, target: 1340, satDay: SAT, afterSat: true, why: null });
  });

  it("counts Private's own sessions, and says the last day for the SAT", () => {
    const v = viewOf(privately());
    expect(v.gauges[0]).toEqual({ key: "classes", count: 10, of: 10, done: true });
    expect(v.satBy).toBe("2027-04-07");
    expect(v.satDay).toBeNull();
  });

  it("has nothing to say before anything began, and claims nothing of a start not read", () => {
    const r = cohort();
    const fresh = viewOf({
      ...r,
      counts: { ...r.counts, now: FIRST - DAY, held: [], exams: [], due: [] },
      start: NO_START,
      report: null,
    });
    expect(fresh).toMatchObject({ state: "starting", startState: "none", afterSat: false });
    expect(fresh.behind).toEqual([]);
    expect(viewOf({ ...r, start: UNKNOWN_START }).startState).toBe("unknown");
  });
});

describe("the words", () => {
  it("never say promise, and take the free option from offer.ts", () => {
    const said = JSON.stringify([
      CLAIM_WORDS,
      CLAIM_WORDS.send("cohort"),
      outcomesFor("cohort"),
      outcomesFor("private-20"),
      whyFor("work"),
      whyFor("kept"),
    ]);
    expect(said).not.toMatch(/promis/i);
    expect(outcomesFor("private-20")[1].remedy).toContain("10 free sessions");
    expect(freeInstead("private-10")).toBe("5 free sessions");
  });
});

it("asks for no more care about classes once they are over", () => {
  expect(viewOf(cohort(2)).behind).toEqual([]);
  const r = cohort(2);
  const mid = {
    ...r,
    counts: { ...r.counts, now: FIRST + 30 * DAY, held: r.counts.held.slice(0, 8) },
    report: null,
  };
  expect(viewOf(mid).behind.map((b) => b.say)).toContain("No more classes can be missed");
});

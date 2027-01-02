import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { GUARANTEE } from "@/lib/marketing/offer";
import { NO_START, UNKNOWN_START } from "./official-start";
import {
  claimOf,
  openLines,
  parentStatusOf,
  resultOf,
  statusOf,
  viewOf,
  type FinalReport,
  type GuaranteeRead,
} from "./claim-rules";
import { alertsOf } from "@/app/dashboard/parent/_portal/Guarantee";
import { CLAIM_WORDS, freeInstead, outcomesFor, todoFor, whyFor } from "./claim-words";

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
  sentAt: "2027-03-20T18:00:00Z",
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
  purchase: { plan: "cohort", satDay: SAT, paidSat: SAT },
  eye: [],
  report,
  claim: null,
  answered: [],
  takes: { start: false, final: true },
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
  report: { ...report, testDate: "2027-04-03", sentAt: "2027-04-17T18:00:00Z" },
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

  it("is turned back by one weekly test never made up, for a plain history only", () => {
    const r = cohort();
    const one = { ...r, counts: { ...r.counts, exams: r.counts.exams.slice(1) } };
    expect(why(one)).toBe("work");
    expect(viewOf(one)).toMatchObject({
      state: "lost",
      behind: [{ key: "tests", state: "missed" }],
    });
    const weighed = { ...one, eye: ["moved classes on February 1, 2027"] };
    expect(why(weighed)).toBe("full");
    expect(viewOf(weighed)).toMatchObject({ state: "open", behind: [] });
  });

  it("follows the report: read, real, the right SAT, in time, and under the target", () => {
    expect(why(cohort(), { total: null })).toBe("unread");
    expect(why(cohort(), { fake: true })).toBe("fake");
    const may = { testDate: "2027-05-01", sentAt: "2027-05-15T18:00:00Z" };
    expect(why(cohort(), may)).toBe("sat-other");
    // a test that had not happened when the report was sent
    expect(why(cohort(), { testDate: "2027-05-01" })).toBe("unread");
    // day 60 is over once it is over in every time zone, as for the upload itself
    expect(why(cohort(), { sentAt: "2027-05-06T11:59:00Z" })).toBe("full");
    expect(why(cohort(), { sentAt: "2027-05-06T12:00:00Z" })).toBe("sent-late");
    expect(why(cohort(), { total: 1340 })).toBe("kept");
  });

  it("waits for the SAT the program ends on, also when the seat's own SAT is not on record", () => {
    const early = { testDate: "2026-12-05", sentAt: "2027-01-20T18:00:00Z" };
    const unsure = { ...cohort(), purchase: { plan: "cohort" as const, satDay: SAT } };
    expect(why(cohort(), early)).toBe("sat-other");
    expect(why(unsure, early)).toBe("sat-other");
    // moved to a later class after paying for this SAT: still the founder's to weigh
    const paid = { ...cohort(), purchase: { ...unsure.purchase, paidSat: "2026-12-05" } };
    expect(why(paid, early)).not.toBe("sat-other");
  });

  it("asks Private for an SAT within 30 days of the last session", () => {
    expect(why(privately())).toBe("full");
    expect(why(privately(), { testDate: "2027-03-06" })).toBe("sat-early");
    expect(why(privately(), { testDate: "2027-05-01", sentAt: "2027-05-15T18:00:00Z" })).toBe(
      "sat-late"
    );
  });

  it("needs a purchase and a start", () => {
    expect(why({ ...cohort(), purchase: null })).toBe("plan");
    expect(why({ ...cohort(), start: NO_START })).toBe("no-start");
  });

  it("goes once; after a refusal, only with another report (G75)", () => {
    const claim = {
      id: "c",
      plan: "cohort" as const,
      finalScore: 1230,
      result: "full" as const,
      remedy: null,
      reason: "The name does not match.",
      sentAt: at(70),
      reportId: "r1",
    };
    expect(why({ ...cohort(), claim: { ...claim, status: "submitted" } })).toBe("claimed");
    const refused = {
      ...cohort(),
      claim: { ...claim, status: "refused" as const },
      answered: ["r1", "r0"],
    };
    expect(why(refused)).toBe("answered");
    expect(why(refused, { id: "r2" })).toBe("full");
    // an earlier refusal counts too, not only the latest
    expect(why(refused, { id: "r0" })).toBe("answered");
  });
});

describe("Private, as it stood at the SAT", () => {
  const NOW = Date.parse("2027-05-20T18:00:00Z");
  const with_ = (over: Partial<GuaranteeRead["counts"]>): GuaranteeRead => {
    const r = privately();
    return { ...r, counts: { ...r.counts, now: NOW, ...over } };
  };
  const held = privately().counts.held;

  it("takes no notice of a session added after it, held or missed", () => {
    for (const status of ["completed", "no_show"]) {
      const r = with_({ held: [...held, { startsAt: at(100), status }], until: at(100) });
      expect(why(r)).toBe("full");
      expect(viewOf(r)).toMatchObject({ result: "full", why: null, behind: [] });
    }
  });

  it("still asks for the package's own sessions before the SAT", () => {
    const late = with_({ held: [...held.slice(0, 9), { startsAt: at(100), status: "completed" }] });
    expect(why(late)).toBe("sat-early");
    // the tenth is booked for after it
    expect(why(with_({ held: held.slice(0, 9), until: at(150) }))).toBe("sat-early");
  });

  it("counts no test weeks while the scores are awaited, with hours never booked", () => {
    const done = with_({ held: held.slice(0, 9), until: null });
    const r = {
      ...done,
      purchase: { plan: "private-10" as const, satDay: "2027-03-27" },
      report: { ...done.report!, testDate: "2027-03-27" },
    };
    expect(why(r)).toBe("full");
    // before the report is in, by the SAT on the account
    const v = viewOf({ ...r, report: null });
    expect(v).toMatchObject({ state: "done", behind: [], afterSat: true });
    // a week with no test before the last session still counts
    expect(why(with_({ held, until: null, exams: r.counts.exams.slice(1) }))).toBe("work");
  });

  it("leaves out homework that came due after it", () => {
    const due = [
      { done: true, day: "2027-03-01" },
      { done: false, day: "2027-04-20" },
    ];
    expect(why(with_({ due }))).toBe("full");
    expect(why(with_({ due: due.map((d) => ({ ...d, day: "2027-03-01" })) }))).toBe("work");
  });

  it("goes on counting while the SAT is ahead, or fell in the middle of the package", () => {
    const r = with_({ held: held.slice(0, 5), until: null, now: FIRST + 40 * DAY });
    const v = viewOf({
      ...r,
      report: null,
      purchase: { plan: "private-10", satDay: "2027-01-20" },
    });
    expect(v.gauges[0].count).toBe(5);
    expect(viewOf({ ...r, report: null }).gauges[0].count).toBe(5);
  });
});

describe("a history that is not plain", () => {
  const moved = (r: GuaranteeRead): GuaranteeRead => ({ ...r, eye: ["moved classes on May 1"] });
  const lazy = (r: GuaranteeRead): GuaranteeRead => ({
    ...r,
    counts: { ...r.counts, exams: [], due: [{ done: false }] },
  });

  it("is never refused on classes, tests, work or which SAT, and Admin is told why", () => {
    expect(claimOf(moved(lazy(cohort(9))), report)).toMatchObject({
      owed: true,
      result: "full",
      eye: ["moved classes on May 1"],
    });
    expect(
      claimOf(moved(cohort()), {
        ...report,
        testDate: "2027-05-01",
        sentAt: "2027-05-15T18:00:00Z",
      })
    ).toMatchObject({
      owed: true,
      eye: ["moved classes on May 1", "their class ends on the SAT of March 6, 2027"],
    });
    expect(why(moved(privately()), { testDate: "2027-03-06" })).toBe("full");
    // what is plain of the report itself still holds
    expect(why(moved(cohort()), { total: 1340 })).toBe("kept");
    expect(why(moved(cohort()), { fake: true })).toBe("fake");
    expect(why(moved(cohort()), { sentAt: "2027-06-06T12:00:00Z" })).toBe("sent-late");
  });

  it("is never called lost or behind: the rings and numbers stay, and Admin keeps the lines", () => {
    const r = moved(lazy(cohort(9)));
    for (const x of [r, { ...r, counts: { ...r.counts, now: FIRST + 50 * DAY }, report: null }]) {
      const v = viewOf(x);
      expect(v).toMatchObject({ state: "open", behind: [], byHand: true });
      expect(v.gauges[0]).toMatchObject({ of: 16 });
      expect(statusOf(x).requirements.map((q) => q.state)).not.toContain("missed");
    }
    expect(openLines(r)[0]).toMatch(/^9 live classes were missed, the latest on /);
  });

  it("is not called on track before the SAT either: the count alone, however well it goes", () => {
    const r = cohort();
    const mid = {
      ...r,
      counts: { ...r.counts, now: FIRST + 30 * DAY, held: r.counts.held.slice(0, 8) },
      report: null,
    };
    expect(statusOf(mid).requirements.find((q) => q.key === "classes")?.state).toBe("ok");
    const read = statusOf(moved(mid));
    expect(read.state).toBe("open");
    expect(read.requirements.find((q) => q.key === "classes")).toMatchObject({
      value: "8 of 8",
      state: "count",
    });
    expect(read.requirements.map((q) => q.state)).not.toContain("ok");
  });

  it("takes in a Cohort student with no class on record, and a class whose paid SAT is not known", () => {
    const none = cohort();
    expect(claimOf({ ...none, counts: { ...none.counts, held: [] } }, report)).toMatchObject({
      owed: true,
      eye: ["no class attended on record"],
    });
    // nor does the family read that its classes are done
    const read = statusOf({ ...none, counts: { ...none.counts, held: [] } });
    expect(read).toMatchObject({ state: "open" });
    expect(statusOf(moved(cohort())).requirements.map((q) => q.state)).toEqual([
      "met",
      "count",
      "count",
      "count",
    ]);
    const unsure = { ...cohort(), purchase: { plan: "cohort" as const, satDay: SAT } };
    expect(claimOf(unsure, report)).toMatchObject({ eye: [] });
    const may = { ...report, testDate: "2027-05-01", sentAt: "2027-05-15T18:00:00Z" };
    expect(claimOf(unsure, may)).toMatchObject({
      eye: ["their class ends on the SAT of March 6, 2027"],
    });
  });
});

describe("a program that is over", () => {
  it("is done, not on track, and one bare week ended it", () => {
    const of = (r: GuaranteeRead) => statusOf(r).requirements.map((q) => q.state);
    expect(statusOf(cohort()).state).toBe("done");
    expect(of(cohort())).toEqual(["met", "met", "met", "met"]);
    const r = cohort();
    const one = { ...r, counts: { ...r.counts, exams: r.counts.exams.slice(1) } };
    expect(of(one)).toEqual(["met", "met", "missed", "met"]);
    expect(viewOf(one).behind.map((b) => todoFor(b, "cohort"))).toEqual([null]);
  });
});

describe("a guarantee that ended with work still late", () => {
  it("tells the parent of both and asks for neither", () => {
    const req = (key: string, state: string) => ({ key, state, say: `${key}.` });
    const p = { requirements: [req("tests", "missed"), req("practice", "warn")] };
    const says = (q: object) =>
      alertsOf(q as never, { plan: "cohort", name: "Maya" }).map((a) => a.say);
    expect(says(p)).toEqual(["tests.", "practice."]);
    expect(says({ requirements: [p.requirements[1]] })[0]).toContain("It still counts.");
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

  it("counts the same to the parent as to the student, halfway and at the end", () => {
    const r = privately();
    const now = FIRST + 36 * DAY;
    const half = {
      ...r,
      counts: {
        ...r.counts,
        ...{ now, held: r.counts.held.slice(0, 6), until: null },
        exams: r.counts.exams.filter((x) => Date.parse(x.at as string) < now).slice(1),
      },
      report: null,
    };
    for (const of of [half, cohort(1), cohort()]) {
      const seen = Object.fromEntries(
        parentStatusOf(of).requirements.map((q) => [q.key, q.value] as const)
      );
      for (const g of viewOf(of).gauges.filter((x) => x.key !== "practice"))
        expect(seen[g.key]).toBe(`${g.count} of ${g.of}`);
    }
    expect(parentStatusOf(half).requirements[1]).toMatchObject({ value: "6 of 10", state: "ok" });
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
  expect(viewOf(mid).behind.map((b) => b.say)).toContain(
    "2 live classes were missed, the most the guarantee allows."
  );
});

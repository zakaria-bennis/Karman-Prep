import { describe, expect, it } from "vitest";
import {
  isPromisePlan,
  practiceDue,
  promiseStatus,
  weeklyTestTimes,
  weeklyTests,
  withClassAttendance,
  type PromiseInput,
} from "./promise";

const DAY = 86_400_000;
const NOW = Date.parse("2027-02-10T18:00:00Z");
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

const base: PromiseInput = {
  plan: "cohort",
  now: NOW,
  held: [],
  firstAt: null,
  exams: [],
  due: [],
  baseline: "in",
};

const req = (s: ReturnType<typeof promiseStatus>, key: string) =>
  s.requirements.find((r) => r.key === key)!;

describe("promiseStatus", () => {
  it("is starting before the first class", () => {
    const s = promiseStatus({ ...base, firstAt: new Date(NOW + 3 * DAY).toISOString() });
    expect(s.state).toBe("starting");
    expect(s.missing).toEqual([]);
  });

  it("is on track when everything is kept", () => {
    const s = promiseStatus({
      ...base,
      firstAt: ago(15),
      held: [
        { startsAt: ago(15), status: "completed" },
        { startsAt: ago(8), status: "completed" },
      ],
      exams: [{ at: ago(13) }, { at: ago(6) }, { at: ago(0.5) }],
      due: [{ done: true }, { done: true }],
    });
    expect(s.state).toBe("on-track");
    expect(req(s, "classes").value).toBe("2 of 2");
    expect(req(s, "tests").value).toBe("2 of 2");
    expect(req(s, "practice").value).toBe("100% of what was assigned");
  });

  it("counts a class made up at a workshop as attended", () => {
    const missed = (day: number, madeUp = false) => ({
      startsAt: ago(day),
      status: "no_show",
      madeUp,
    });
    const held = [missed(20, true), missed(18), { startsAt: ago(13), status: "completed" }];
    const s = promiseStatus({ ...base, firstAt: ago(20), held });
    expect(req(s, "classes")).toMatchObject({ value: "2 of 3", state: "ok" });
    expect(req(s, "classes").say).toBe("One missed class was made up at a workshop.");
    // three missed and one made up: two still count, as the guarantee allows
    const three = promiseStatus({ ...base, firstAt: ago(20), held: [...held, missed(6)] });
    expect(req(three, "classes").state).toBe("warn");
  });

  it("warns when the cohort has used its two allowed misses", () => {
    const s = promiseStatus({
      ...base,
      firstAt: ago(20),
      held: [
        { startsAt: ago(20), status: "no_show" },
        { startsAt: ago(18), status: "no_show" },
        { startsAt: ago(13), status: "completed" },
      ],
    });
    expect(req(s, "classes").state).toBe("warn");
    expect(s.missing).toContain("2 live classes were missed, the most the guarantee allows.");
  });

  it("is lost after a third missed cohort class", () => {
    const s = promiseStatus({
      ...base,
      firstAt: ago(20),
      held: [0, 1, 2].map((i) => ({ startsAt: ago(20 - i), status: "no_show" })),
    });
    expect(s.state).toBe("lost");
    expect(req(s, "classes").state).toBe("missed");
  });

  it("allows no missed private session", () => {
    const s = promiseStatus({
      ...base,
      plan: "private-10",
      firstAt: ago(3),
      held: [{ startsAt: ago(3), status: "no_show" }],
    });
    expect(s.state).toBe("lost");
    expect(req(s, "classes").name).toBe("Sessions");
  });

  it("asks for practice under 90 percent", () => {
    const s = promiseStatus({
      ...base,
      firstAt: ago(2),
      due: [{ done: true }, { done: false }, { done: true }, { done: false }],
    });
    expect(req(s, "practice").value).toBe("50% of what was assigned");
    expect(s.missing[0]).toBe("Weekly practice is at 50%. The guarantee requires 90%.");
  });

  it("asks for the start score when it is missing once classes have begun", () => {
    const s = promiseStatus({
      ...base,
      baseline: "none",
      firstAt: new Date(NOW - DAY).toISOString(),
    });
    expect(req(s, "baseline").state).toBe("warn");
    expect(s.state).toBe("attention");
  });

  it("reads a sent score report waiting for our check as in review, not missing", () => {
    const s = promiseStatus({
      ...base,
      baseline: "review",
      firstAt: new Date(NOW - DAY).toISOString(),
    });
    expect(req(s, "baseline")).toMatchObject({ value: "In review", state: "later", say: "" });
    expect(s.missing).toEqual([]);
    expect(s.state).not.toBe("attention");
  });

  it("reads an official start as in", () => {
    const s = promiseStatus({
      ...base,
      baseline: "in",
      firstAt: new Date(NOW - DAY).toISOString(),
    });
    expect(req(s, "baseline")).toMatchObject({ value: "In", state: "met" });
  });

  it("does not alarm a family that has just paid: the start score is due before the first class", () => {
    for (const firstAt of [null, new Date(NOW + 30 * DAY).toISOString()]) {
      const s = promiseStatus({ ...base, baseline: "none", firstAt });
      expect(req(s, "baseline")).toMatchObject({ state: "later", value: "Not yet" });
      expect(s.state).toBe("starting");
      expect(s.missing).toEqual([]);
    }
  });

  it("lets a cohort take one test late but not a private student", () => {
    const missedOne = { firstAt: ago(8), exams: [{ at: ago(0.2) }] };
    expect(req(promiseStatus({ ...base, ...missedOne }), "tests").state).toBe("warn");
    expect(req(promiseStatus({ ...base, plan: "private-20", ...missedOne }), "tests").state).toBe(
      "missed"
    );
  });
});

describe("the first days (founder, 2026-12-08: a new student is never off track)", () => {
  it("just bought: nothing held, due or taken is starting, every requirement Not yet", () => {
    const s = promiseStatus({ ...base, baseline: "none" });
    expect(s.state).toBe("starting");
    expect(s.missing).toEqual([]);
    expect(s.requirements.every((r) => r.state === "later")).toBe(true);
  });

  it("first homework assigned and not yet due counts nothing: Practice is Not yet, not 0%", () => {
    // only homework due by now reaches the tracker
    const s = promiseStatus({
      ...base,
      firstAt: ago(2),
      held: [{ startsAt: ago(2), status: "completed" }],
    });
    expect(req(s, "practice")).toMatchObject({ value: "None due", state: "later" });
    expect(s.state).toBe("on-track");
  });

  it("first homework missed counts as 0%: it needs attention, never off track", () => {
    const s = promiseStatus({
      ...base,
      firstAt: ago(2),
      held: [{ startsAt: ago(2), status: "completed" }],
      due: [{ done: false }],
    });
    expect(req(s, "practice")).toMatchObject({ value: "0% of what was assigned", state: "warn" });
    expect(s.state).toBe("attention");
  });

  it("first week with no test due yet is Not yet, and so is a later week's test still ahead", () => {
    const firstWeek = promiseStatus({
      ...base,
      firstAt: ago(3),
      held: [{ startsAt: ago(3), status: "completed" }],
    });
    expect(req(firstWeek, "tests")).toMatchObject({ value: "None yet", state: "later" });
    expect(firstWeek.state).toBe("on-track");
    // week two, last week's test taken, this week's not yet: not behind
    const weekTwo = promiseStatus({
      ...base,
      firstAt: ago(9),
      held: [{ startsAt: ago(9), status: "completed" }],
      exams: [{ at: ago(8) }],
    });
    expect(req(weekTwo, "tests")).toMatchObject({
      value: "1 of 1",
      state: "later",
      say: "This week's test is still due.",
    });
    expect(weekTwo.state).toBe("on-track");
    expect(weekTwo.missing).toEqual([]);
    // a week that went by with no test still warns
    const missedOne = promiseStatus({
      ...base,
      firstAt: ago(9),
      held: [{ startsAt: ago(9), status: "completed" }],
    });
    expect(req(missedOne, "tests").state).toBe("warn");
  });
});

describe("weeklyTests", () => {
  it("counts whole weeks and the one running", () => {
    expect(weeklyTests({ firstAt: ago(15), exams: [{ at: ago(1) }], now: NOW })).toMatchObject({
      weeks: 2,
      missedWeeks: 2,
      thisWeek: true,
      over: false,
      makeUp: null,
      lateUsed: false,
      open: Infinity,
    });
  });

  it("ignores exams before the first class", () => {
    expect(weeklyTests({ firstAt: ago(3), exams: [{ at: ago(10) }], now: NOW }).thisWeek).toBe(
      false
    );
  });
});

describe("the program's own weeks", () => {
  it("counts nine weeks for the Cohort, and none after them", () => {
    const exams = Array.from({ length: 9 }, (_, w) => ({ at: ago(100 - w * 7 - 1) }));
    const s = promiseStatus({ ...base, firstAt: ago(100), exams });
    expect(req(s, "tests")).toMatchObject({ value: "9 of 9", count: 9, state: "met" });
  });

  it("takes the last week's test a week late", () => {
    const exams = [0, 1, 2, 3, 4, 5, 6, 7, 9].map((w) => ({ at: ago(100 - w * 7 - 1) }));
    const s = promiseStatus({ ...base, firstAt: ago(100), exams });
    expect(req(s, "tests").state).toBe("met");
  });

  describe("whose last week the SAT cuts short", () => {
    // the first class on a Thursday: the ninth week begins two days before the SAT of March 6
    const day = (d: string) => `${d}T23:00:00Z`;
    const weeks = ["01-08", "01-15", "01-22", "01-29", "02-05", "02-12", "02-19"].map((d) => ({
      at: day(`2027-${d}`),
    }));
    const eight = [...weeks, { at: day("2027-02-26") }];
    const at = (now: string, exams: { at: string }[]) =>
      promiseStatus({
        ...base,
        now: Date.parse(day(now)),
        firstAt: day("2027-01-07"),
        satDay: "2027-03-06",
        exams,
      });

    it("takes its test early, as a second one the week before", () => {
      const nine = [...eight, { at: day("2027-03-02") }];
      expect(req(at("2027-03-05", nine), "tests")).toMatchObject({ count: 9, state: "ok" });
      expect(req(at("2027-03-08", nine), "tests")).toMatchObject({ value: "9 of 9", state: "met" });
      // and one in the week itself, before the SAT
      const last = [...eight, { at: day("2027-03-04") }];
      expect(req(at("2027-03-08", last), "tests").value).toBe("9 of 9");
    });

    it("is over with the SAT: one never taken, or taken after it, is a week with no test", () => {
      for (const exams of [eight, [...eight, { at: day("2027-03-09") }]])
        expect(req(at("2027-03-20", exams), "tests")).toMatchObject({
          value: "8 of 9",
          state: "missed",
        });
    });

    it("never counts one second test for two weeks", () => {
      const skipped = [...weeks.slice(0, 6), eight[7], { at: day("2027-03-02") }];
      expect(req(at("2027-03-08", skipped), "tests").value).toBe("8 of 9");
    });
  });

  it("stops at a package's last session", () => {
    const until = ago(20);
    const s = promiseStatus({
      ...base,
      plan: "private-10",
      firstAt: ago(35),
      until,
      exams: [{ at: ago(34) }, { at: ago(27) }],
    });
    expect(req(s, "tests")).toMatchObject({ value: "2 of 2", state: "met" });
  });

  it("makes one missed week up with a second test the week after", () => {
    const exams = [{ at: ago(12) }, { at: ago(10) }];
    expect(weeklyTests({ firstAt: ago(20), exams, now: NOW }, { late: 1 }).missedWeeks).toBe(0);
    expect(weeklyTests({ firstAt: ago(20), exams, now: NOW }).missedWeeks).toBe(1);
  });
});

describe("practiceDue", () => {
  it("counts only work that has come due and can be done", () => {
    expect(
      practiceDue([
        { id: "a", from: -2, state: "missing" },
        { id: "b", from: -3, state: "done" },
        { id: "c", from: 0, state: "done" },
        { id: "d", from: 0, state: "todo" },
        { id: "e", from: 0, state: "todo", waits: true },
        { id: "cohort:f", from: -1, state: "missing" },
        { id: "g", from: 3, state: "todo" },
      ])
    ).toEqual([{ done: false }, { done: true }, { done: true }]);
  });
});

describe("isPromisePlan", () => {
  it("knows the three guaranteed plans", () => {
    expect(["cohort", "private-10", "private-20", "pro", null].map(isPromisePlan)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });
});

describe("weeklyTestTimes (review B2)", () => {
  it("keeps the real finish times and counts full-length exams only", () => {
    const times = weeklyTestTimes(
      [
        { form: 3, completed_at: "2027-02-06T15:10:00Z" },
        { form: 99, completed_at: "2027-01-20T15:10:00Z" }, // the placement exam
        { form: 4, completed_at: null }, // not finished
      ],
      [
        { kind: "full-test", completed_at: "2027-01-30T19:00:00Z" },
        { kind: "diagnostic", completed_at: "2027-01-31T19:00:00Z" },
      ]
    );
    expect(times).toEqual([{ at: "2027-01-30T19:00:00Z" }, { at: "2027-02-06T15:10:00Z" }]);
  });

  it("gives the same answer in the morning and the evening of the same day", () => {
    // first session at 10:00; the weekly test the same day at 14:00
    const firstAt = "2027-02-06T16:00:00Z";
    const exams = weeklyTestTimes([{ form: 1, completed_at: "2027-02-06T20:00:00Z" }], []);
    const at = (iso: string) =>
      promiseStatus({ ...base, plan: "private-10", firstAt, exams, now: Date.parse(iso) });
    const morning = at("2027-02-14T15:00:00Z");
    const evening = at("2027-02-14T23:30:00Z");
    expect(req(morning, "tests").value).toBe("1 of 1");
    expect(req(evening, "tests").value).toBe("1 of 1");
    expect(morning.state).toBe(evening.state);
  });
});

describe("withClassAttendance (review B3)", () => {
  const held = [
    { id: "c1", startsAt: ago(20), status: "completed" },
    { id: "c2", startsAt: ago(13), status: "completed" },
    { id: "c3", startsAt: ago(6), status: "completed" },
  ];

  it("counts a class the tutor marked absent as missed", () => {
    const marked = withClassAttendance(held, [
      { session_id: "c1", present: false },
      { session_id: "c2", present: true },
    ]);
    expect(marked.map((h) => h.status)).toEqual(["no_show", "completed", "completed"]);
  });

  it("reaches the tracker: three absences lose the cohort guarantee", () => {
    const marks = held.map((h) => ({ session_id: h.id, present: false }));
    const s = promiseStatus({ ...base, firstAt: ago(20), held: withClassAttendance(held, marks) });
    expect(req(s, "classes").value).toBe("0 of 3");
    expect(s.state).toBe("lost");
  });

  it("leaves a class with no mark as it was", () => {
    expect(withClassAttendance(held, [])).toEqual(held);
  });
});

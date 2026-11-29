import { describe, expect, it } from "vitest";
import { isPromisePlan, promiseStatus, weeklyTests, type PromiseInput } from "./promise";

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
  baseline: true,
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
    expect(req(s, "practice").value).toBe("100%");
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
    expect(s.missing).toContain("No more classes can be missed.");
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

  it("asks for practice under 90 percent, naming how many pieces", () => {
    const s = promiseStatus({
      ...base,
      firstAt: ago(2),
      due: [{ done: true }, { done: false }, { done: true }, { done: false }],
    });
    expect(req(s, "practice").value).toBe("50%");
    expect(s.missing[0]).toBe("90% is needed. 2 assigned pieces are not done.");
  });

  it("asks for the start score when it is missing", () => {
    const s = promiseStatus({ ...base, baseline: false });
    expect(req(s, "baseline").state).toBe("warn");
    expect(s.state).toBe("attention");
  });

  it("lets a cohort take one test late but not a private student", () => {
    const missedOne = { firstAt: ago(15), exams: [{ at: ago(6) }, { at: ago(0.2) }] };
    expect(req(promiseStatus({ ...base, ...missedOne }), "tests").state).toBe("warn");
    expect(req(promiseStatus({ ...base, plan: "private-20", ...missedOne }), "tests").state).toBe(
      "missed"
    );
  });
});

describe("weeklyTests", () => {
  it("counts whole weeks and the one running", () => {
    expect(weeklyTests({ firstAt: ago(15), exams: [{ at: ago(1) }], now: NOW })).toEqual({
      weeks: 2,
      missedWeeks: 2,
      thisWeek: true,
    });
  });

  it("ignores exams before the first class", () => {
    expect(weeklyTests({ firstAt: ago(3), exams: [{ at: ago(10) }], now: NOW }).thisWeek).toBe(
      false
    );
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

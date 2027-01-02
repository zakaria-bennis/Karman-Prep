// One weekly test missed (founder, 2026-12-31): it can be made up the week after, and ends the guarantee if it is not.
import { expect, it } from "vitest";
import { todoFor } from "@/lib/guarantee/claim-words";
import { examDone, promiseStatus } from "./promise";

const DAY = 86_400_000;
// a Monday, 5 pm Central; the SAT is in the ninth week
const FIRST = Date.parse("2027-01-04T23:00:00Z");
const at = (d: number) => new Date(FIRST + d * DAY).toISOString();
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** On this day of the program, with a test in each of these weeks, and on these days besides. */
const tests = (day: number, weeks: number[], more: number[] = [], satDay = "2027-03-06") =>
  promiseStatus({
    plan: "cohort",
    now: FIRST + day * DAY,
    firstAt: at(0),
    satDay,
    held: [{ startsAt: at(0), status: "completed" }],
    exams: [...weeks.map((w) => w * 7 + 1), ...more]
      .filter((d) => d <= day)
      .map((d) => ({ at: at(d) })),
    due: [],
    baseline: "in",
  }).requirements.find((r) => r.key === "tests")!;
const without = (w: number) => ALL.filter((x) => x !== w);

it("warns while it can be made up, with the last day for it and what it takes", () => {
  const early = tests(21.1, without(2));
  expect(early).toMatchObject({
    state: "warn",
    say: "No full-length test was completed for the week of January 18.",
    makeUp: { by: "2027-01-31", tests: 2 },
  });
  expect(todoFor(early, "cohort", "Maya")).toBe(
    "Maya needs to complete two full-length tests by January 31: this week's test and the missed one. Otherwise the guarantee ends."
  );
  const one = tests(23, without(2));
  expect(one.makeUp).toEqual({ by: "2027-01-31", tests: 1 });
  expect(todoFor(one, "cohort")).toBe(
    "Complete one more full-length test by January 31, to make up the missed one. Otherwise the guarantee ends."
  );
  // the last hours of that week, into the next Monday
  expect(tests(27.9, without(2)).makeUp?.by).toBe("2027-02-01");
});

it("is settled by a second test the week after", () => {
  expect(tests(25, without(2), [24])).toMatchObject({ state: "ok", say: "" });
  expect(tests(65, without(2), [24])).toMatchObject({ value: "9 of 9", state: "met" });
});

it("ends the guarantee once it can no longer be made up, and says when", () => {
  for (const day of [28, 40, 65])
    expect(tests(day, without(2))).toMatchObject({
      state: "missed",
      say: "No full-length test was completed for the week of January 18, and it was not made up by January 31.",
    });
  expect(todoFor(tests(40, without(2)), "cohort")).toBeNull();
});

it("allows one late test only", () => {
  const weeks = ALL.filter((x) => x !== 1 && x !== 4);
  expect(tests(36, weeks, [17])).toMatchObject({
    state: "missed",
    say: "No full-length test was completed for the week of February 1, and the one late test allowed was already used.",
  });
  expect(
    tests(
      36,
      ALL.filter((x) => x !== 1 && x !== 4)
    ).say
  ).toBe(
    "No full-length test was completed in 2 weeks, the latest the week of February 1. The guarantee requires one every week."
  );
});

it("gives the last week's test the days that are left before the SAT, if any", () => {
  // the SAT ends the ninth week: nothing comes after it
  expect(tests(62, without(8))).toMatchObject({
    state: "missed",
    say: "No full-length test was completed for the week of March 1. The guarantee requires one every week.",
  });
  // the SAT is ten days past the ninth week: one test is enough
  expect(tests(64, without(8), [], "2027-03-18").makeUp).toEqual({ by: "2027-03-14", tests: 1 });
});

it("tells Today the same week: one a Sunday to Saturday is not one a week of the class", () => {
  // the class meets Mondays; exams on Thursday the 7th, Sunday the 10th and Tuesday the 19th
  const exams = [3, 6, 15].map((d) => ({ at: at(d) }));
  const today = (day: number, cohort = true) =>
    examDone(
      {
        now: FIRST + day * DAY,
        firstAt: at(0),
        satDay: "2027-03-06",
        exams: exams.filter((e) => Date.parse(e.at) <= FIRST + day * DAY),
      },
      cohort
    );
  expect(today(6)).toBe(true);
  // Sunday the 17th: nothing since the second class
  expect(today(12)).toBe(false);
  // a second one is still needed to make that week up, where the plan allows it
  expect(today(15.1)).toBe(false);
  expect(today(15.1, false)).toBe(true);
  expect(today(-1)).toBeNull();
});

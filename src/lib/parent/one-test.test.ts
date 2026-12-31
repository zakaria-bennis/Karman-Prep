// One weekly test missed and never made up: the founder's two possible answers, each behind the one setting
// (offer.ts, ONE_TEST_NEVER_MADE_UP), and what the code did before he gives one.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ answer: "undecided" }));
vi.mock("@/lib/marketing/offer", async (real) => {
  const offer = await real<Record<string, unknown>>();
  return Object.defineProperty({ ...offer }, "ONE_TEST_NEVER_MADE_UP", {
    enumerable: true,
    get: () => m.answer,
  });
});
import { promiseStatus } from "./promise";

const DAY = 86_400_000;
const FIRST = Date.parse("2027-01-04T23:00:00Z");
const at = (d: number) => new Date(FIRST + d * DAY).toISOString();
/** The third week's test never taken, on this day of the program. */
const tests = (day: number) =>
  promiseStatus({
    plan: "cohort",
    now: FIRST + day * DAY,
    firstAt: at(0),
    satDay: "2027-03-06",
    held: [{ startsAt: at(0), status: "completed" }],
    exams: [0, 1, 3, 4, 5, 6, 7, 8]
      .map((w) => w * 7 + 1)
      .filter((d) => d <= day)
      .map((d) => ({ at: at(d) })),
    due: [],
    baseline: "in",
  }).requirements.find((r) => r.key === "tests")!;

beforeEach(() => {
  m.answer = "undecided";
});

it("undecided: the claim goes through with a note, as it always did", () => {
  expect(tests(65)).toMatchObject({ value: "8 of 9", state: "warn", say: "1 week with no test" });
});

it("passes: nothing more is said once the weeks are over", () => {
  m.answer = "passes";
  expect(tests(40).state).toBe("warn");
  expect(tests(65)).toMatchObject({ state: "met", say: "" });
});

it("loses: only once the week can no longer be made up", () => {
  m.answer = "loses";
  expect(tests(23)).toMatchObject({ state: "warn", say: expect.stringContaining("make it up") });
  expect(tests(40)).toMatchObject({ state: "missed", say: "1 week with no test" });
  expect(tests(65).state).toBe("missed");
});

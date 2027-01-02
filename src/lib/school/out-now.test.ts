import { expect, it } from "vitest";
import { outNow } from "./out-now";
import type { ClassView } from "./roster";

const work = (due_on: string, done = 1) => ({ due_on, done, of: 9 });

it("lists what is due next before what is late, and drops the finished and the old", () => {
  const view = {
    assignments: [
      work("2026-12-30"),
      work("2027-01-09"),
      work("2026-12-29"),
      work("2026-12-31", 9),
      work("2026-12-20"),
      work("2027-01-02"),
    ],
  } as unknown as ClassView;
  expect(outNow([view], "2027-01-02").map((x) => x.a.due_on)).toEqual([
    "2027-01-02",
    "2027-01-09",
    "2026-12-30",
    "2026-12-29",
  ]);
});

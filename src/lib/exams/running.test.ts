import { describe, expect, it } from "vitest";
import {
  closeModule,
  endsAt,
  finishedOn,
  newPlan,
  routeModule2,
  startAfterBreak,
  type FormItems,
} from "./plan";
import { runningExam, stillRuns } from "./running";
import type { SittingRecord } from "./store";

// The edges of an exam's clock: the very moment it ends, the break, and a clock written in another zone.
const part = (n: number) => ({
  questionIds: Array.from({ length: n }, (_, i) => `q${i}`),
  trialIds: [],
});
const items: FormItems = {
  reading: { module1: part(27), easier: part(27), harder: part(27) },
  math: { module1: part(22), easier: part(22), harder: part(22) },
};
const at = (minutes: number) => new Date(Date.parse("2026-12-14T15:00:00Z") + minutes * 60_000);
const plan = (startedAt = at(0)) =>
  newPlan({ form: 1, level: "standard", items, accommodation: 1, startedAt });
const sitting = (p = plan(), id = "a", completedAt: string | null = null) =>
  ({ id, form: p.form, plan: p, completedAt }) as SittingRecord;

describe("whether an exam still runs", () => {
  it("stops at the very moment its time is over", () => {
    expect(stillRuns(sitting(), new Date(at(144).getTime() - 1))).toBe(true);
    expect(stillRuns(sitting(), at(144))).toBe(false);
    expect(finishedOn(plan(), at(144))).toEqual(at(144));
  });

  it("goes on through the break, and ends sooner when the break is cut short", () => {
    const first = routeModule2(closeModule(plan(), "rw1", at(10)), "rw2", "easier");
    const onBreak = closeModule(first, "rw2", at(20));
    expect(stillRuns(sitting(onBreak), at(25))).toBe(true);
    expect(endsAt(onBreak)).toEqual(at(100));
    expect(endsAt(startAfterBreak(onBreak, at(22)))).toEqual(at(92));
  });

  it("reads a time written in another zone as the same moment", () => {
    const central = plan();
    central.modules[0].startedAt = "2026-12-14T09:00:00-06:00";
    expect(endsAt(central)).toEqual(at(144));
  });

  it("finds the other of two, and never a finished one", () => {
    const two = [sitting(plan(), "a"), sitting(plan(), "b")];
    expect(runningExam(two, at(5), "b")?.id).toBe("a");
    expect(runningExam([sitting(plan(), "a", at(1).toISOString())], at(5))).toBeNull();
  });
});

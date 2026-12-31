import { expect, it } from "vitest";
import type { DayLog } from "@/app/dashboard/student/_portal/progressData";
import { weekOf } from "./week";

const log = (minutes: number[]) => minutes.map((m, day) => ({ day, minutes: m }) as DayLog);

it("counts from Sunday to today, and leaves the days to come empty", () => {
  // December 30, 2026 is a Wednesday
  const week = weekOf({ log: log([90, 35, 0, 52, 41]), days: 4, today: "2026-12-30" });
  expect(week.days.map((d) => d.minutes)).toEqual([35, 0, 52, 41, null, null, null]);
  expect(week.minutes).toBe(128);
});

it("counts nothing for the days before the student began", () => {
  const week = weekOf({ log: log([20]), days: 0, today: "2026-12-30" });
  expect(week.days.slice(0, 4).map((d) => d.minutes)).toEqual([0, 0, 0, 20]);
});

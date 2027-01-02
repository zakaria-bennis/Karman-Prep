// "This week" on a student's page in the tutor portal is the week their parents see. Made-up days.
import { expect, it } from "vitest";
import { weekOf } from "@/app/dashboard/parent/_portal/week";
import type { DayLog } from "@/app/dashboard/student/_portal/progressData";
import { weeksOf } from "./weeks";

// ten minutes more each day, to Wednesday, January 6
const log = Array.from({ length: 21 }, (_, day) => ({ day, minutes: day * 10 }) as DayLog);
const student = { log, days: 20, today: "2027-01-06" };

it("runs from Sunday, as the parents' does", () => {
  const weeks = weeksOf(student, new Date());
  expect(weeks.at(-1)).toBe(170 + 180 + 190 + 200);
  expect(weeks.at(-1)).toBe(weekOf(student).minutes);
  // the week before is whole, and nothing is counted twice or left out
  expect(weeks).toHaveLength(8);
  expect(weeks.at(-2)).toBe(130 * 7);
  expect(weeks.reduce((a, b) => a + b)).toBe(2100);
});

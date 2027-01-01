import { expect, it } from "vitest";
import { dayStop, money } from "./day-stop";

const at = (students: number | null, env = {}) => dayStop(env, students).micros / 1_000_000;

it("is 1 cent for each active student, from $20 to $100", () => {
  expect([0, 500, 2000, 2001, 5000, 10_000, 25_000].map((n) => at(n))).toEqual([
    20, 20, 20, 20.01, 50, 100, 100,
  ]);
});
it("is $20 when nobody could be counted", () => {
  expect(at(null)).toBe(20);
  expect(dayStop({}, null)).toMatchObject({ students: null });
});
it("takes each of its three numbers from a setting, and an odd one counts as not set", () => {
  expect(at(0, { AI_DAY_LEAST: "5" })).toBe(5);
  expect(at(5000, { AI_DAY_STUDENT_CENTS: "1.5" })).toBe(75);
  expect(at(50_000, { AI_DAY_MOST: "250" })).toBe(250);
  for (const odd of ["lots", "-1", " ", ""])
    expect([
      at(0, { AI_DAY_LEAST: odd }),
      at(5000, { AI_DAY_STUDENT_CENTS: odd }),
      at(50_000, { AI_DAY_MOST: odd }),
    ]).toEqual([20, 50, 100]);
});
it("stops it all at a most of 0, whatever the least is", () => {
  expect(at(5000, { AI_DAY_MOST: "0" })).toBe(0);
});
it("says why it is that high", () => {
  const why = (n: number | null, env = {}) => dayStop(env, n).why;
  expect(why(null)).toBe("The active students could not be counted, so it is $20.");
  expect(why(1)).toBe(
    "1 student answered a question in the last 7 days. At 1 cent each, that is $0.01, and a day never stops below $20."
  );
  expect(why(5000)).toBe(
    "5,000 students answered a question in the last 7 days. At 1 cent each, that is $50."
  );
  expect(why(15_000)).toBe(
    "15,000 students answered a question in the last 7 days. At 1 cent each, that is $150, and a day never goes above $100."
  );
  expect(why(4000, { AI_DAY_STUDENT_CENTS: "1.5" })).toContain("At 1.5 cents each, that is $60.");
});
it("reads as money", () => {
  expect([money(20_000_000), money(41_204_000), money(1_250_000_000)]).toEqual([
    "$20",
    "$41.20",
    "$1,250",
  ]);
});

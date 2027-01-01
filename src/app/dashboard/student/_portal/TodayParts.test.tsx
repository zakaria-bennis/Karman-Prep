// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { ExamDue } = await import("./TodayParts");
afterEach(cleanup);

const said = (due: Date, now: Date) =>
  render(<ExamDue due={due} now={now.getTime()} />).container.textContent;

it("counts to the end of the day the exam is due, not to its first minute", () => {
  // Thursday, December 31, 2026, 7 in the evening: due Saturday leaves all of Friday and Saturday
  const now = new Date(2026, 11, 31, 19);
  expect(said(new Date(2027, 0, 2), now)).toBe("Due Saturday 2d 5h");
  expect(said(new Date(2027, 0, 1), now)).toBe("Due Friday 1d 5h");
});

it("names a day of this week, and a date after that", () => {
  const now = new Date(2026, 11, 31, 12);
  expect(said(new Date(2027, 0, 6), now)).toBe("Due Wednesday 6d 12h");
  expect(said(new Date(2027, 0, 9), now)).toBe("Due Jan 9 9d 12h");
});

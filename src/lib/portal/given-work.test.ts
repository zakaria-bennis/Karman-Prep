import { expect, it } from "vitest";
import { givenBy } from "./given-work";

// An outside tutor's student whose session began in twelve minutes landed in the Library, which said nothing of it;
// its way in is on Homework (found 2027-01-01)
const NOW = Date.parse("2027-01-01T15:00:00Z");
const ctx = {
  inSchool: false,
  onRoster: false,
  onCode: true,
  ownPlan: false,
  plan: { id: "free" },
};
const session = (from: number, at: number, minutes?: number) => ({
  work: [],
  classes: [{ from, time: "", at, joinUrl: null, minutes, ends: at + 3_600_000 }],
});
const due = (homework: Parameters<typeof givenBy>[1]) =>
  givenBy(ctx as Parameters<typeof givenBy>[0], homework, NOW).outsideTutor?.due;

it("a session still ahead or running today brings them to Homework", () => {
  expect(due(session(0, NOW + 720_000, 60))).toBe(true);
  expect(due(session(0, NOW - 720_000, 60))).toBe(true);
});

it("one that is over, or on another day, does not", () => {
  expect(due(session(0, NOW - 2 * 3_600_000, 60))).toBe(false);
  expect(due(session(1, NOW + 86_400_000, 60))).toBe(false);
  expect(due({ work: [] })).toBe(false);
});

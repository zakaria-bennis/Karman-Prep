// @vitest-environment jsdom
// A tutor reads "On track" only when the parent's page has nothing to put right either.
import { cleanup, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("./away-actions", () => ({ actionSetAway: vi.fn() }));
import { Mark } from "./Away";

const said = (over: Partial<Parameters<typeof Mark>[0]["of"]>) => {
  cleanup();
  const fine = { slip: null, away: null, homeworkLate: 0, lastActive: "2027-01-01T18:00:00Z" };
  return render(<Mark of={{ ...fine, ...over }} />).container.textContent;
};

it("says what is missing in place of On track", () => {
  expect(said({})).toBe("On track");
  expect(said({ noStart: true })).toBe("No placement exam yet");
  expect(said({ homeworkLate: 1 })).toBe("1 homework late");
  // slipping and away still come first
  expect(said({ noStart: true, slip: "quiet" })).toBe("No work in 5 days");
  expect(said({ noStart: true, away: "2027-01-09" })).toContain("Away until");
});

import { expect, it } from "vitest";
import { waitingLines } from "./placement-pending";

it("names the week the class starts only when it is known", () => {
  expect(waitingLines("2027-03-01")[0]).toBe("Your class starts the week of March 1.");
  expect(waitingLines(null)).toHaveLength(1);
  expect(waitingLines(undefined).join(" ")).not.toContain("starts");
});

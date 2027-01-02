// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ProgressDots } from "./Rewards";

it("the dots say in words what their colors say, and which question is open", () => {
  render(
    <ProgressDots
      states={["correct", "wrong", "current", "locked"]}
      label="Question 3 of 4"
      index={1}
      onOpen={() => {}}
      onGo={() => {}}
    />
  );
  expect(screen.getByRole("button", { name: "Go to question 1, correct" })).toBeTruthy();
  // looked at again once it is graded, it is still the one that is open
  const open = screen.getByRole("button", { name: "Go to question 2, wrong" });
  expect(open.getAttribute("aria-current")).toBe("step");
  expect(screen.getByRole("button", { name: "Go to question 3" })).not.toHaveAttribute(
    "aria-current"
  );
});

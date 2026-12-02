// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { isLastQuestion, PrimaryAction } from "./PrimaryAction";

const noop = () => {};
const button = (last: boolean) =>
  render(
    <PrimaryAction
      checking={false}
      grading="instant"
      graded
      answer="A"
      holding={false}
      last={last}
      onSubmitSection={noop}
      onSubmit={noop}
      onNext={noop}
    />
  );

describe("the quiz's forward button", () => {
  it("says Finish only on a set's last question", () => {
    expect(isLastQuestion(6, 8)).toBe(false);
    expect(isLastQuestion(7, 8)).toBe(true);
  });

  it("says Next in an endless run until the last heart is gone", () => {
    // an endless run always passes total = answered + 1
    expect(isLastQuestion(0, 1, { hearts: 3, lost: 0 })).toBe(false);
    expect(isLastQuestion(4, 5, { hearts: 3, lost: 2 })).toBe(false);
    expect(isLastQuestion(5, 6, { hearts: 3, lost: 3 })).toBe(true);
  });

  it("draws the word it was given", () => {
    button(false);
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    button(true);
    expect(screen.getByRole("button", { name: "Finish" })).toBeTruthy();
  });
});

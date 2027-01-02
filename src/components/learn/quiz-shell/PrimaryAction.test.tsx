// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { isLastQuestion, PrimaryAction } from "./PrimaryAction";

const noop = () => {};
const button = (last: boolean) =>
  render(
    <PrimaryAction
      place={0}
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

  it("looks off for a typed answer that is no number, and a press still has the box say why", () => {
    const sent: string[] = [];
    const typed = (answer: string) => (
      <PrimaryAction
        place={0}
        checking={false}
        grading="instant"
        graded={false}
        answer={answer}
        holding={false}
        last={false}
        onSubmitSection={noop}
        onSubmit={(a) => void sent.push(a)}
        onNext={noop}
      />
    );
    const { rerender, unmount } = render(typed("1/0"));
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(submit);
    expect(sent).toEqual(["1/0"]);
    rerender(typed("99"));
    expect(submit.getAttribute("aria-disabled")).toBeNull();
    unmount();
  });

  it("stays focusable while it waits, so the keyboard's place is kept, and ignores presses", () => {
    let pressed = 0;
    render(
      <PrimaryAction
        place={0}
        checking={false}
        grading="instant"
        graded
        answer="A"
        holding
        last={false}
        onSubmitSection={noop}
        onSubmit={noop}
        onNext={() => pressed++}
      />
    );
    const next = screen.getByRole("button", { name: "Next" });
    expect(next).not.toBeDisabled();
    expect(next).toHaveAttribute("aria-disabled", "true");
    next.focus();
    expect(document.activeElement).toBe(next);
    fireEvent.click(next);
    expect(pressed).toBe(0);
  });

  it("draws the word it was given", () => {
    button(false);
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    button(true);
    expect(screen.getByRole("button", { name: "Finish" })).toBeTruthy();
  });

  it("a second press of Submit module does nothing in the module it opened", () => {
    vi.useFakeTimers();
    const onNext = vi.fn();
    const onSubmitSection = vi.fn();
    const bar = (place: number | "check") => (
      <PrimaryAction
        place={place}
        checking={place === "check"}
        unit="module"
        grading="end"
        graded={false}
        answer={null}
        holding={false}
        last={false}
        onSubmitSection={onSubmitSection}
        onSubmit={noop}
        onNext={onNext}
      />
    );
    const first = render(bar("check"));
    vi.advanceTimersByTime(1_000);
    fireEvent.click(screen.getByRole("button", { name: "Submit module" }));
    expect(onSubmitSection).toHaveBeenCalledOnce();
    first.unmount();
    render(bar(0));
    vi.advanceTimersByTime(250);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onNext).not.toHaveBeenCalled();
    vi.advanceTimersByTime(700);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onNext).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});

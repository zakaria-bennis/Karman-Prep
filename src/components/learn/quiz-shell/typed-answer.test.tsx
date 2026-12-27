// @vitest-environment jsdom
// The typed-answer box on the quiz screen: what it says when an answer does not fit, is not a number yet, or
// comes back as close, and that none of these is sent or graded.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { NumericEntry } from "./NumericEntry";
import { useTypedNote } from "./use-typed-note";

const sent = vi.fn<(answer: string) => Promise<void | "close">>();
function Box({ start = "" }: { start?: string }) {
  const [value, setValue] = useState(start);
  const typed = useTypedNote({ id: "q1", answer_format: "numeric_entry" }, value || null);
  return (
    <>
      <NumericEntry
        value={value}
        onChange={setValue}
        locked={false}
        verdict={null}
        say={typed.note}
        onTyped={typed.heard}
      />
      <button onClick={() => void typed.send("q1", value, () => sent(value))}>Submit</button>
    </>
  );
}
const box = () => screen.getByLabelText<HTMLInputElement>("Your answer");
const said = () => screen.getByRole("status").textContent;
const type = (text: string) => {
  for (const key of text) fireEvent.change(box(), { target: { value: box().value + key } });
};
const clear = () => fireEvent.change(box(), { target: { value: "" } });
const submit = () => act(async () => fireEvent.click(screen.getByText("Submit")));

beforeEach(() => {
  sent.mockReset();
  sent.mockResolvedValue(undefined);
});

afterEach(cleanup);
// jsdom has no scrolling
Element.prototype.scrollIntoView = () => {};

describe("the typed-answer box", () => {
  it("says at once when a key does not fit, and falls silent when the answer is typed anew", () => {
    render(<Box />);
    type("0.0375");
    expect(box().value).toBe("0.037");
    expect(said()).toBe("Only 5 characters fit. Leave off the first zero: .0375");
    clear();
    type(".0375");
    expect(box().value).toBe(".0375");
    expect(said()).toBe("");
  });

  it("does not send a mixed number, a piece of a fraction or half a fraction", async () => {
    render(<Box />);
    for (const [typed, note] of [
      ["3 1/2", "Enter 3 1/2 as 7/2 or 3.5."],
      ["125/16", "That fraction does not fit. Enter it as a decimal."],
      ["7/", "This is not a number yet. Finish it, then submit."],
    ]) {
      clear();
      type(typed);
      await submit();
      expect(said()).toBe(note);
    }
    expect(sent).not.toHaveBeenCalled();
  });

  it("asks again when the answer comes back as close, until the box is full", async () => {
    sent.mockResolvedValueOnce("close");
    render(<Box />);
    type("0.74");
    await submit();
    expect(said()).toBe("Close. The SAT wants more digits: fill the box.");
    expect(document.activeElement).toBe(box());
    clear();
    type(".73");
    expect(said()).toBe("Close. The SAT wants more digits: fill the box.");
    type("6");
    expect(said()).toBe("Close. The SAT wants more digits: fill the box.");
    type("8");
    expect(said()).toBe("");
    await submit();
    expect(sent).toHaveBeenLastCalledWith(".7368");
    expect(said()).toBe("");
  });

  it("still says how to enter a mixed number after the page is opened again", () => {
    render(<Box start="3 1/2" />);
    expect(said()).toBe("Enter 3 1/2 as 7/2 or 3.5.");
  });
});

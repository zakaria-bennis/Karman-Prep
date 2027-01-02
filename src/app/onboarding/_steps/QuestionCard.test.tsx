// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { expect, it, vi } from "vitest";
import { QuestionCard } from "./QuestionCard";

it("the second tap of a double one does not answer the next question", () => {
  const pressed = vi.fn();
  const card = (name: string) => (
    <QuestionCard key={name} last={false} onSend={() => {}} ref={createRef()} style={{}}>
      <button type="button" onClick={() => pressed(name)}>
        {name}
      </button>
    </QuestionCard>
  );
  const at = (x: number) => ({ detail: 1, clientX: x, clientY: 300 });
  const { rerender } = render(card("first"));
  fireEvent.click(screen.getByText("first"), at(100));
  rerender(card("second"));
  fireEvent.click(screen.getByText("second"), at(104));
  expect(pressed.mock.calls).toEqual([["first"]]);
  // an answer elsewhere, and one by key, count at once
  fireEvent.click(screen.getByText("second"), at(300));
  rerender(card("third"));
  fireEvent.click(screen.getByText("third"));
  expect(pressed.mock.calls).toEqual([["first"], ["second"], ["third"]]);
  cleanup();
});

it("a question is sent with Enter, and the last screen leaves room for the call's own form", () => {
  const onSend = vi.fn();
  const card = (last: boolean) => (
    <QuestionCard last={last} onSend={onSend} ref={createRef()} style={{}}>
      <input aria-label="answer" />
    </QuestionCard>
  );
  const { rerender } = render(card(false));
  fireEvent.submit(screen.getByLabelText("answer"));
  expect(onSend).toHaveBeenCalledOnce();
  rerender(card(true));
  expect(screen.getByLabelText("answer").closest("form")).toBeNull();
});

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { expect, it, vi } from "vitest";
import { QuestionCard } from "./QuestionCard";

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

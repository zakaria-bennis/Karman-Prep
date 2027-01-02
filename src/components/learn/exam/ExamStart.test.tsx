// @vitest-environment jsdom
// "Get ready": Enter begins the exam, and one Enter too many on the page before does not.
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/components/portal/karman/Karman", () => ({ Karman: () => null }));
vi.mock("@/components/quiz-flows/FlowStage", () => ({
  Go: (p: { children: string; onClick(): void }) => (
    <button type="button" onClick={p.onClick}>
      {p.children}
    </button>
  ),
}));

import type { StartInfo } from "@/lib/exams/service";
import { ExamStart } from "./ExamStart";

const info = {
  form: 3,
  accommodation: 1,
  week: { used: 0, limit: 3 },
  modules: [{ key: "rw1", title: "Reading and Writing", number: 1, questions: 27, minutes: 32 }],
} as unknown as StartInfo;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("the keyboard comes along, and Enter starts once the page has stood a moment", () => {
  vi.useFakeTimers();
  const onStart = vi.fn();
  render(<ExamStart info={info} onStart={onStart} busy={false} error={null} />);
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  const title = screen.getByRole("heading", { name: "Get ready" });
  expect(document.activeElement).toBe(title);
  fireEvent.keyDown(title, { key: "Enter" });
  act(() => void vi.advanceTimersByTime(1_600));
  fireEvent.keyDown(title, { key: "Enter", repeat: true });
  expect(onStart).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("button", { name: "Back" }), { key: "Enter" });
  expect(onStart).not.toHaveBeenCalled();
  fireEvent.keyDown(title, { key: "Enter" });
  expect(onStart).toHaveBeenCalledOnce();
});

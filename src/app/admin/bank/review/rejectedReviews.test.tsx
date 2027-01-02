// @vitest-environment jsdom
// The rejected questions of Review: each opens, and can be brought back long after the press.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ undo: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("./actions", () => ({ undoDecision: m.undo }));
vi.mock("../QuestionHere", () => ({ default: () => <p>The question</p> }));
vi.mock("@/app/dashboard/student/_portal/homeworkMotion", async (actual) => ({
  ...(await actual<object>()),
  finish: (_: unknown, then: () => void) => then(),
}));
import RejectedReviews from "./RejectedReviews";

const one = (n: number) => ({
  questionId: `q${n}`,
  text: `Made up ${n}`,
  skill: "Lines",
  note: "Two right answers",
  when: "Dec 3",
});
afterEach(cleanup);

it("brings one back, and keeps it when that did not go through", async () => {
  m.undo.mockResolvedValueOnce({ ok: false, error: "Could not undo." });
  render(<RejectedReviews list={[one(1), one(2)]} />);
  fireEvent.click(screen.getByRole("button", { name: /Made up 1/ }));
  expect(screen.getByText("Your note: Two right answers")).toBeTruthy();
  const back = screen.getByRole("button", { name: "Bring it back" });
  await act(async () => void fireEvent.click(back));
  expect(screen.getByText("Could not undo.")).toBeTruthy();
  m.undo.mockResolvedValue({ ok: true });
  await act(async () => void fireEvent.click(back));
  expect(m.undo).toHaveBeenLastCalledWith({ questionId: "q1" });
  expect(screen.queryByText("Made up 1")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Brought back. It waits to be read again.");
  expect(screen.getByText("Made up 2")).toBeTruthy();
});

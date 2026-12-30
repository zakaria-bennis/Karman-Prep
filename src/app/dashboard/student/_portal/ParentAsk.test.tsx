// @vitest-environment jsdom
// A parent's request comes up by itself, holds the screen so nothing else opens over it, and is answered
// or put away; an answer the server refuses is said and can be tried again.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const answer = vi.hoisted(() => vi.fn());
vi.mock("@/lib/portal/settings-actions", () => ({ actionAnswerParentClaim: answer }));
vi.mock("./portalData", () => ({ usePortalData: () => null }));

import ParentAsk from "./ParentAsk";
import { quizIsUp } from "./play/quizUp";

const claims = [{ inviteId: "i1", name: "Monica Diaz", email: "monica@example.com" }];
beforeEach(() => sessionStorage.clear());
afterEach(() => (cleanup(), vi.clearAllMocks()));

it("names who asks, and says so once connected", async () => {
  answer.mockResolvedValueOnce({ ok: false, error: "Try again in a moment." });
  answer.mockResolvedValueOnce({ ok: true });
  render(<ParentAsk claims={claims} />);
  expect(screen.getByText("monica@example.com")).toBeInTheDocument();
  expect(quizIsUp()).toBe(true);
  const yes = screen.getByRole("button", { name: "Connect" });
  await act(async () => void fireEvent.click(yes));
  expect(screen.getByRole("alert")).toHaveTextContent("Try again");
  await act(async () => void fireEvent.click(yes));
  expect(answer).toHaveBeenLastCalledWith({ inviteId: "i1", answer: "yes" });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(quizIsUp()).toBe(false);
});

it("put away, it is not asked again in this tab, and nothing is answered", () => {
  render(<ParentAsk claims={claims} />);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  cleanup();
  render(<ParentAsk claims={claims} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(answer).not.toHaveBeenCalled();
});

// @vitest-environment jsdom
// A failed review action says so with the admin portal's failure line, never a raw alert or nothing.
// The actions are mocks that fail: no question is touched by this test.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  actionAcceptFlaggedQuestion: vi.fn(),
  actionRejectFlaggedQuestion: vi.fn(),
  actionAcceptAllBank: vi.fn(),
  actionBulkRejectQuestions: vi.fn(),
}));
vi.mock("@/app/admin/actions", () => a);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/admin/StudentQuestionPreview", () => ({ default: () => null }));
vi.mock("./QuestionCard", () => ({
  QuestionCard: (p: { onReject: () => void; onAccept: (n: string | null) => void }) => (
    <div>
      <button onClick={p.onReject}>reject one</button>
      <button onClick={() => p.onAccept(null)}>accept one</button>
    </div>
  ),
}));

import ReviewClient from "./ReviewClient";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const FAIL = "That did not go through. Try again.";
const q = { id: "q1" } as QuizQuestionWithChoices;
const props = {
  flagged: [q],
  bank: [q],
  sourcePdfs: [],
  counts: { flagged: 1, bank: 1, skip: 0, partial_emit: 0 },
  activeFilters: {},
};

beforeEach(() => {
  for (const f of Object.values(a)) f.mockReset().mockRejectedValue(new Error("db down"));
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("review failures", () => {
  it.each([
    ["reject one", "flagged"],
    ["accept one", "flagged"],
  ] as const)("%s that fails says so", async (button, tab) => {
    render(<ReviewClient activeTab={tab} {...props} />);
    fireEvent.click(screen.getByText(button));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAIL);
  });

  it("a failed bulk reject says so, with no raw alert", async () => {
    render(<ReviewClient activeTab="flagged" {...props} />);
    fireEvent.click(screen.getByLabelText(/Select all/));
    fireEvent.click(screen.getByText("Reject 1 selected"));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAIL);
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("a failed accept-all says so, with no raw alert", async () => {
    render(<ReviewClient activeTab="bank" {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /accept all/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAIL);
    expect(window.alert).not.toHaveBeenCalled();
  });
});

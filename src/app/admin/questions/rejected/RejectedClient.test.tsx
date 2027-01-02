// @vitest-environment jsdom
// A failed Restore says so with the admin portal's failure line, never the raw error text.
// Every action here is a mock that fails: nothing reaches a database, no question is touched.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  actionRestoreRejectedQuestion: vi.fn(),
  actionHardDeleteRejectedQuestion: vi.fn(),
}));
vi.mock("@/app/admin/actions", () => a);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => undefined }));
vi.mock("@/lib/admin/reject-questions", () => ({ archivedRejects: async () => [] }));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({
  selectRejectedQuestions: async () => [{ ...row, domain: "advanced_math" }],
  selectRejectedQuestionCount: async () => 1,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import RejectedClient from "./RejectedClient";
import RejectedQuestionsPage from "./page";

const row = {
  id: "r1",
  original_id: "q1",
  question_snapshot: { question_text: "An invented question" },
  choices_snapshot: [],
  rejected_at: "2026-12-01T00:00:00Z",
  rejected_by_user_id: null,
  rejected_reason: null,
  source_pdf: null,
  source_page: null,
  domain: null,
  subject: null,
  question_preview: "An invented question",
  created_at: "2026-11-01T00:00:00Z",
};

beforeEach(() => {
  a.actionRestoreRejectedQuestion.mockReset().mockRejectedValue(new Error("db detail 42P01"));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("rejected questions", () => {
  it("a failed Restore shows the portal's failure line, not the raw error", async () => {
    render(<RejectedClient rows={[row]} />);
    fireEvent.click(screen.getByRole("button", { name: /restore/i }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("That did not go through. Try again.");
    expect(alert).not.toHaveTextContent("42P01");
    expect(a.actionHardDeleteRejectedQuestion).not.toHaveBeenCalled();
  });

  it("draws the math of a rejected question", () => {
    const { container } = render(
      <RejectedClient
        rows={[{ ...row, question_snapshot: { question_text: "What is $\\frac{1}{2}$ of 8?" } }]}
      />
    );
    expect(container.querySelector(".katex")).not.toBeNull();
  });

  it("asks in the portal's own sheet before one is deleted for good", async () => {
    a.actionHardDeleteRejectedQuestion.mockResolvedValue({ deleted: true });
    render(<RejectedClient rows={[row]} />);
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    await sayYes("Delete this question for good?", "Delete it");
    expect(await screen.findByText("Deleted for good.")).toBeInTheDocument();
    expect(a.actionHardDeleteRejectedQuestion).toHaveBeenCalledWith("r1");
  });

  it("names the area of a question in words", async () => {
    render(await RejectedQuestionsPage());
    expect(screen.getByText("Advanced Math")).toBeInTheDocument();
  });
});

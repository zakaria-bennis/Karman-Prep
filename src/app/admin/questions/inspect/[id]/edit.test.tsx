// @vitest-environment jsdom
// Editing one question: a save sends what each field held when he opened it, a refusal keeps his words, and they are
// not thrown away without asking. Made-up question.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const m = vi.hoisted(() => ({ save: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh, push: vi.fn() }) }));
vi.mock("@/app/admin/inspector-actions", () => ({}));
vi.mock("@/app/admin/inspector-edit-actions", () => ({ actionUpdateInspectedQuestion: m.save }));
vi.mock("./_components/ViewMode", () => ({ default: () => <p>as a student sees it</p> }));
vi.mock("./_components/HistoryPane", () => ({ default: () => null }));
vi.mock("./_components/EditForm", () => ({
  default: (p: { form: { hint: string }; setForm: (k: "hint", v: string) => void }) => (
    <textarea
      aria-label="Hint"
      value={p.form.hint}
      onChange={(e) => p.setForm("hint", e.target.value)}
    />
  ),
}));
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import InspectorDetailClient from "./InspectorDetailClient";

const at = (hint: string | null) => (
  <InspectorDetailClient
    question={
      {
        id: "q",
        question_text: "x",
        hint,
        answer_choices: [],
      } as unknown as QuizQuestionWithChoices
    }
    findings={[]}
    history={[]}
    sourceLineage={null}
  />
);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const hint = () => screen.getByLabelText<HTMLTextAreaElement>("Hint");
beforeEach(() => void vi.resetAllMocks());
afterEach(cleanup);

it("is refused with words when another window saved first, and keeps what he typed", async () => {
  m.save.mockResolvedValue({ ok: false, error: "This changed in another window." });
  const { rerender } = render(at(null));
  press("Edit fields");
  fireEvent.change(hint(), { target: { value: "Divide by two" } });
  // the page was read again meanwhile: what he opened still counts
  rerender(at("From the other window"));
  press("Save edits");
  await screen.findByText("This changed in another window.");
  expect(m.save).toHaveBeenCalledWith({
    questionId: "q",
    hint: "Divide by two",
    was: { hint: "" },
  });
  expect(hint().value).toBe("Divide by two");
  // Cancel throws it away only after a yes, and then the newer words are there to edit
  press("Cancel");
  expect(hint().value).toBe("Divide by two");
  await sayYes("Throw away what you typed?", "Throw it away");
  await screen.findByText("as a student sees it");
  press("Edit fields");
  expect(hint().value).toBe("From the other window");
});

it("closes once it is saved", async () => {
  m.save.mockResolvedValue({ ok: true });
  render(at("Old"));
  press("Edit fields");
  fireEvent.change(hint(), { target: { value: "New" } });
  press("Save edits");
  await screen.findByText("Saved 1 change.");
  await waitFor(() => expect(screen.queryByLabelText("Hint")).toBeNull());
});

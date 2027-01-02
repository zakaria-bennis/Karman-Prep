// @vitest-environment jsdom
// The preview stands in the portal's root, never inside the page's glass: a backdrop-filter there would hold its
// "fixed" to the whole list instead of the screen. It takes the keyboard and hands it back.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, expect, it } from "vitest";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import StudentQuestionPreview from "./StudentQuestionPreview";

// fetched when the window opens; here it is there already, so no test waits for its first load
beforeAll(() => import("@/app/admin/bank/AsStudent"), 30_000);

const question = {
  id: "q1",
  subject: "math",
  question_text: "What is 2 + 1?",
  answer_format: "multiple_choice",
  difficulty_level: 2,
  correct_answer: "A",
  answer_choices: [{ id: "a", letter: "A", choice_text: "three", is_correct: true }],
} as unknown as QuizQuestionWithChoices;

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <div data-admin-root="">
      <main data-testid="glass" style={{ backdropFilter: "blur(20px)" }}>
        <button onClick={() => setOpen(true)}>Preview</button>
        {open && <StudentQuestionPreview question={question} onClose={() => setOpen(false)} />}
      </main>
    </div>
  );
}

it("lies over the screen, not in the page, and holds the keyboard until it closes", async () => {
  render(<Page />);
  const button = screen.getByText("Preview");
  button.focus();
  fireEvent.click(button);
  const sheet = screen.getByRole("dialog", { name: "Student preview" });
  const glass = screen.getByTestId("glass");
  expect(glass.contains(sheet)).toBe(false);
  expect(sheet.parentElement).toHaveAttribute("data-admin-root");
  expect(document.activeElement).toBe(sheet);
  expect(glass).toHaveAttribute("inert");
  await waitFor(() => expect(sheet).toHaveTextContent("What is 2 + 1?"));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(glass).not.toHaveAttribute("inert");
  expect(document.activeElement).toBe(button);
});

const shown = (more: object) =>
  render(
    <StudentQuestionPreview
      question={{ ...question, ...more } as QuizQuestionWithChoices}
      onClose={() => {}}
    />
  );

it("draws an imported question's own table, kept as a figure spec", async () => {
  shown({ figure_kind: null, figure_spec: { type: "table", title: "Sales", parts: [] } });
  const sheet = screen.getByRole("dialog");
  await waitFor(() =>
    expect(sheet.querySelector('[data-ink-figure="q1:figure"]')?.childElementCount).toBe(1)
  );
  expect(sheet).not.toHaveTextContent("is missing");
});

it("says so when the import marked a figure and kept none", () => {
  shown({ figure_kind: "image" });
  expect(screen.getByRole("dialog")).toHaveTextContent("The figure is missing.");
});

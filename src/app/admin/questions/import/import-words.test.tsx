// @vitest-environment jsdom
// What a file of questions becomes, said alike on the import page, in its result and on the question's own line: it
// is in the bank and no student gets it, for it is not published. Made-up questions.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ import: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/admin/actions", () => ({ actionBulkImport: m.import }));
import { memorySupabase } from "@/test/memory-supabase";
import { NO_STUDENT, reachOf } from "@/lib/admin/reach";
import { importQuestion } from "@/lib/question-bank/import-core";
import BankImportClient from "./BankImportClient";

const ROW = {
  question_text: "What is 2?",
  correct_answer: "A",
  domain: "algebra",
  difficulty: "4",
  explanation_text: "It is 2.",
};
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(cleanup);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const box = () => screen.getByLabelText<HTMLTextAreaElement>("CSV or JSON");
const paste = (rows: object[]) => {
  press("Paste CSV");
  fireEvent.change(box(), { target: { value: JSON.stringify(rows) } });
  press("Parse pasted CSV");
};
const result = (over: object) => ({
  inserted: 0,
  skipped_duplicates: 0,
  flagged_for_review: 0,
  errored: 0,
  errors: [],
  ...over,
});

it("says before, and in the result, that no student gets them until they are published", async () => {
  render(<BankImportClient />);
  expect(document.body).toHaveTextContent("no student gets them until they are published");
  expect(document.body).not.toHaveTextContent(/no lesson, so/);
  paste([ROW]);
  expect(screen.getByText("Preview: 1 question")).toBeTruthy();
  expect(screen.getByText("1 question, none flagged")).toBeTruthy();
  m.import.mockResolvedValue(result({ inserted: 1, skipped_duplicates: 1 }));
  press("Import 1 question");
  const said = await screen.findByRole("status");
  expect(said).toHaveTextContent("Imported 1 question");
  expect(said).toHaveTextContent(
    "1 question in the bank. No student gets it yet: it is not published."
  );
  expect(said).toHaveTextContent("1 question skipped, already in the bank.");
  expect(said).not.toHaveTextContent(/live/);
  await waitFor(() => expect(window.sessionStorage.length).toBe(0));
});

it("does not call a file imported when nothing came in", async () => {
  render(<BankImportClient />);
  paste([ROW, ROW]);
  m.import.mockResolvedValue(result({ skipped_duplicates: 2 }));
  press("Import 2 questions");
  expect(await screen.findByRole("status")).toHaveTextContent("Nothing was imported");
});

it("names the row and the field that the import would refuse, before anything is called accepted", () => {
  render(<BankImportClient />);
  paste([ROW, { ...ROW, difficulty: undefined }]);
  expect(screen.getByText("Row 2: difficulty is missing or not right.")).toBeTruthy();
  expect(screen.queryByText(/^Preview/)).toBeNull();
});

it("keeps what he pasted for when he comes back", () => {
  render(<BankImportClient />);
  press("Paste CSV");
  fireEvent.change(box(), { target: { value: "question_text,correct" } });
  cleanup();
  render(<BankImportClient />);
  expect(box().value).toBe("question_text,correct");
});

describe("the rule itself", () => {
  // both ways a student could get one: by its skill in practice, and by its lesson
  it.each([null, "linear-equations-one-variable"])(
    "an imported question with the skill %s reaches no student",
    async (concept_slug) => {
      const tables = { quiz_questions: [], answer_choices: [] } as Record<string, never[]>;
      const made = await importQuestion(
        memorySupabase(tables).client as never,
        {
          ...ROW,
          question_format: "numeric_entry",
          correct_answer: "2",
          explanation_text: "It is 2.",
          concept_slug,
        } as never
      );
      expect(made.errors).toEqual([]);
      const row = tables.quiz_questions[0] as { publish_status: string };
      expect(row.publish_status).toBe("draft");
      // the database works is_live out: accepted and not archived
      expect(reachOf({ ...row, is_live: true, servable: true, pool: "practice" })).toBe(NO_STUDENT);
    }
  );

  it("one word for every question no student gets, generated ones too", () => {
    const live = {
      is_live: true,
      servable: true,
      pool: "practice",
      publish_status: "publish_ready",
    };
    expect(reachOf(live)).toBe("Live for practice");
    expect(reachOf({ ...live, pool: "test" })).toBe("Held for exams");
    expect(reachOf({ ...live, servable: false })).toBe(NO_STUDENT);
    expect(reachOf({ ...live, is_live: false })).toBe(NO_STUDENT);
    expect(reachOf({ ...live, archived_at: "2026-12-01" })).toBe("Archived");
  });
});

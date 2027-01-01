// @vitest-environment jsdom
// The archive has a way out, and its link says what it does.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => undefined }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c_admin" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ requireRole: async () => true }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/components/admin/SourcePdfFilter", () => ({ default: () => null }));
vi.mock("./PreviewClient", () => ({ default: () => null }));
vi.mock("@/lib/supabase/queries/quiz/source-lineage", () => ({
  selectSourceLineageForQuestions: async () => ({}),
}));
vi.mock("@/lib/supabase/queries/quiz/source-pdfs", () => ({ sourcePdfList: async () => [] }));
vi.mock("@/lib/supabase/queries/quiz/question-pages", () => ({
  selectQuestionPage: async () => ({ rows: [], total: 0, page: 1, pages: 1, from: 0 }),
}));
import Page from "./page";

it.each([
  [{}, "Show archived", "/admin/questions/preview?include_archived=true"],
  [{ include_archived: "true" }, "Hide archived", "/admin/questions/preview"],
  [{ archived_only: "true" }, "Back to all questions", "/admin/questions/preview"],
])("%o", async (at, words, to) => {
  render(await Page({ searchParams: Promise.resolve(at as Record<string, string>) }));
  const links = screen.getAllByRole("link", { name: /archived|all questions/i });
  expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([[words, to]]);
});

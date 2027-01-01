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
vi.mock("./PreviewClient", () => ({
  default: (p: { rejected?: boolean }) => (
    <i data-rejected={p.rejected} data-testid="skills">
      {JSON.stringify(Object.values(p).flat())}
    </i>
  ),
}));
vi.mock("@/lib/supabase/queries/quiz/source-lineage", () => ({
  selectSourceLineageForQuestions: async () => ({}),
}));
vi.mock("@/lib/supabase/queries/quiz/source-pdfs", () => ({ sourcePdfList: async () => [] }));
vi.mock("@/lib/supabase/queries/quiz/question-pages", () => ({
  selectQuestionPage: async (list: { id?: string }) => ({
    ...(list.id ? { rows: [], total: 0, page: 1, pages: 1, from: 0 } : ROWS),
  }),
  skillNames: async () => new Map([["q1", "Linear functions"]]),
}));
const ROWS = vi.hoisted(() => ({
  rows: [{ id: "q1", concept_slug: null }, { id: "q2" }],
  total: 2,
  page: 1,
  pages: 1,
  from: 0,
}));
const m = vi.hoisted(() => ({ rejected: vi.fn(async () => true) }));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({ wasRejected: m.rejected }));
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

it("says once, and truly, whether the archived ones are in the list", async () => {
  const say = async (at: Record<string, string>) => {
    const { container, unmount } = render(await Page({ searchParams: Promise.resolve(at) }));
    const words = container.querySelector("h1 + p")!.textContent!;
    unmount();
    return words;
  };
  expect(await say({})).toBe("2 questions, flagged ones too, without the archived");
  expect(await say({ include_archived: "true" })).toBe(
    "2 questions, flagged ones too, and the archived"
  );
});

it("hands each question the skill practice goes by", async () => {
  render(await Page({ searchParams: Promise.resolve({}) }));
  const words = screen.getByTestId("skills").textContent!;
  expect(words).toContain('"skill":"Linear functions"');
  expect(words).toContain('"skill":null');
});

it("looks an ID that opens nothing up among the rejected ones, and only then", async () => {
  const told = async (at: Record<string, string>) => {
    const { unmount } = render(await Page({ searchParams: Promise.resolve(at) }));
    const word = screen.getByTestId("skills").dataset.rejected;
    unmount();
    return word;
  };
  expect(await told({})).toBe("false");
  expect(m.rejected).not.toHaveBeenCalled();
  expect(await told({ id: "00000000-0000-4000-8000-00000000000a" })).toBe("true");
});

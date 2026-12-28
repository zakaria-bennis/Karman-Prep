/*
 * The practice page's preview of a skill's questions, a few at a time (owner, 2026-12-04: "I need
 * sub second quiz and question launches on all modes and skills"). The page used to carry every
 * question of the skill (672 KB of HTML for one skill) to show one; now it shows the first few and
 * the count, and fetches the next few when the student browses to them.
 */
import type { StudentQuizQuestion } from "@/types/quiz";

/** Questions the page opens with. */
export const PREVIEW_FIRST = 3;
/** Questions each later fetch brings. */
export const PREVIEW_PAGE = 10;

/** A slice of the preview: `questions` start at position `from`; `total` is the whole pool's size.
 *  `error` is set (to words a student may read) when the pool could not be read. */
export type CatalogPreviewPage = {
  questions: StudentQuizQuestion[];
  total: number;
  from: number;
  /** How many of them, from the first, may be browsed; absent when all may. */
  open?: number;
  error?: string;
};

/** The slice of `pool` that starts at `from`: the opening few at 0, a page later on. */
export function previewSlice<T>(pool: readonly T[], from: number): { items: T[]; total: number } {
  const size = from === 0 ? PREVIEW_FIRST : PREVIEW_PAGE;
  return { items: pool.slice(from, from + size), total: pool.length };
}

/** Questions by position, with a fetched page placed at its own positions. */
export function placePage(
  known: readonly (StudentQuizQuestion | undefined)[],
  page: Pick<CatalogPreviewPage, "questions" | "from">
): (StudentQuizQuestion | undefined)[] {
  const next = known.slice();
  page.questions.forEach((question, offset) => {
    next[page.from + offset] = question;
  });
  return next;
}

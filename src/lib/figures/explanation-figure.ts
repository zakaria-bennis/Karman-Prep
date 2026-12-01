// ============================================================
// An explanation's own figure (quiz_questions.explanation_figure).
//
// It is stored in the question figure's format: one FigureSpec, or an ordered
// list of them (engine/spec.ts), so the figure engine that draws a question's
// figure_spec draws this too. Every write goes through this check (the admin
// edit action and scripts/bank/publish-explanations.ts); a student screen
// re-validates when it draws, as it does for figure_spec.
//
// Server and scripts only: it imports the engine's Zod schemas, which student
// pages load lazily (components/learn/figures/engine-loader.tsx).
// ============================================================

import { z } from "zod";
import { parseFigureSpecs, type FigureSpec } from "./engine/spec";

export type ExplanationFigureResult =
  | { ok: true; value: FigureSpec | FigureSpec[] | null }
  | { ok: false; errors: string[] };

/**
 * The value to store for an explanation figure: null (no figure), one FigureSpec, or a list of
 * them as it was given. An invalid figure is refused whole; a partial set is never stored.
 */
export function parseExplanationFigure(input: unknown): ExplanationFigureResult {
  if (input === null || input === undefined) return { ok: true, value: null };
  const parsed = parseFigureSpecs(input);
  if (!parsed.ok) return parsed;
  return { ok: true, value: Array.isArray(input) ? parsed.specs : parsed.specs[0] };
}

/** For server actions: null clears the figure, anything else must be a valid FigureSpec or list. */
export const explanationFigureSchema = z.unknown().superRefine((input, ctx) => {
  const parsed = parseExplanationFigure(input);
  if (!parsed.ok) for (const message of parsed.errors) ctx.addIssue({ code: "custom", message });
});

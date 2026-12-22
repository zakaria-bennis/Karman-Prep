"use client";
// The explanation of the question on screen, shared by everything that shows a part of it: the words
// lit in the passage (MarkLayer), the few words on each wrong choice (Choices) and the pane itself
// (Explanation). The step a student is on, and whether the full steps are open, live here, so a step
// can light its own words across the screen.
import { createContext, useContext, useMemo, useState } from "react";
import { explanationView } from "@/lib/explanations/explain";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import type { ExplanationView } from "@/lib/explanations/view";
import type { StudentQuizReview } from "@/types/quiz";

const kept = new WeakMap<object, { q: ExplainedQuestion; view: ExplanationView | null }>();

/** The view of a question's review, worked out once for as long as the review lives. */
export function viewOf(
  q: ExplainedQuestion,
  review: StudentQuizReview,
  skill?: string | null
): ExplanationView | null {
  const hit = kept.get(review);
  if (hit && hit.q === q) return hit.view;
  const view = explanationView(q, review, skill);
  kept.set(review, { q, view });
  return view;
}

export type Explained = {
  q: ExplainedQuestion;
  correct: string;
  view: ExplanationView;
  /** The full step by step is open. */
  open: boolean;
  setOpen(open: boolean): void;
  /** The stop the student is on, while it is open. */
  stop: number | null;
  setStop(stop: number): void;
  /** A quote pressed in the short view: the passage scrolls to it. `n` counts the presses. */
  asked: { quote: string; n: number } | null;
  show(quote: string): void;
};

const Context = createContext<Explained | null>(null);
export const useExplained = () => useContext(Context);
export const ExplainedProvider = Context.Provider;

type Place = { id: string; open: boolean; stop: number; asked: Explained["asked"] };

/** What ExplainedProvider is given: null when there is nothing to explain yet, or the explanation is
 *  not one a drawing can be made of (it is then shown as plain text). Another question starts with its
 *  steps closed. */
export function useExplainedQuestion(
  id: string,
  q: ExplainedQuestion | null | undefined,
  review: StudentQuizReview | null | undefined,
  skill?: string | null
): Explained | null {
  const [place, setPlace] = useState<Place>({ id, open: false, stop: 0, asked: null });
  const view = q && review ? viewOf(q, review, skill) : null;
  return useMemo<Explained | null>(() => {
    if (!q || !review || !view) return null;
    const here: Place = place.id === id ? place : { id, open: false, stop: 0, asked: null };
    return {
      q,
      correct: review.correct_answer,
      view,
      open: here.open,
      setOpen: (open) => setPlace({ ...here, open }),
      stop: here.open ? here.stop : null,
      setStop: (stop) => setPlace({ ...here, stop, asked: null }),
      asked: here.asked,
      show: (quote) => setPlace({ ...here, asked: { quote, n: (here.asked?.n ?? 0) + 1 } }),
    };
  }, [id, q, review, view, place]);
}

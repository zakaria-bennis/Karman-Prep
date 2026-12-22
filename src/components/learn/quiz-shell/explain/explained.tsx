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
function viewOf(q: ExplainedQuestion, review: StudentQuizReview): ExplanationView | null {
  const hit = kept.get(review);
  if (hit && hit.q === q) return hit.view;
  const view = explanationView(q, review);
  kept.set(review, { q, view });
  return view;
}

export type Explained = {
  q: ExplainedQuestion;
  correct: string;
  /** The student's own answer, when it was wrong. */
  mine: string | null;
  view: ExplanationView;
  /** The full step by step is open. */
  open: boolean;
  setOpen(open: boolean): void;
  /** Why each of the other choices is wrong is showing, on the choices. */
  others: boolean;
  setOthers(others: boolean): void;
  /** The stop the student is on, while it is open. */
  stop: number | null;
  setStop(stop: number): void;
  /** A quote pressed in the short view: the passage scrolls to it. `n` counts the presses. */
  asked: { quote: string; n: number } | null;
  show(quote: string): void;
  /** While the student works through it on a phone, the sheet it is on comes up to make room: where its
   *  top should sit, as a share of the screen (QuestionArea). The steps leave some of the question in
   *  sight, unless a figure builds with them, for that figure is the question's own drawn again; the
   *  calculator needs nearly all of it. */
  top: number | null;
  raise(top: number): void;
};

const Context = createContext<Explained | null>(null);
export const useExplained = () => useContext(Context);
export const ExplainedProvider = Context.Provider;

export const FOR_STEPS = 0.34;
const FOR_FIGURE = 0.1;
export const FOR_CALCULATOR = 0.2;

type Place = { id: string } & Pick<Explained, "open" | "others" | "asked" | "top"> & {
    stop: number;
  };
const start = (id: string): Place => ({
  id,
  open: false,
  others: false,
  stop: 0,
  asked: null,
  top: null,
});

/** What ExplainedProvider is given: null when there is nothing to explain yet, or the explanation is
 *  not one a drawing can be made of (it is then shown as plain text). Another question starts with its
 *  steps closed. */
export function useExplainedQuestion(
  id: string,
  q: ExplainedQuestion | null | undefined,
  review: StudentQuizReview | null | undefined
): Explained | null {
  const [place, setPlace] = useState<Place>(() => start(id));
  const view = q && review ? viewOf(q, review) : null;
  return useMemo<Explained | null>(() => {
    if (!q || !review || !view) return null;
    const here: Place = place.id === id ? place : start(id);
    const higher = (top: number) => Math.min(top, here.top ?? 1);
    return {
      q,
      correct: review.correct_answer,
      mine: review.isCorrect ? null : review.studentAnswer || null,
      view,
      open: here.open,
      setOpen: (open) =>
        setPlace({
          ...here,
          open,
          top: open ? higher(view.stages.length ? FOR_FIGURE : FOR_STEPS) : here.top,
        }),
      others: here.others,
      setOthers: (others) => setPlace({ ...here, others }),
      stop: here.open ? here.stop : null,
      setStop: (stop) => setPlace({ ...here, stop, asked: null }),
      asked: here.asked,
      top: here.top,
      raise: (top) => {
        if (higher(top) !== here.top) setPlace({ ...here, top: higher(top) });
      },
      show: (quote) => setPlace({ ...here, asked: { quote, n: (here.asked?.n ?? 0) + 1 } }),
    };
  }, [id, q, review, view, place]);
}

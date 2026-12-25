"use client";
// The explanation of the question on screen, shared by everything that shows a part of it: the pieces of
// the question that are lit (MarkLayer), the choices (Choices), the figure, and the panel that says it all
// (Panel). Which part of it is in hand lives here, so a step can light the question across the screen.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { guideFor, type Guide, type GuideStep, type Tone } from "@/lib/explanations/guide";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import { isSatShortenedDecimal, parseNumericAnswer } from "@/lib/numeric-answer";
import type { StudentQuizReview } from "@/types/quiz";
import { BlankFillContext } from "../../blank-fill";

const kept = new WeakMap<object, { q: ExplainedQuestion; guide: Guide | null }>();

/** The guide of a question's review, worked out once for as long as the review lives. */
function guideOf(q: ExplainedQuestion, review: StudentQuizReview): Guide | null {
  const hit = kept.get(review);
  if (hit && hit.q === q) return hit.guide;
  const guide = guideFor(q, review);
  kept.set(review, { q, guide });
  return guide;
}

export type Explained = {
  q: ExplainedQuestion;
  guide: Guide;
  correct: string;
  right: boolean;
  /** The wrong answer whose reason is showing: a letter, or an answer as it was typed. */
  about: string | null;
  /** 0 is why an answer is wrong; the steps count from 1. */
  stop: number;
  /** What the question shows now, and what it had colored one step ago. */
  now: Partial<GuideStep>;
  was: Record<string, Tone> | undefined;
  /** The student has tapped something: until then the page is not moved for them. */
  touched: boolean;
  /** What is read beside the figure before any step: why an answer is wrong, and the lines typed so far. */
  words: string;
  go(stop: number): void;
  explain(answer: string): void;
  /** The calculator types by itself: the line in hand lights the phrase it comes from. */
  setLine(typed: number): void;
  /** The student has asked for the next line: the lights are the calculator's again. */
  follow(): void;
  /** The calculator is what is open, not the steps. */
  keys: boolean;
  setKeys(keys: boolean): void;
  /** Where the top of the panel sits on a phone, as a share of the screen. */
  top: number;
};

const Context = createContext<Explained | null>(null);
export const useExplained = () => useContext(Context);
const bare = (text: string) =>
  text
    .replace(/<\/?i>|\[\[\/?i\]\]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .trim();

/** Shares the explanation with everything that draws the question, and says what stands in its blank. */
export function ExplainedProvider({
  value,
  children,
}: {
  value: Explained | null;
  children: ReactNode;
}) {
  const words = value?.now.fill;
  // the choice's own markup comes with it: a title in italics stays in italics in the blank
  const text =
    value?.q.answer_choices.map((c) => c.choice_text).find((t) => bare(t) === bare(words ?? "")) ??
    words;
  const bad = value?.stop === 0;
  const fill = useMemo(
    () => (words && text ? ({ text, tone: bad ? "bad" : "good" } as const) : null),
    [words, text, bad]
  );
  return (
    <Context.Provider value={value}>
      <BlankFillContext.Provider value={fill}>{children}</BlankFillContext.Provider>
    </Context.Provider>
  );
}

/** Half the screen for the words; the calculator needs more. */
const FOR_WORDS = 0.5;
const FOR_CALCULATOR = 0.24;

type Place = {
  id: string;
  stop: number | null;
  about: string | null;
  line: number;
  keys: boolean | null;
  touched: boolean;
  /** The student is reading why an answer is wrong: the calculator types on without taking the lights. */
  reading: boolean;
};
const start = (id: string): Place => ({
  id,
  stop: null,
  about: null,
  line: 0,
  keys: null,
  touched: false,
  reading: false,
});

/** The student's answer as the guide names it: 7.75 is the slip written for 31/4. */
function slipOf(guide: Guide, q: ExplainedQuestion, answer: string | null): string | null {
  if (!answer || guide.wrong[answer] || q.answer_format === "multiple_choice")
    return answer || null;
  const typed = parseNumericAnswer(answer);
  if (typed === null) return answer;
  const same = (slip: string) => {
    const value = parseNumericAnswer(slip);
    return (
      value !== null && (Math.abs(value - typed) < 1e-9 || isSatShortenedDecimal(answer, slip))
    );
  };
  return Object.keys(guide.wrong).find(same) ?? answer;
}

/** What is lit while the calculator types: the line's own pieces, and in red what is wrong with the answer
 *  whose reason still stands above it. */
const withFault = (line: Record<string, Tone>, fault: Record<string, Tone> | undefined) => ({
  ...Object.fromEntries(Object.entries(fault ?? {}).filter(([, tone]) => tone === "bad")),
  ...line,
});

/** What ExplainedProvider is given: null when there is nothing to explain yet, or the explanation is one no
 *  guide can be made of (it is then shown as plain text). It opens with its first part already lit, so the
 *  tie between the words and the question is seen before anything is tapped. */
export function useExplainedQuestion(
  id: string,
  q: ExplainedQuestion | null | undefined,
  review: StudentQuizReview | null | undefined
): Explained | null {
  const [place, setPlace] = useState<Place>(() => start(id));
  const guide = q && review ? guideOf(q, review) : null;
  // the calculator says where it is whenever it moves, so this one never changes under it
  const setLine = useCallback(
    (line: number) =>
      setPlace((p) => {
        const here = p.id === id ? p : start(id);
        return here.line === line ? p : { ...here, line };
      }),
    [id]
  );
  const follow = useCallback(() => setPlace((p) => (p.reading ? { ...p, reading: false } : p)), []);
  return useMemo<Explained | null>(() => {
    if (!q || !review || !guide) return null;
    const here = place.id === id ? place : start(id);
    const correct = review.correct_answer;
    const mine = review.isCorrect ? null : slipOf(guide, q, review.studentAnswer);
    const told = mine !== null && guide.wrong[mine] ? mine : null;
    const about = here.about ?? told;
    const stop = here.stop ?? (told ? 0 : 1);
    const keys = here.keys ?? guide.calculator.length > 0; // the faster way first
    const typed = keys && here.line && !here.reading ? guide.calculator[here.line - 1] : undefined;
    const reason: Partial<GuideStep> = (about !== null && guide.wrong[about]) || {};
    const go = (to: number) =>
      setPlace({ ...here, stop: to, about, line: 0, touched: true, reading: to === 0 });
    return {
      q,
      guide,
      correct,
      right: review.isCorrect,
      about,
      stop,
      now: typed?.tint
        ? { tint: withFault(typed.tint, stop === 0 ? reason.tint : undefined) }
        : stop === 0
          ? reason
          : (guide.steps[stop - 1] ?? {}),
      was: stop > 1 ? guide.steps[stop - 2]?.tint : undefined,
      touched: here.touched,
      words: [
        stop === 0 && about !== null ? (guide.wrong[about]?.say ?? "") : "",
        ...(typed ? guide.calculator.slice(0, here.line).map((l) => l.why) : []),
      ].join(" "),
      go,
      explain: (answer) =>
        answer === correct
          ? go(guide.steps.length)
          : guide.wrong[answer] &&
            setPlace({
              ...here,
              stop: 0,
              about: answer,
              line: 0,
              touched: true,
              reading: true,
            }),
      setLine,
      follow,
      keys,
      setKeys: (next) => setPlace({ ...here, keys: next, line: 0, reading: false }),
      top: keys && guide.calculator.length ? FOR_CALCULATOR : FOR_WORDS,
    };
  }, [id, q, review, guide, place, setLine, follow]);
}

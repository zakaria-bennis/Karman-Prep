/*
 * The one door to an explanation: a question and its review (both as the screen shows them, letters and
 * all) in, the view the screen draws out. An explanation in parts is taken as it says; the bank's plain
 * text is read; null means neither could be, and the plain text is shown whole, as it always was.
 */
import type { StudentQuizReview } from "@/types/quiz";
import { filledSentence, goalOf, transitionIdeas, wordInSentence } from "./drawings";
import { calculatorStops, placed, viewFromText, type ExplainedQuestion } from "./from-text";
import { layoutFor, type ExplanationLayout } from "./layouts";
import type { StructuredExplanation } from "./schema";
import { capital, emptyShort, readParts, type ExplanationView, type Slip } from "./view";

type Reviewed = Pick<
  StudentQuizReview,
  | "correct_answer"
  | "explanation_text"
  | "explanation_per_choice"
  | "desmos_strategy"
  | "explanation_parts"
>;

export function viewFromParts(
  q: ExplainedQuestion,
  e: StructuredExplanation,
  correct: string,
  layout: ExplanationLayout,
  strategy?: string | null
): ExplanationView {
  const right = q.answer_choices.find((c) => c.letter === correct)?.choice_text;
  const at = (step: number | null | undefined) => (step ? step - 1 : null);
  const words = placed(
    (e.marks ?? []).map((m) => ({ quote: m.quote, stop: at(m.step) })),
    q,
    right
  );
  const values = (e.data ?? []).map((d) => ({
    row: d.row,
    column: d.column ?? null,
    value: d.value,
    stop: at(d.step),
  }));
  const short = { ...emptyShort, say: e.short, rule: e.rule ?? null };
  if (right && (layout === "grammar" || layout === "word"))
    short.sentence = filledSentence(q, right) ?? wordInSentence(q, right);
  if (layout === "transition") {
    const drawn = right ? transitionIdeas(q, right) : null;
    short.ideas = e.ideas
      ? {
          first: { label: null, text: e.ideas.first },
          link: { word: drawn?.link.word ?? right ?? null, means: capital(e.ideas.link) },
          second: { label: null, text: e.ideas.second },
        }
      : drawn;
  }
  if (layout === "texts" && e.ideas)
    short.ideas = {
      first: { label: "Text 1", text: e.ideas.first },
      link: { word: null, means: capital(e.ideas.link) },
      second: { label: "Text 2", text: e.ideas.second },
    };
  if (layout === "notes") short.goal = e.goal ?? goalOf(q);
  if (layout === "data") short.values = values.slice(0, 4);
  if (layout === "reading")
    short.quotes = words
      .map((w) => w.quote)
      .filter((quote) => quote.length <= 170)
      .slice(0, 2);
  if (layout === "math") {
    const work = e.steps.flatMap((s) => (s.math ? [{ math: s.math, why: s.title }] : []));
    short.work = work.length > 1 && work.length <= 5 ? work : [];
  }
  if (q.answer_format !== "multiple_choice") short.answer = correct;
  const slips: Partial<Record<string, Slip>> = {};
  for (const [letter, why] of Object.entries(e.wrong ?? {}))
    if (why && letter !== correct) slips[letter] = { few: capital(why), full: capital(why) };
  return {
    layout,
    short,
    stops: [
      ...e.steps.map((s, i) => {
        const name = /[.:!?]$/.test(s.title) ? s.title : `${s.title}.`;
        return {
          n: i + 1,
          label: null,
          text: `${name} ${s.text}`,
          lead: name.length,
          math: s.math ? [s.math] : [],
          bullets: [],
        };
      }),
      ...(e.tip
        ? [{ n: null, label: "Tip", text: capital(e.tip), lead: 0, math: [], bullets: [] }]
        : []),
    ],
    slips,
    words,
    values,
    missed: Object.fromEntries((e.missed ?? []).map((m) => [m.answer, capital(m.text)])),
    stages: (e.stages ?? []).map((s) => ({ stop: s.step - 1, figure: s.figure })),
    calculator: q.subject === "math" ? (e.calculator ?? []) : [],
    calculatorStops: e.calculator?.length ? [] : calculatorStops(strategy),
  };
}

export function explanationView(
  q: ExplainedQuestion,
  review: Reviewed,
  skill?: string | null
): ExplanationView | null {
  const layout = layoutFor(q, skill);
  const parts = readParts(review.explanation_parts);
  if (parts)
    return viewFromParts(
      q,
      parts,
      review.correct_answer,
      parts.layout ?? layout,
      q.subject === "math" ? review.desmos_strategy : null
    );
  try {
    return viewFromText(
      q,
      { ...review, desmos_strategy: q.subject === "math" ? review.desmos_strategy : null },
      layout
    );
  } catch (error) {
    // an odd text must never cost a student the explanation itself
    console.error("[explanations] could not lay one out:", error);
    return null;
  }
}

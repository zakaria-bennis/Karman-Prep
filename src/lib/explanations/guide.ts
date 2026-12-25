/*
 * An explanation as a student sees it (founder, 2026-12-23): why their choice is wrong, the solution a step
 * at a time, and what to do next time. A step lights the question itself: pieces that belong together share
 * a color wherever they stand, what fails turns red, and a choice that is ruled out steps back.
 * Whatever a question was written with becomes this: version 2 of quiz_questions.explanation_parts as it is
 * (./guide-schema.ts), and the older shapes through ./view.ts. Pure, and free of Zod: student screens load it.
 */
import type { StudentQuizReview } from "@/types/quiz";
import { explanationView } from "./explain";
import type { ExplainedQuestion } from "./from-text";
import type { CalculatorStop, ExplanationView, LitValue } from "./view";

/** 1, 2 and 3 are parts that belong together; "no" fails; "good" settles it; "bad" is the mistake. */
export type Tone = 1 | 2 | 3 | "no" | "good" | "bad";

/** A named piece of the question: words copied from it, or a number of its table or graph. */
export type Part =
  | { in: "text" | "text1" | "text2" | "question" | "A" | "B" | "C" | "D"; words: string }
  | { row: string; column: string | null; value: string };

/** What the question shows while something is said. Every key is the name of a part. */
export type Light = {
  tint?: Record<string, Tone>;
  gray?: string[];
  /** A word over a part, or over the "blank", that says what it is: "singular". */
  labels?: Record<string, string>;
  /** What stands in the blank. */
  fill?: string;
  /** A transition in the blank that closes its sentence: it moves to the front of that sentence, which starts
   *  with the part `at`. `lower`: that part's first letter loses its capital. */
  front?: { word: string; at: string; lower?: boolean };
  /** A word in the blank between two commas: it leaves the text. `comma`: one of its commas stays, because the
   *  text needs a comma there without the word, too. */
  without?: string;
  comma?: boolean;
  /** The class of a choice, where this step says more than `kinds` does. */
  kinds?: Record<string, string>;
};
export type GuideStep = Light & {
  /** What the step does, in a few words. */
  lead?: string;
  /** The line of work, in LaTeX; with {1:\(8x\)} in color it brings its own \( \). */
  math?: string;
  say: string;
  /** Every choice ruled out so far. */
  out?: string[];
};
export type GuideLine = CalculatorStop & {
  /** The model picked from the regression menu, as the menu names it. */
  fit?: string;
  /** A point that is pressed to read it; `first` when its line has to be chosen before that. */
  point?: [number, number];
  first?: boolean;
  /** The line is a letter with a value ("r=-38"), and this is its slider. */
  slider?: { min: number; max: number; step: number };
  /** Moves the slider of an earlier line to this value, one step at a time. */
  slide?: number;
  tint?: Record<string, Tone>;
};
export type Guide = {
  parts: Record<string, Part>;
  /** By the letter on screen, or a wrong answer as it is typed. */
  wrong: Record<string, Light & { say: string }>;
  steps: GuideStep[];
  next: string | null;
  /** The class each choice belongs to, at the end of its row. */
  kinds: Record<string, string>;
  meanings: { word: string; means: string }[];
  calculator: GuideLine[];
  /** The calculator in words only (older explanations). */
  keys: GuideStep[];
  stages: ExplanationView["stages"];
  /** Written as a line of work with its reason beside it. */
  sideBySide: boolean;
};

const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const rec = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown) => (Array.isArray(v) ? v.filter(rec) : []);

/** Version 2, read without trusting it: it is written through ./guide-schema.ts, so what does not hold
 *  here was not, and the plain text is shown instead (null). */
export function readGuide(input: unknown): Guide | null {
  if (!rec(input) || input.v !== 2 || !Array.isArray(input.steps) || !input.steps.length)
    return null;
  if (!input.steps.every((s) => rec(s) && str(s.say))) return null;
  const said = <T>(v: unknown) => list(v).filter((x) => str(x.say)) as unknown as T[];
  return {
    parts: (rec(input.parts) ? input.parts : {}) as Guide["parts"],
    wrong: Object.fromEntries(
      said<Light & { say: string; answer: string }>(input.wrong).map(({ answer, ...w }) => [
        answer,
        w,
      ])
    ),
    steps: said<GuideStep>(input.steps),
    next: str(input.next) ? input.next : null,
    kinds: (rec(input.kinds) ? input.kinds : {}) as Guide["kinds"],
    meanings: list(input.meanings).filter(
      (m) => str(m.word) && str(m.means)
    ) as unknown as Guide["meanings"],
    calculator: list(input.calculator).filter((c) => str(c.why)) as unknown as GuideLine[],
    keys: [],
    stages: list(input.stages).flatMap((s) =>
      typeof s.step === "number" && rec(s.figure) ? [{ stop: s.step - 1, figure: s.figure }] : []
    ),
    sideBySide: input.steps.some((s) => rec(s) && str(s.math)),
  };
}

const stepOf = ({ lead, text, label, math, bullets }: ExplanationView["stops"][number]) => ({
  lead: lead ? text.slice(0, lead).replace(/[.:]\s*$/, "") : (label ?? undefined),
  say: [text.slice(lead).trim(), ...bullets.map((b) => `• ${b}`)].filter(Boolean).join("\n"),
  math: math.length
    ? math.length > 1
      ? `\\begin{gathered}${math.join("\\\\")}\\end{gathered}`
      : math[0]
    : undefined,
});

/** An older explanation in the same shape: its steps, its few words on each choice, and the words and
 *  numbers it points at, lit on the step that names them. */
export function guideOfView(v: ExplanationView, right: string): Guide | null {
  const parts: Guide["parts"] = {};
  const named: { id: string; stop: number | null }[] = [];
  const add = (id: string, part: Part, stop: number | null) => {
    parts[id] = part;
    named.push({ id, stop });
  };
  const own = /^[A-D]$/.test(right) ? (right as "A") : "text";
  v.words.forEach((w, i) => add(`w${i}`, { in: w.answer ? own : "text", words: w.quote }, w.stop));
  v.values.forEach((d: LitValue, i) =>
    add(`v${i}`, { row: d.row, column: d.column, value: d.value }, d.stop)
  );
  const stops = v.stops.filter((s) => s.label !== "Tip");
  const steps = stops.map((s, i): GuideStep => {
    // what no step names is what the first one is about
    const lit = named.filter((n) => (n.stop === null ? i === 0 : v.stops[n.stop] === s));
    return {
      ...stepOf(s),
      ...(lit.length && { tint: Object.fromEntries(lit.map((n) => [n.id, "good" as const])) }),
    };
  });
  const said = steps.filter((s) => s.say || s.math);
  if (!said.length && v.say) said.push({ say: v.say });
  const wrong = {
    ...Object.fromEntries(Object.entries(v.slips).map(([l, say]) => [l, { say: say ?? "" }])),
    ...Object.fromEntries(Object.entries(v.missed).map(([a, say]) => [a, { say }])),
  };
  if (!said.length && !Object.keys(wrong).length) return null;
  return {
    parts,
    wrong,
    steps: said,
    next: v.stops.find((s) => s.label === "Tip")?.text ?? null,
    kinds: {},
    meanings: [],
    calculator: v.calculator,
    keys: v.calculator.length ? [] : v.calculatorStops.map(stepOf).filter((s) => s.say || s.math),
    stages: v.stages.map((s) => ({
      ...s,
      stop: Math.max(0, stops.indexOf(v.stops[s.stop] ?? stops[0])),
    })),
    sideBySide: false,
  };
}

/** The one door to what a student is shown: null when neither could be read, and the plain text is then
 *  shown whole. */
export function guideFor(
  q: ExplainedQuestion,
  review: Pick<
    StudentQuizReview,
    | "correct_answer"
    | "explanation_text"
    | "explanation_per_choice"
    | "desmos_strategy"
    | "explanation_parts"
  >
): Guide | null {
  const written = readGuide(review.explanation_parts);
  if (written) return written;
  const view = explanationView(q, review);
  return view && guideOfView(view, review.correct_answer);
}

/** What a text says, cut where a color starts and ends: {1:these words} take the color of part 1. The
 *  words may hold math with braces of its own ("{2:\\(\\frac{1}{2}\\)}"), so the piece ends at its own brace. */
export function coloredBits(text: string): { tint?: string; words: string }[] {
  const bits: { tint?: string; words: string }[] = [];
  let from = 0;
  for (const start of text.matchAll(/\{([123]):/g)) {
    if (start.index < from) continue;
    const open = start.index + start[0].length;
    let end = open;
    for (let depth = 1; end < text.length; end++) {
      if (text[end] === "\\") end++;
      else if (text[end] === "{") depth++;
      else if (text[end] === "}" && --depth === 0) break;
    }
    if (end >= text.length || end === open) continue;
    if (start.index > from) bits.push({ words: text.slice(from, start.index) });
    bits.push({ tint: start[1], words: text.slice(open, end) });
    from = end + 1;
  }
  if (from < text.length) bits.push({ words: text.slice(from) });
  return bits;
}

/** Words without the color marks: {1:these words} are these words. */
export const uncolored = (text: string): string =>
  coloredBits(text)
    .map((b) => b.words)
    .join("");

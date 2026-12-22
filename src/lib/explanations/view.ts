/*
 * An explanation as the screen draws it, whichever way it was written: in parts (./schema.ts) or as
 * the bank's plain text (./from-text.ts). Two depths: a short view read in seconds, and every word of
 * the full explanation, one stop at a time. Pure, and free of Zod: student screens load it.
 */
import type { ExplanationLayout } from "./layouts";
import type { StructuredExplanation } from "./schema";
import type { Span } from "./quotes";

/** One stop of the full step by step, in the explanation's own words. */
export type Stop = {
  /** A numbered step's number; null for the rule, a check, a tip. */
  n: number | null;
  /** The name over its words ("Rule", "Check"), when it has one that is not in the words. */
  label: string | null;
  text: string;
  /** How many characters at the start of `text` name the step ("Find the clue."), set bolder. */
  lead: number;
  /** Lines of math on their own under the words. */
  math: string[];
  bullets: string[];
};

/** Where one wrong choice goes wrong: a few words, and all of them. */
export type Slip = { few: string; full: string };

/** Words lit in the passage; `stop` is the stop that points at them. `answer` when they are not there but
 *  in the right answer (choices that are quotations, or the word that does what the notes' goal asks). */
export type LitWords = { quote: string; stop: number | null; answer?: true };
/** A number lit in the table or graph. */
export type LitValue = {
  row: string;
  column: string | null;
  value: string;
  stop: number | null;
};

/** A sentence with the answer put into its blank, or with the word asked about picked out and what
 *  it `means` there. */
export type FilledSentence = {
  before: string;
  fill: string;
  after: string;
  means: string | null;
};
export type Ideas = {
  first: { label: string | null; text: string };
  link: { word: string | null; means: string | null };
  second: { label: string | null; text: string };
};
/** One line of work: what it is now, and what was done to get there. */
export type WorkLine = { math: string; why: string | null };

export type ShortView = {
  /** One or two sentences that settle it. */
  say: string | null;
  rule: string | null;
  sentence: FilledSentence | null;
  ideas: Ideas | null;
  goal: string | null;
  /** Up to two quotes that carry a reading answer. */
  quotes: string[];
  values: LitValue[];
  work: WorkLine[];
  /** A typed answer, said outright (a picked one is green in the question). */
  answer: string | null;
};

export type CalculatorStop = NonNullable<StructuredExplanation["calculator"]>[number];

export type ExplanationView = {
  layout: ExplanationLayout;
  short: ShortView;
  stops: Stop[];
  /** By the letters on screen. */
  slips: Partial<Record<string, Slip>>;
  words: LitWords[];
  values: LitValue[];
  /** What a student who gave this answer is told, by the letter on screen or the answer as typed. */
  missed: Readonly<Record<string, string>>;
  /** The figure from each stop on; the last is the finished one. */
  stages: { stop: number; figure: unknown }[];
  calculator: CalculatorStop[];
  /** The calculator in words only (the bank's desmos_strategy), as stops. */
  calculatorStops: Stop[];
};

/** Which words of a passage each quote covers. */
export type Lit = { spans: Span[]; stop: number | null };

export const emptyShort: ShortView = {
  say: null,
  rule: null,
  sentence: null,
  ideas: null,
  goal: null,
  quotes: [],
  values: [],
  work: [],
  answer: null,
};

export const capital = (s: string): string =>
  /^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s;

const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const rec = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** A stored explanation in parts, read without trusting it: what is not as ./schema.ts says is left
 *  out, and without its short words or any step it is not one (null: the plain text is shown). */
export function readParts(input: unknown): StructuredExplanation | null {
  if (!rec(input) || input.v !== 1 || !str(input.short) || !Array.isArray(input.steps)) return null;
  const steps = input.steps.filter(
    (s): s is { title: string; text: string; math?: string | null } =>
      rec(s) && str(s.title) && str(s.text) && (s.math == null || typeof s.math === "string")
  );
  if (!steps.length || steps.length !== input.steps.length) return null;
  const rows = (v: unknown) => (Array.isArray(v) ? v.filter(rec) : []);
  const step = (v: unknown) => (typeof v === "number" ? v : null);
  const ideas = input.ideas;
  return {
    v: 1,
    layout: (str(input.layout) ? input.layout : null) as ExplanationLayout | null,
    short: input.short,
    rule: str(input.rule) ? input.rule : null,
    goal: str(input.goal) ? input.goal : null,
    tip: str(input.tip) ? input.tip : null,
    ideas:
      rec(ideas) && str(ideas.first) && str(ideas.link) && str(ideas.second)
        ? { first: ideas.first, link: ideas.link, second: ideas.second }
        : null,
    steps,
    marks: rows(input.marks).flatMap((m) =>
      str(m.quote) ? [{ quote: m.quote, step: step(m.step) }] : []
    ),
    data: rows(input.data).flatMap((d) =>
      str(d.row) && str(d.value)
        ? [
            {
              row: d.row,
              column: str(d.column) ? d.column : null,
              value: d.value,
              step: step(d.step),
            },
          ]
        : []
    ),
    wrong: rec(input.wrong)
      ? Object.fromEntries(Object.entries(input.wrong).filter((x) => str(x[1])))
      : {},
    missed: rows(input.missed).flatMap((m) =>
      str(m.answer) && str(m.text) ? [{ answer: m.answer, text: m.text }] : []
    ),
    stages: rows(input.stages).flatMap((s) =>
      typeof s.step === "number" && rec(s.figure) ? [{ step: s.step, figure: s.figure }] : []
    ),
    calculator: rows(input.calculator).flatMap((c) =>
      str(c.why)
        ? [
            {
              why: c.why,
              line: str(c.line) ? c.line : null,
              table: Array.isArray(c.table)
                ? rows(c.table).flatMap((t) =>
                    str(t.name) && Array.isArray(t.values)
                      ? [{ name: t.name, values: t.values.map(String) }]
                      : []
                  )
                : null,
              view:
                rec(c.view) &&
                [c.view.left, c.view.right, c.view.bottom, c.view.top].every(
                  (n) => typeof n === "number" && Number.isFinite(n)
                ) &&
                Number(c.view.right) > Number(c.view.left) &&
                Number(c.view.top) > Number(c.view.bottom)
                  ? (c.view as { left: number; right: number; bottom: number; top: number })
                  : null,
            },
          ]
        : []
    ),
  };
}

/*
 * The bank's plain explanations read into the screen's view (./view.ts). They are written in one house
 * shape (scripts/bank/prompts/explanation-style.md): "What it asks:", numbered steps, "Rule:", "Test:",
 * "Check:", "The answer is ...", "Why the others are wrong:" with a line for each, "Tip:". The short view
 * takes a few of its words; the stops hold every one of them, in order. A text that is not in that shape
 * gives null, and is shown as it always was (ExplanationBody).
 */
import { layoutExplanation, type ExplanationBlock } from "@/lib/quiz/explanation-layout";
import type { StudentQuizQuestion } from "@/types/quiz";
import {
  filledSentence,
  goalOf,
  notesUsed,
  askOf,
  passageTexts,
  transitionIdeas,
  wordInSentence,
} from "./drawings";
import { figureValues, plainValue } from "./figure-values";
import type { ExplanationLayout } from "./layouts";
import { outside, pieces, sentences, shownLength, texOf } from "./math-spans";
import { findQuote } from "./quotes";
import {
  capital,
  emptyShort,
  type ExplanationView,
  type LitValue,
  type LitWords,
  type Slip,
  type Stop,
  type WorkLine,
} from "./view";

/** What an explanation needs of its question: the words, the figure and the choices as shown. */
export type ExplainedQuestion = Pick<
  StudentQuizQuestion,
  | "subject"
  | "answer_format"
  | "question_text"
  | "passage"
  | "passage_a"
  | "passage_b"
  | "passage_intro"
  | "figure_kind"
  | "figure_table_data"
  | "figure_chart_data"
  | "figure_spec"
> & { answer_choices: { letter: string; choice_text: string }[] };
type Question = ExplainedQuestion;

// ---- the full step by step ----

const stop = (s: Partial<Stop>): Stop => ({
  n: null,
  label: null,
  text: "",
  lead: 0,
  math: [],
  bullets: [],
  ...s,
});

/** "Find the clue. The text says ..." or "Subtract 5: 3x = 15": how much of it names the step. */
export function leadOf(text: string): number {
  const at = outside(text, /[.:](?=\s)/);
  if (at < 2) return 0;
  const name = text.slice(0, at);
  const isName =
    shownLength(name) <= 60 &&
    name.split(/\s+/).length <= 9 &&
    /^[A-Z]/.test(name) &&
    !/[;?!“”"]/.test(name) &&
    text.slice(at + 1).trim() !== "";
  return isName ? at + 1 : 0;
}

/** A paragraph that names itself: "Rule: ...", "This sentence: ...". */
const LABEL =
  /^(Rule|The rule|Test|A test|This sentence|These sentences|Goal|The goal|Text 1|Text 2|The clue|Clue|The link|Setup|Watch out|Another way|A faster way|Shortcut|On the calculator|By hand|Remember)\s*:\s*([\s\S]*)$/i;

function stopsOf(blocks: readonly ExplanationBlock[], unplaced: string[]): Stop[] {
  const out: Stop[] = [];
  let n = 0;
  /** Under "Why the others are wrong:": those lines are on the choices, or in `unplaced`. */
  let others = false;
  let heading: string | null = null;
  const add = (s: Stop) => {
    out.push(heading && !s.label ? { ...s, label: heading } : s);
    heading = null;
  };
  for (const b of blocks) {
    if (others && (b.kind === "bullets" || b.kind === "choices")) continue;
    others = b.kind === "heading" && b.text === "Other choices";
    switch (b.kind) {
      case "heading":
        // the others' reasons sit on the choices; those that found no choice are listed here
        if (b.text === "Other choices") {
          if (unplaced.length) add(stop({ label: "Other choices", bullets: unplaced }));
        } else heading = b.text;
        break;
      case "asks":
        add(stop({ label: "What it asks", text: capital(b.text) }));
        break;
      case "para": {
        const named = LABEL.exec(b.text);
        if (named && !named[2].trim()) heading = named[1];
        else if (named) add(stop({ label: named[1], text: capital(named[2]) }));
        else add(stop({ text: b.text }));
        break;
      }
      case "math": {
        const last = out[out.length - 1];
        if (last && !heading) last.math.push(b.tex);
        else add(stop({ math: [b.tex] }));
        break;
      }
      case "steps":
        for (const text of b.items) add(stop({ n: ++n, text, lead: leadOf(text) }));
        break;
      case "bullets": {
        const last = out[out.length - 1];
        if (last && !heading) last.bullets.push(...b.items);
        else add(stop({ bullets: [...b.items] }));
        break;
      }
      case "note":
        add(stop({ label: b.label, text: capital(b.text) }));
        break;
      case "answer":
        add(stop({ label: "Answer", text: b.text }));
        break;
      case "choices":
        break;
    }
  }
  return out;
}

// ---- where each wrong choice goes wrong ----

/** A choice's words as two people would type them: no case, spaces, quote marks or TeX dress. */
function choiceKey(s: string): string {
  return s
    .replace(/\[\[\/?[ui]\]\]|<\/?[ui]>/g, "")
    .replace(/\\(?:left|right|displaystyle|,|!|;|:|quad)(?![a-zA-Z])/g, "")
    .replace(/\\[dt]frac/g, "\\frac")
    .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\(?:text|mathrm)\{([^{}]*)\}/g, "$1")
    .replace(/\\(?:cdot|times)/g, "*")
    .replace(/\{,\}/g, ",")
    .replace(/\\([%$&#])/g, "$1")
    .replace(/\\\(|\\\)/g, "")
    .replace(/(^|[^\\])\$/g, "$1")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[−–—]/g, "-")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/[\s{}]+/g, "")
    .replace(/^["']+|["'.,;:]+$/g, "")
    .toLowerCase();
}

/** The choice a reason is about: named by its letter, its words, or how its words begin. */
export function choiceNamed(
  name: string,
  choices: readonly { letter: string; choice_text: string }[]
): string | null {
  const bare = name.trim();
  const byLetter = /^\(?([A-D])\)?$/.exec(bare)?.[1];
  const exact = choices.filter((c) => choiceKey(c.choice_text) === choiceKey(bare));
  if (exact.length === 1) return exact[0].letter;
  if (byLetter && choices.some((c) => c.letter === byLetter)) return byLetter;
  const start = choiceKey(bare.replace(/(?:…|\.\.\.)["”']?\s*$/, ""));
  if (start.length < 3) return null;
  const begins = choices.filter((c) => choiceKey(c.choice_text).startsWith(start));
  return begins.length === 1 ? begins[0].letter : null;
}

const TRAILS = /(?:;|,\s+(?:which|so|leaving|giving|making)\b|\s+\()/;

/** A reason in a few words: its first sentence, without "this is" in front or the aside behind. */
export function fewWords(reason: string): string {
  let s = (sentences(reason)[0] ?? reason).trim().replace(/[.]$/, "");
  s = s
    .replace(/^(?:this|that|it)\s+(?:is|comes from|would be|results from)\s+(?=\S)/i, "")
    .replace(/^this\s+(?=(?!was\b|has\b|choice|answer|option|word|value|number)[a-z]+s\b)/i, "")
    .replace(/^because\s+/i, "");
  const cut = outside(s, TRAILS);
  if (cut > 18 && shownLength(s) > 60) s = s.slice(0, cut);
  return capital(s.trim());
}

const slipOf = (reason: string): Slip => ({ few: fewWords(reason), full: capital(reason.trim()) });

/** "\(17\): this adds 3" or "Faster in cities: the text says": the name, then the reason. */
function namedReason(line: string): { name: string; why: string } | null {
  const at = outside(line, /:(?=\s)/);
  if (at < 1) return null;
  return { name: line.slice(0, at).trim(), why: line.slice(at + 1).trim() };
}

function slipsOf(
  blocks: readonly ExplanationBlock[],
  q: Question,
  correct: string,
  perChoice: Readonly<Record<string, string | undefined>> | null
): { slips: Partial<Record<string, Slip>>; unplaced: string[] } {
  const slips: Partial<Record<string, Slip>> = {};
  const unplaced: string[] = [];
  const place = (name: string, why: string, line: string) => {
    const letter = choiceNamed(name, q.answer_choices);
    if (letter && letter !== correct && !slips[letter] && why) slips[letter] = slipOf(why);
    else unplaced.push(line);
  };
  let others = false;
  for (const b of blocks) {
    if (b.kind === "heading") others = b.text === "Other choices";
    else if (b.kind === "choices")
      for (const c of b.items)
        place(c.choice.replace(/^[“"]|[”"]$/g, ""), c.text, `${c.choice}: ${c.text}`);
    else if (b.kind === "bullets" && others)
      for (const line of b.items) {
        const named = namedReason(line);
        if (named) place(named.name.replace(/^[“"]|[”"]$/g, ""), named.why, line);
        else unplaced.push(line);
      }
  }
  for (const [letter, why] of Object.entries(perChoice ?? {}))
    if (why && letter !== correct && !slips[letter]) slips[letter] = slipOf(why);
  return { slips, unplaced };
}

// ---- what is lit ----

const saidTwice = (text: string, word: string) =>
  text.toLowerCase().split(word.toLowerCase().replace(/[.,;:]$/, "")).length > 2;

/** Words in quote marks that stand in the passage (or in the right answer, when the choices are
 *  quotations), each with the stop that quotes them. */
function litWords(stops: readonly Stop[], q: Question, right: string | undefined): LitWords[] {
  const texts = [...passageTexts(q), right].filter((t): t is string => !!t);
  const out: LitWords[] = [];
  const answers = new Set(q.answer_choices.map((c) => choiceKey(c.choice_text)));
  stops.forEach((s, i) => {
    if (s.label === "Answer" || s.label === "Tip" || s.label === "What it asks") return;
    for (const m of s.text.matchAll(/“([^”]+)”|"([^"]+)"/g)) {
      const quote = (m[1] ?? m[2]).trim();
      if (quote.length < 3 || answers.has(choiceKey(quote))) continue;
      if (out.some((o) => o.quote === quote)) continue;
      // one word on its own ("but") is lit only where there is just one of it
      const alone = !/\s/.test(quote);
      const found = texts.filter((t) => findQuote(t, quote));
      if (found.length && !(alone && (found.length > 1 || saidTwice(found[0], quote))))
        out.push({ quote, stop: i });
    }
  });
  return placed(out.slice(0, 8), q, right);
}

/** Each quote told where it stands: words that only the right answer has are lit there. */
export function placed(words: LitWords[], q: Question, right: string | undefined): LitWords[] {
  const texts = [...passageTexts(q), askOf(q)];
  return words.map((w) =>
    right && !texts.some((t) => findQuote(t, w.quote)) && findQuote(right, w.quote)
      ? { ...w, answer: true }
      : w
  );
}

/** Numbers of the table or graph that the steps read out, named by their row. */
function litValues(stops: readonly Stop[], q: Question): LitValue[] {
  const all = figureValues(q);
  if (!all.length) return [];
  const out: LitValue[] = [];
  stops.forEach((s, i) => {
    if (s.label === "Answer" || s.label === "Tip") return;
    const text = plainValue(s.text);
    const numbers = new Set(
      (s.text.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
    );
    for (const v of all) {
      const row = plainValue(v.row);
      const number = plainValue(v.value).replace(/[%$]/g, "");
      if (!/\d/.test(number) || !numbers.has(Number(number)) || row.length < 2) continue;
      if (!text.includes(row)) continue;
      const twin = all.some(
        (o) => o !== v && plainValue(o.row) === row && plainValue(o.value) === plainValue(v.value)
      );
      if (twin && !(v.column && text.includes(plainValue(v.column)))) continue;
      if (out.some((o) => o.row === v.row && o.column === v.column)) continue;
      out.push({ row: v.row, column: v.column, value: v.value, stop: i });
    }
  });
  // so many that nothing stands out: nothing is lit
  return out.length <= 6 ? out : [];
}

// ---- the short view ----

const RELATION = /(?:^|[^\\a-z])(?:=|<|>)|\\(?:leq?|geq?|approx|neq?|lt|gt)(?![a-z])|[≤≥≈≠]/;

/** The line of work a math step ends on, and what was done to get it. */
function workOf(s: Stop): WorkLine | null {
  const lines = pieces(s.text).filter((p) => p.math && RELATION.test(texOf(p.text)));
  const own = s.math.filter((m) => RELATION.test(m));
  const tex = own.length ? own[own.length - 1] : lines.length ? texOf(lines[0].text) : null;
  if (!tex || tex.length > 90 || /\\begin|\\\\/.test(tex)) return null;
  const name = s.lead ? s.text.slice(0, s.lead).replace(/[.:]$/, "") : null;
  return { math: tex, why: name && shownLength(name) <= 44 ? name : null };
}

/** Where the last step comes out ("$-14 = 7u$, so $u = -2$"), when its line of work stops short of it. */
function comesOut(s: Stop | undefined, after: WorkLine | undefined): WorkLine[] {
  if (!s || !after || s.math.length) return [];
  const math = pieces(s.text).filter((p) => p.math);
  const end = math.length > 1 ? texOf(math[math.length - 1].text) : "";
  const letterIs = /^[A-Za-z](?:_\{?\w+\}?)?\s*=\s*\S/;
  return letterIs.test(end) && end !== after.math && !letterIs.test(after.math)
    ? [{ math: end, why: null }]
    : [];
}

/** A step's own words without its name, as one or two sentences. */
function sayOf(s: Stop | undefined): string | null {
  if (!s) return null;
  const all = sentences(s.text.slice(s.lead).trim() || s.text);
  let say = "";
  for (const one of all) {
    if (say && shownLength(say + one) > 200) break;
    say += one;
    if (shownLength(say) > 110) break;
  }
  return capital(say.trim()) || null;
}

/** A step's last sentence: where its reasoning comes out. */
function closing(s: Stop | undefined): string | null {
  const all = s ? sentences(s.text.slice(s.lead).trim()) : [];
  return all.length ? capital(all[all.length - 1].trim()) : null;
}

/** "Text 1 says ..." and "Text 2 says ...", each in a sentence of its own. */
function textIdeas(stops: readonly Stop[]) {
  const all = stops.flatMap((s) =>
    s.label === "Text 1" || s.label === "Text 2"
      ? [`${s.label} ${s.text}`]
      : sentences(s.text.slice(s.lead).trim())
  );
  const about = (one: string, other: string) =>
    all.find((t) => t.includes(one) && !t.includes(other))?.trim() ?? null;
  const first = about("Text 1", "Text 2");
  const second = about("Text 2", "Text 1");
  return first && second && shownLength(first) <= 220 && shownLength(second) <= 220
    ? {
        first: { label: "Text 1", text: first },
        link: { word: null, means: null },
        second: { label: "Text 2", text: second },
      }
    : null;
}

export function viewFromText(
  q: Question,
  review: {
    explanation_text: string | null | undefined;
    explanation_per_choice?: unknown;
    desmos_strategy?: string | null;
    correct_answer: string;
  },
  layout: ExplanationLayout
): ExplanationView | null {
  const source = review.explanation_text?.trim();
  if (!source) return null;
  const blocks = layoutExplanation(source);
  const perChoice = (review.explanation_per_choice ?? null) as Record<
    string,
    string | undefined
  > | null;
  const { slips, unplaced } = slipsOf(blocks, q, review.correct_answer, perChoice);
  const stops = stopsOf(blocks, unplaced);
  // the house shape has numbered steps, or a rule and what it means here; anything else is not read
  const numbered = stops.filter((s) => s.n !== null);
  const rule = stops.find((s) => /^(the )?rule$/i.test(s.label ?? ""));
  if (!numbered.length && !rule) return null;

  const right = q.answer_choices.find((c) => c.letter === review.correct_answer)?.choice_text;
  const words = litWords(stops, q, right);
  const values = litValues(stops, q);
  const last = numbered[numbered.length - 1];
  const short = { ...emptyShort };
  switch (layout) {
    case "grammar":
      short.rule = rule ? sayOf(rule) : null;
      short.sentence = right ? filledSentence(q, right) : null;
      if (!short.rule) short.say = sayOf(last);
      break;
    case "word":
      short.sentence = right ? (filledSentence(q, right) ?? wordInSentence(q, right)) : null;
      short.say = sayOf(last ?? rule);
      break;
    case "transition":
      short.ideas = right ? transitionIdeas(q, right) : null;
      // the two ideas are drawn; what is left to say is how the first step sums them up
      short.say = short.ideas ? closing(numbered[0]) : sayOf(last);
      break;
    case "texts":
      short.ideas = textIdeas(stops);
      short.say = sayOf(last);
      break;
    case "notes":
      short.goal = goalOf(q);
      short.say = sayOf(last);
      if (right) words.push(...notesUsed(q, right).map((quote) => ({ quote, stop: null })));
      break;
    case "data":
      short.values = values.length > 1 ? values.slice(0, 4) : [];
      // what the claim needs, then the numbers that show it
      short.say = sayOf(short.values.length ? numbered[0] : last);
      break;
    case "reading":
      short.quotes = words
        .map((w) => w.quote.replace(/[.,;:]$/, ""))
        .filter((quote) => quote.length <= 170)
        .slice(0, 2);
      short.say = sayOf(last);
      break;
    case "math": {
      const work = numbered.flatMap((s) => workOf(s) ?? []);
      if (work.length < 5 && last && workOf(last))
        work.push(...comesOut(last, work[work.length - 1]));
      // two lines or more tell the story; one line alone is said in words
      short.work = work.length > 1 && work.length <= 5 ? work : [];
      // the last step's words finish what the lines leave open
      if (!short.work.length || (last && !workOf(last))) short.say = sayOf(last);
      if (!short.work.length) {
        short.values = values.length > 1 ? values.slice(0, 4) : [];
      }
      break;
    }
  }
  if (q.answer_format !== "multiple_choice") {
    const said = blocks.find((b) => b.kind === "answer");
    short.answer = said && said.kind === "answer" ? said.text : review.correct_answer;
  }
  // nothing short to say: the whole text is shown instead
  if (!short.say && !short.rule && !short.work.length) return null;
  return {
    layout,
    short,
    stops,
    slips,
    words,
    values,
    missed: {},
    stages: [],
    calculator: [],
    calculatorStops: calculatorStops(review.desmos_strategy),
  };
}

/** The bank's calculator notes as steps, one to a line or a sentence. */
export function calculatorStops(text: string | null | undefined): Stop[] {
  if (!text?.trim()) return [];
  const blocks = layoutExplanation(text);
  const own = stopsOf(blocks, []);
  if (own.length > 1) return own;
  let n = 0;
  return sentences(text.trim()).map((s) => stop({ n: ++n, text: s.trim() }));
}

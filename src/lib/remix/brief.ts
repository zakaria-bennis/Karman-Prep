/*
 * A question as the writer and the readers see it: its words, its answer, and its figure as numbers. Pure.
 */
import { tableDataToSpecs } from "@/lib/figures/engine/from-table-data";
import { chartDataToSpec } from "@/lib/figures/engine/from-chart-data";
import { parseFigureSpecs, type FigureSpec } from "@/lib/figures/engine/spec";
import { guideFor, type Guide } from "@/lib/explanations/guide";
import { tellGuide } from "@/lib/explanations/tell";
import { skill72 } from "@/lib/skills/ids72";
import type { QuizQuestionWithChoices } from "@/types/quiz";

export type RemixSource = Pick<
  QuizQuestionWithChoices,
  | "id"
  | "subject"
  | "question_text"
  | "answer_format"
  | "correct_answer"
  | "difficulty_level"
  | "passage_intro"
  | "passage"
  | "passage_a"
  | "passage_b"
  | "explanation_text"
  | "explanation_per_choice"
  | "desmos_strategy"
  | "hint"
  | "image_url"
  | "image_alt"
  | "figure_kind"
  | "figure_table_data"
  | "figure_chart_data"
  | "figure_geometry_data"
  | "figure_spec"
  | "figure_svg"
> & {
  answer_choices: Pick<
    QuizQuestionWithChoices["answer_choices"][number],
    "letter" | "choice_text" | "choice_table_data" | "choice_figure_spec"
  >[];
  skill72: string;
  /** The explanation in parts, where it was written so. */
  explanation_parts?: unknown;
};

export type SourceFigure =
  | { kind: "none" }
  /** Known as numbers: the new figure is the same kind with new ones. */
  | { kind: "specs"; specs: FigureSpec[] }
  /** Known only as a picture (and its geometry, where there is one): the writer looks at it. */
  | { kind: "picture"; url: string | null; geometry: unknown; alt: string | null };

/** `samples` is every point of a curve, redrawn from its formula afterwards: hundreds of numbers the
 *  writer neither needs nor should write. */
const bare = (spec: FigureSpec): FigureSpec => ({
  ...spec,
  parts: spec.parts.map((p) =>
    p.kind === "function" || p.kind === "region" ? { ...p, samples: undefined } : p
  ),
});

/** A stored choice figure without its curves' points; as it is when it is not one the engine knows. */
export function bareChoice(stored: unknown): unknown {
  if (stored == null) return null;
  const parsed = parseFigureSpecs(stored);
  return parsed.ok ? bare(parsed.specs[0]) : stored;
}

/** A question's own figure, or its list of them, the same way. */
export function bareFigure(stored: unknown): unknown {
  if (stored == null) return null;
  const parsed = parseFigureSpecs(stored);
  if (!parsed.ok) return stored;
  const specs = parsed.specs.map(bare);
  return Array.isArray(stored) ? specs : specs[0];
}

export function figureOf(q: RemixSource): SourceFigure {
  try {
    if (q.figure_spec != null) {
      const parsed = parseFigureSpecs(q.figure_spec);
      if (parsed.ok) return { kind: "specs", specs: parsed.specs.map(bare) };
    } else if (q.figure_table_data) {
      return { kind: "specs", specs: tableDataToSpecs(q.figure_table_data) };
    } else if (q.figure_chart_data) {
      return { kind: "specs", specs: [bare(chartDataToSpec(q.figure_chart_data))] };
    }
  } catch {
    // an old figure its converter cannot read is shown as its picture instead
  }
  if (q.image_url || q.figure_geometry_data || q.figure_svg)
    return {
      kind: "picture",
      url: q.image_url?.startsWith("https://") ? q.image_url : null,
      geometry: q.figure_geometry_data ?? null,
      alt: q.image_alt,
    };
  return { kind: "none" };
}

export const drawnChoices = (q: Pick<RemixSource, "answer_choices">): boolean =>
  q.answer_choices.some((c) => c.choice_figure_spec != null);

/** Every word the student reads before the choices, for its length. */
export const readingOf = (q: {
  passage_intro?: string | null;
  passage?: string | null;
  passage_a?: string | null;
  passage_b?: string | null;
  question: string;
}): string =>
  [q.passage_intro, q.passage, q.passage_a, q.passage_b, q.question].filter(Boolean).join("\n\n");
export const wordCount = (t: string): number => (t.match(/[A-Za-z0-9'’]+/g) ?? []).length;

/** Whether there is enough here to work from: a picture nobody can describe is not. */
export function canRemix(q: RemixSource): boolean {
  if (q.answer_choices.some((c) => c.choice_table_data)) return false;
  const f = figureOf(q);
  return f.kind !== "picture" || !!f.url || !!f.geometry;
}

const field = (name: string, value: string | null | undefined) =>
  value?.trim() ? `<${name}>\n${value.trim()}\n</${name}>` : null;

export function questionText(q: {
  passage_intro?: string | null;
  passage?: string | null;
  passage_a?: string | null;
  passage_b?: string | null;
  question: string;
  figure: SourceFigure;
  choices: { letter: string; text: string; figure: unknown }[];
}): string {
  return [
    field("passage_intro", q.passage_intro),
    field("passage", q.passage),
    field("passage_a", q.passage_a),
    field("passage_b", q.passage_b),
    q.figure.kind === "specs"
      ? field(
          "figure_json",
          JSON.stringify(q.figure.specs.length === 1 ? q.figure.specs[0] : q.figure.specs)
        )
      : q.figure.kind === "picture"
        ? field(
            "figure_picture",
            [
              q.figure.url ? "The picture is attached." : null,
              q.figure.alt,
              q.figure.geometry ? JSON.stringify(q.figure.geometry) : null,
            ]
              .filter(Boolean)
              .join("\n")
          )
        : null,
    field("question", q.question),
    q.choices.length
      ? `<choices>\n${q.choices
          .map((c) => `${c.letter}. ${c.text}${c.figure ? ` ${JSON.stringify(c.figure)}` : ""}`)
          .join("\n")}\n</choices>`
      : "<choices>None: the student types a number.</choices>",
  ]
    .filter(Boolean)
    .join("\n");
}

/** The original's explanation as a student sees it, in the question's own letters. */
export function explained(q: RemixSource): Guide | null {
  const choices = q.answer_choices.map((c) => ({ ...c, choice_text: c.choice_text ?? "" }));
  return guideFor({ ...q, answer_choices: choices }, q);
}

/** The original, whole: what it asks, its answer, and how it is explained. */
export function sourceText(q: RemixSource): string {
  const skill = skill72(q.skill72);
  const perChoice = q.explanation_per_choice;
  const guide = explained(q);
  return [
    `<skill>${skill ? `${skill.name} (${skill.section}, ${skill.domain}). Tests: ${skill.tests}` : q.skill72}</skill>`,
    `<difficulty>${q.difficulty_level} on a scale of 1 (easiest) to 7 (hardest)</difficulty>`,
    q.subject === "math"
      ? null
      : `<length>${wordCount(readingOf({ ...q, question: q.question_text }))} words before the choices</length>`,
    questionText({
      ...q,
      question: q.question_text,
      figure: figureOf(q),
      choices:
        q.answer_format === "multiple_choice"
          ? [...q.answer_choices]
              .sort((a, b) => a.letter.localeCompare(b.letter))
              .map((c) => ({
                letter: c.letter,
                text: c.choice_text ?? "",
                figure: bareChoice(c.choice_figure_spec),
              }))
          : [],
    }),
    field("answer", q.correct_answer),
    field("explanation", guide ? tellGuide(guide) : q.explanation_text),
    perChoice && !guide ? field("explanation_of_choices", JSON.stringify(perChoice)) : null,
    field("calculator_strategy", q.desmos_strategy),
    field("hint", q.hint),
  ]
    .filter(Boolean)
    .join("\n");
}

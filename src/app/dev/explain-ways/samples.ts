// One invented question of each type, with its explanation as the bank keeps one (version 2 of
// explanation_parts, src/lib/explanations/guide-schema.ts). They are what a writer copies, and what the
// checks are tried on. The founder approved the screens they make on 2026-12-23.
import type { StudentQuizQuestion } from "@/types/quiz";
import algebra from "./guides/algebra.json";
import argument from "./guides/argument.json";
import evidence from "./guides/evidence.json";
import role from "./guides/function.json";
import geometry from "./guides/geometry.json";
import grammarAgain from "./guides/grammar-again.json";
import grammar from "./guides/grammar.json";
import graph from "./guides/graph.json";
import modifier from "./guides/modifier.json";
import notes from "./guides/notes.json";
import punctuation from "./guides/punctuation.json";
import purpose from "./guides/purpose.json";
import reading from "./guides/reading.json";
import structure from "./guides/structure.json";
import table from "./guides/table.json";
import texts from "./guides/texts.json";
import transitionAgain from "./guides/transition-again.json";
import transition from "./guides/transition.json";
import vocabulary from "./guides/vocabulary.json";
import words from "./guides/words.json";

export type GuideSample = {
  name: string;
  title: string;
  subject: "math" | "reading";
  skill: string;
  text: string;
  extra: Partial<StudentQuizQuestion>;
  choices: string[];
  correct: string;
  picked: string;
  guide: unknown;
};

export const GUIDES = {
  grammar,
  transition,
  notes,
  structure,
  purpose,
  function: role,
  texts,
  evidence,
  table,
  argument,
  punctuation,
  modifier,
  words,
  graph,
  vocabulary,
  reading,
  geometry,
  algebra,
} as unknown as Record<string, GuideSample>;
export const AGAIN = { grammar: grammarAgain, transition: transitionAgain } as unknown as Record<
  string,
  GuideSample
>;
export const SAMPLES = Object.keys(GUIDES) as [string, ...string[]];

export const questionOf = (id: string, s: GuideSample): StudentQuizQuestion => ({
  id,
  node_id: null,
  question_text: s.text,
  question_type: "multiple_choice",
  difficulty: "intermediate",
  difficulty_level: 4,
  answer_format: "multiple_choice",
  hint: null,
  image_url: null,
  image_alt: null,
  subject: s.subject,
  topic_cluster: s.name,
  display_order: 0,
  passage_intro: null,
  passage: null,
  passage_a: null,
  passage_b: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  answer_choices: s.choices.map((choice_text, i) => ({
    id: `${id}-${"ABCD"[i]}`,
    question_id: id,
    letter: "ABCD"[i] as "A" | "B" | "C" | "D",
    choice_text,
    choice_table_data: null,
  })),
  ...s.extra,
});

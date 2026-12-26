// Made-up questions for /dev/writing, written for this page and not from the bank: one to solve with
// algebra, one to draw for.
import type { StudentQuizQuestion } from "@/types/quiz";

const question = (id: string, text: string, choices: string[]): StudentQuizQuestion => ({
  id,
  node_id: null,
  question_text: text,
  question_type: "multiple_choice",
  difficulty: "intermediate",
  difficulty_level: 3,
  answer_format: "multiple_choice",
  hint: null,
  image_url: null,
  image_alt: null,
  subject: "math",
  topic_cluster: "Writing",
  display_order: 0,
  passage_intro: null,
  passage: null,
  passage_a: null,
  passage_b: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  answer_choices: choices.map((choice_text, i) => ({
    id: `${id}-${"ABCD"[i]}`,
    question_id: id,
    letter: "ABCD"[i] as "A" | "B" | "C" | "D",
    choice_text,
    choice_table_data: null,
  })),
});

export const WRITING_QUESTIONS: StudentQuizQuestion[] = [
  question("writing-algebra", "If $3x + 7 = 31$, what is the value of $5x$?", [
    "$8$",
    "$24$",
    "$40$",
    "$45$",
  ]),
  question(
    "writing-geometry",
    "A 10-foot ladder leans against a vertical wall. The foot of the ladder is 6 feet from the wall. How many feet up the wall does the ladder reach?",
    ["$4$", "$8$", "$12$", "$16$"]
  ),
];

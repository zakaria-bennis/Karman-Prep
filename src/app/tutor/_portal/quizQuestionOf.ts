// The question as the quiz's parts take it, from what the student's log keeps of it.
import { questionOf } from "@/app/dashboard/student/_portal/mistakeExplained";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { AnswerLetter, StudentQuizQuestion } from "@/types/quiz";

export function quizQuestionOf(a: Asked): StudentQuizQuestion {
  const { asked } = questionOf(a);
  const figure = a.sample.figure;
  return {
    ...asked,
    node_id: "",
    question_type: "multiple_choice",
    difficulty: "intermediate",
    difficulty_level: 3,
    hint: null,
    image_url: figure?.image_url ?? null,
    image_alt: figure?.image_alt ?? null,
    topic_cluster: "",
    display_order: a.number,
    figure_geometry_data: figure?.figure_geometry_data ?? null,
    figure_svg: figure?.figure_svg ?? null,
    answer_choices: a.sample.choices.map((choice_text, i) => {
      const letter = "ABCD"[i] as AnswerLetter;
      const drawn = figure?.answer_choices.find((c) => c.letter === letter);
      return {
        id: letter,
        question_id: a.id,
        letter,
        choice_text,
        choice_table_data: drawn?.choice_table_data ?? null,
        choice_figure_spec: drawn?.choice_figure_spec,
      };
    }),
  } as StudentQuizQuestion;
}

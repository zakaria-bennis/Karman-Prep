"use client";

// The student's own quiz with one of the sample's made-up questions (sample-questions.ts), its tools at the
// top as every student has them: the For tutors page's picture of working a question together
// (scripts/dev/tutor-page-shots.mjs).
import "@/components/portal/portal.css";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { portalFontVars } from "@/components/portal/fonts";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion } from "@/types/quiz";
import { MISSED } from "./sample-questions";

const { sample } = MISSED[0];
const ID = "sample-quadratic";
const QUESTION = {
  id: ID,
  node_id: null,
  question_text: sample.prompt,
  question_type: "multiple_choice",
  difficulty: "intermediate",
  difficulty_level: 3,
  answer_format: "multiple_choice",
  hint: null,
  image_url: null,
  image_alt: null,
  subject: "math",
  topic_cluster: "",
  display_order: 3,
  passage_intro: null,
  passage: null,
  passage_a: null,
  passage_b: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  figure_spec: sample.figure?.figure_spec ?? null,
  answer_choices: sample.choices.map((choice_text, i) => ({
    id: `${ID}-${"ABCD"[i]}`,
    question_id: ID,
    letter: "ABCD"[i],
    choice_text,
    choice_table_data: null,
  })),
} as unknown as StudentQuizQuestion;

export default function SampleQuiz() {
  useMode(true, false);
  // the quiz reads what this browser kept of an earlier sitting, so it is drawn here and not on the server
  if (!useMounted()) return null;
  return (
    <div className={`kp-shell ${portalFontVars}`}>
      <QuizShell
        mode={modeFor("skill", { hasTutor: false })}
        questions={[QUESTION]}
        total={10}
        attemptKey={ID}
        index={0}
        // no name in the bar: on the page it would stand half behind the MacBook's camera
        section=""
        topic=""
        reviews={{}}
        hasCalculator
        onNavigate={() => {}}
        onExit={() => {}}
        onSubmit={() => {}}
        onFinish={() => {}}
      />
    </div>
  );
}

"use client";
// The real quiz screen with one made-up question (never a bank question: the repository is public and
// these pictures are shared). Dev only (/dev/backdrops).
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { portalFontVars } from "@/components/portal/fonts";
import type { StudentQuizQuestion } from "@/types/quiz";
import "@/components/portal/portal.css";

const ID = "dev-backdrop-sample";
const LETTERS = ["A", "B", "C", "D"] as const;
const CHOICES = ["Thus,", "However,", "Similarly,", "For example,"];

const QUESTION = {
  id: ID,
  subject: "reading_writing",
  topic_cluster: "Transitions",
  difficulty_level: 3,
  answer_format: "multiple_choice",
  passage_intro: null,
  passage:
    "Beekeepers in one mountain valley have long noticed that hives kept near flowering linden trees give darker honey. For two summers, a local ecologist moved half of her hives away from the lindens every June, and the honey from those hives came out noticeably lighter. ______ the color seems to come from the nectar the bees gather, not from the bees themselves.",
  passage_a: null,
  passage_b: null,
  question_text: "Which choice completes the text with the most logical transition?",
  reviewed_passage: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  figure_svg: null,
  image_url: null,
  image_alt: null,
  answer_choices: CHOICES.map((text, i) => ({
    id: `${ID}-${LETTERS[i]}`,
    question_id: ID,
    letter: LETTERS[i],
    choice_text: text,
    choice_table_data: null,
    choice_figure_spec: null,
  })),
} as unknown as StudentQuizQuestion;

export default function QuizSample() {
  return (
    <div className={`kp-shell ${portalFontVars}`}>
      <QuizShell
        mode={modeFor("skill", { hasTutor: false })}
        questions={[QUESTION]}
        total={10}
        attemptKey="dev-backdrop-sample"
        index={0}
        section="Reading and Writing"
        topic="Transitions"
        reviews={{}}
        hasCalculator={false}
        onNavigate={() => {}}
        onExit={() => {}}
        onSubmit={() => {}}
        onFinish={() => {}}
      />
    </div>
  );
}

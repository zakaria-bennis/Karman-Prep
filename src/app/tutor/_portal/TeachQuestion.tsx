"use client";

// One of the student's missed questions, for the two of them to work through on a shared screen, drawn by
// the quiz's own parts (src/components/learn/quiz-shell) on the quiz's own two panes: the passage or the
// figure at the left, the question and its answers at the right (founder, 2026-12-22: "modeled after the
// actual exam portal and quiz engine"). Nothing is marked until Show answer: they may pick an answer again
// together. Then the right one, the one the student had picked, and the explanation the student sees.
import { useMemo, useState } from "react";
import { questionOf } from "@/app/dashboard/student/_portal/mistakeExplained";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { Choices, type ChoiceState } from "@/components/learn/quiz-shell/Choices";
import { Explanation } from "@/components/learn/quiz-shell/Explanation";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { LeadPane } from "@/components/learn/quiz-shell/LeadPane";
import { MathStem } from "@/components/learn/quiz-shell/MathStem";
import { panePlan } from "@/components/learn/quiz-shell/pane-plan";
import { PassageBlock, hasPassage } from "@/components/learn/quiz-shell/PassageBlock";
import { StemText } from "@/components/learn/quiz-shell/StemText";
import pane from "@/components/learn/quiz-shell/pane.module.css";
import shell from "@/components/learn/quiz-shell/quiz-shell.module.css";
import type { AnswerLetter, StudentQuizQuestion } from "@/types/quiz";
import s from "./session.module.css";

/** The question as the quiz's parts take it, from what the student's log keeps of it. */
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

export function TeachQuestion({
  q: a,
  number,
  first,
  shown,
}: {
  q: Asked;
  /** Its place among the ones being gone through. */
  number: number;
  /** The student's first name. */
  first: string;
  /** The answer is out. */
  shown: boolean;
}) {
  const q = useMemo(() => quizQuestionOf(a), [a]);
  const { review } = useMemo(() => questionOf(a), [a]);
  /** What they pick together this time, before the answer is out. */
  const [again, setAgain] = useState<string | null>(null);
  const [crossed, setCrossed] = useState<string[]>([]);
  const math = q.subject === "math";
  const plan = panePlan(q, "wide");
  const typed = a.sample.typed;
  const state: ChoiceState = shown
    ? {
        answer: review.studentAnswer || null,
        crossedOut: [],
        correct: review.correct_answer,
        locked: true,
      }
    : { answer: again, crossedOut: crossed, correct: null, locked: false };
  return (
    <MathFractions.Provider value={math}>
      <div className={`${shell.shell} ${s.quiz}`} data-panes={plan.kind === "single" ? 1 : 2}>
        {plan.kind !== "single" && (
          <section className={s.paper} aria-label={math ? "Figure" : "Passage"}>
            {plan.kind === "lead" ? (
              <LeadPane q={q} plan={plan} calculator={false} />
            ) : (
              <div className={shell.passageText}>
                {!math && <FigureSlot q={q} calculator={false} />}
                {hasPassage(q) && <PassageBlock q={q} />}
              </div>
            )}
          </section>
        )}
        <section className={s.paper} aria-label={`Question ${number}`}>
          <div className={pane.header}>
            <span className={pane.number}>{number}</span>
            <span className={s.from}>
              {a.sessionName}, question {a.number}
            </span>
          </div>
          {math ? (
            <h3 className={shell.stem}>
              <MathStem text={q.question_text} calculator={false} />
            </h3>
          ) : (
            <div className={shell.stemRead}>
              <StemText
                text={q.question_text}
                part={plan.kind === "lead" && plan.text ? "ask" : "all"}
              />
            </div>
          )}
          {typed ? (
            shown && (
              <p className={s.typed}>
                {!review.isCorrect && (
                  <span>
                    {first} typed <b>{typed.given || "nothing"}</b>
                  </span>
                )}
                <span>
                  The answer is <b>{typed.correct}</b>
                </span>
              </p>
            )
          ) : (
            <Choices
              q={q}
              state={state}
              onPick={(letter) => setAgain(letter)}
              onCross={(letter) =>
                setCrossed((was) =>
                  was.includes(letter) ? was.filter((x) => x !== letter) : [...was, letter]
                )
              }
            />
          )}
          {shown && !typed && !review.isCorrect && review.studentAnswer && (
            <p className={s.picked}>
              {first} picked {review.studentAnswer}.
            </p>
          )}
          {shown && <Explanation q={questionOf(a).asked} review={review} />}
        </section>
      </div>
    </MathFractions.Provider>
  );
}

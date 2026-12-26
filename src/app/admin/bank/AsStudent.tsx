"use client";

// A question drawn by the quiz's own parts (its passage, figure, words, answers and explanation), laid in
// a page instead of taking the whole screen: what the student sees once it is answered, to be read, not
// pressed. For the whole quiz around it, see QuestionPreview.
import { useMemo } from "react";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { Choices } from "@/components/learn/quiz-shell/Choices";
import { Explanation } from "@/components/learn/quiz-shell/Explanation";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { MathStem } from "@/components/learn/quiz-shell/MathStem";
import { PassageBlock, hasPassage } from "@/components/learn/quiz-shell/PassageBlock";
import { StemText } from "@/components/learn/quiz-shell/StemText";
import shell from "@/components/learn/quiz-shell/quiz-shell.module.css";
import { kit } from "@/components/portal-kit/kit";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import as from "./asStudent.module.css";

const nothing = () => {};

export default function AsStudent({
  question: q,
  review,
}: {
  question: StudentQuizQuestion;
  review: StudentQuizReview;
}) {
  const math = q.subject === "math";
  const key = review.correct_answer;
  const state = useMemo(() => ({ answer: key, crossedOut: [], correct: key, locked: true }), [key]);
  return (
    <MathFractions.Provider value={math}>
      <div className={`figure-glass ${shell.shell} ${as.card}`}>
        {hasPassage(q) && (
          <div className={shell.passageText}>
            <PassageBlock q={q} />
          </div>
        )}
        <FigureSlot q={q} calculator={false} />
        {math ? (
          <h4 className={shell.stem}>
            <MathStem text={q.question_text} calculator={false} />
          </h4>
        ) : (
          <div className={shell.stemRead}>
            <StemText text={q.question_text} part="all" />
          </div>
        )}
        {q.answer_format === "numeric_entry" ? (
          <p className={as.typed}>
            Answer <b>{key}</b>
          </p>
        ) : (
          <Choices q={q} state={state} onPick={nothing} onCross={nothing} />
        )}
        <details className={as.why}>
          <summary className={kit.quiet}>Explanation</summary>
          <Explanation q={q} review={review} />
        </details>
      </div>
    </MathFractions.Provider>
  );
}

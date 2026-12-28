"use client";
// One remix on the real quiz screen: the student answers it, reads its own explanation, and is back where
// they were. The server grades it (src/app/learn/remix-actions.ts). It moves no level and pays no coins: it
// is there to find out whether the miss is put right.
import { useState } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { isClose } from "@/lib/quiz-session";
import { actionAnswerRemix, actionReportRemix } from "@/app/learn/remix-actions";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { askFrom, checkWorkFrom } from "../quiz-shell/explain/send-ask";
import { remixDone } from "./remix-ask";
import styles from "./remix.module.css";

export function RemixPlay({
  question,
  review: before,
  seed,
  onClose,
}: {
  question: StudentQuizQuestion;
  /** Answered on an earlier visit. */
  review: StudentQuizReview | null;
  seed?: string;
  onClose(): void;
}) {
  const [review, setReview] = useState(before);
  const [failed, setFailed] = useState(false);
  const leave = () => {
    if (review) remixDone(question.id);
    onClose();
  };
  return (
    <QuizShell
      mode={{ ...modeFor("skill", { hasTutor: false }), canBookmark: false }}
      questions={[question]}
      total={1}
      attemptKey={`remix-${question.id}`}
      index={0}
      section="One like it"
      reviews={review ? { [question.id]: review } : {}}
      hasCalculator={question.subject === "math"}
      shuffleSeed={seed}
      onNavigate={() => undefined}
      onSubmit={async (_, answer) => {
        setFailed(false);
        const ask = () => actionAnswerRemix({ remixId: question.id, answer }).catch(() => null);
        const graded = (await ask()) ?? (await ask());
        if (isClose(graded)) return "close";
        if (graded) setReview(graded);
        else setFailed(true);
      }}
      feedback={
        failed ? (
          <p className={styles.failed} role="alert">
            That didn&rsquo;t go through. Press Submit again.
          </p>
        ) : undefined
      }
      onAsk={askFrom({ remixId: question.id, seed })}
      onCheckWork={checkWorkFrom({ remixId: question.id })}
      // it only comes after a miss, so a miss here is the second one on the same idea
      missedBefore
      onReportProblem={(_, problem) => actionReportRemix({ remixId: question.id, problem })}
      onFinish={leave}
      onExit={leave}
    />
  );
}

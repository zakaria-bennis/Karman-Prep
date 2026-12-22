"use client";
// The quiz screen with one made-up question (see page.tsx), inside the portal's own type, as a
// student sees it.
import "@/components/portal/portal.css";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { portalFontVars } from "@/components/portal/fonts";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useEffect, useState } from "react";
import { PANE_QUESTIONS, PANE_QUESTION_KEYS, type PaneQuestionKey } from "./questions";

const ALL = PANE_QUESTION_KEYS.map((k) => PANE_QUESTIONS[k]);

declare global {
  interface Window {
    /** The spec moves to another sample, as Next would: the divider must still move after. */
    __examPanesGo?: (index: number) => void;
  }
}

export default function ExamPanesQuiz({
  question,
  night,
  timed = false,
}: {
  question: PaneQuestionKey;
  night: boolean;
  timed?: boolean;
}) {
  useMode(night, false);
  // the quiz keeps its own clock, so it is drawn in the browser only, as a student's quiz is
  const mounted = useMounted();
  const [index, setIndex] = useState(() => PANE_QUESTION_KEYS.indexOf(question));
  useEffect(() => {
    window.__examPanesGo = setIndex;
    return () => {
      delete window.__examPanesGo;
    };
  }, []);
  if (!mounted) return null;
  const q = ALL[index];
  const math = q.subject === "math";
  return (
    <div className={`kp-shell ${portalFontVars}`}>
      <QuizShell
        mode={
          timed
            ? modeFor("timed", { baseSeconds: 1800, hasTutor: false })
            : modeFor("skill", { hasTutor: false })
        }
        questions={ALL}
        total={ALL.length}
        attemptKey="exam-panes"
        index={index}
        section={math ? "Math" : "Reading and Writing"}
        topic=""
        reviews={{}}
        hasCalculator={math}
        onNavigate={setIndex}
        onExit={() => {}}
        onSubmit={() => {}}
        onFinish={() => {}}
      />
    </div>
  );
}

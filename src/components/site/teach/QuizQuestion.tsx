"use client";

// The question as a student meets it: the quiz's own panes, type, figure and answers, put together from the quiz's own
// parts (components/learn/quiz-shell). Its bars are left out, and with them Exit, Next, the clock and every tool.
import "@/components/portal/portal.css";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { LeadPane } from "@/components/learn/quiz-shell/LeadPane";
import { PassageBlock } from "@/components/learn/quiz-shell/PassageBlock";
import { QuestionArea } from "@/components/learn/quiz-shell/QuestionArea";
import { QuestionContent } from "@/components/learn/quiz-shell/QuestionContent";
import { panePlan } from "@/components/learn/quiz-shell/pane-plan";
import { useQuizLayout } from "@/components/learn/quiz-shell/use-quiz-layout";
import shell from "@/components/learn/quiz-shell/quiz-shell.module.css";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { portalFontVars } from "@/components/portal/fonts";
import type { QuizMode } from "@/lib/quiz/mode";
import { emptyWorkspace } from "@/lib/quiz/workspace";
import type { StudentQuizQuestion } from "@/types/quiz";
import s from "./video.module.css";

const MODE: QuizMode = {
  grading: "end",
  clock: { kind: "none" },
  showTutorFlag: false,
  canBookmark: false,
  hints: false,
};
const nothing = () => {};

export default function QuizQuestion({
  q,
  number,
  bar,
}: {
  q: StudentQuizQuestion | null;
  number: number;
  /** What stands in the quiz's top bar: the camera and Finish. */
  bar: ReactNode;
}) {
  const layout = useQuizLayout();
  const [answer, setAnswer] = useState<string | null>(null);
  // the quiz by night, which is how this whole lake is
  useEffect(() => {
    const root = document.documentElement.dataset;
    const was = root.kpMode;
    root.kpMode = "dark";
    return () => {
      if (was) root.kpMode = was;
      else delete root.kpMode;
    };
  }, []);
  const plan = q && panePlan(q, layout);
  // beside the page and not inside it: the website's own styles for headings and buttons must not reach it
  return createPortal(
    <div
      data-quiz-shell
      data-layout={layout}
      data-no-world
      className={`kp-shell ${portalFontVars} figure-glass ${shell.shell} ${shell[layout]} ${s.quiz}`}
    >
      <div className={shell.stage}>
        <div className={`${shell.glass} ${shell.topBar} ${s.bar}`}>{bar}</div>
        <div className={shell.body} aria-live="polite">
          {q && plan ? (
            <MathFractions.Provider value={q.subject === "math"}>
              <QuestionArea
                layout={layout}
                questionKey={q.id}
                direction={1}
                passage={
                  plan.kind === "passage" ? (
                    <>
                      <PassageBlock q={q} />
                      <FigureSlot q={q} calculator={false} />
                    </>
                  ) : plan.kind === "lead" ? (
                    <LeadPane q={q} plan={plan} calculator={false} />
                  ) : null
                }
                question={
                  <QuestionContent
                    q={q}
                    number={number}
                    mode={MODE}
                    ws={{ ...emptyWorkspace(), answer }}
                    review={undefined}
                    bookmarked={false}
                    figureHere={plan.kind === "single"}
                    stemPart={plan.kind === "lead" && plan.text ? "ask" : "all"}
                    hasCalculator={false}
                    pickOffer={null}
                    onAnswer={setAnswer}
                    onCross={nothing}
                    onToggleBookmark={nothing}
                  />
                }
              />
            </MathFractions.Provider>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}

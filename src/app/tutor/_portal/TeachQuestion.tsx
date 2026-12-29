"use client";

// One of the student's missed questions, for the two of them to work through on a shared screen, drawn by
// the quiz's own parts (src/components/learn/quiz-shell) on the quiz's own two panes: the passage or the
// figure at the left, the question and its answers at the right (founder, 2026-12-22: "modeled after the
// actual exam portal and quiz engine"), each taking the pencil and the highlighter (TeachTools.tsx). Nothing
// is marked until Show answer: they may pick an answer again together. Then the right one and the student's own, marked as the quiz marks them, and the explanation
// the student sees.
import { useMemo, type ReactNode } from "react";
import { questionOf } from "@/app/dashboard/student/_portal/mistakeExplained";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { AnnotationContext } from "@/components/learn/quiz-shell/annotation-context";
import { AnnotationLayer } from "@/components/learn/quiz-shell/AnnotationLayer";
import { Choices, type ChoiceState } from "@/components/learn/quiz-shell/Choices";
import { Explanation } from "@/components/learn/quiz-shell/Explanation";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { InkLayer } from "@/components/learn/quiz-shell/InkLayer";
import { LeadPane } from "@/components/learn/quiz-shell/LeadPane";
import { MathStem } from "@/components/learn/quiz-shell/MathStem";
import { panePlan } from "@/components/learn/quiz-shell/pane-plan";
import { PassageBlock, hasPassage } from "@/components/learn/quiz-shell/PassageBlock";
import { PencilContext } from "@/components/learn/quiz-shell/pencil-context";
import { StemText } from "@/components/learn/quiz-shell/StemText";
import pane from "@/components/learn/quiz-shell/pane.module.css";
import shell from "@/components/learn/quiz-shell/quiz-shell.module.css";
import type { TeachTools } from "./TeachTools";
import { WhereFrom } from "./WhereFrom";
import s from "./session.module.css";

/** One pane: it scrolls, and what is drawn and highlighted on it goes along. */
function Paper({
  pane: name,
  label,
  children,
}: {
  pane: "passage" | "question";
  label: string;
  children: ReactNode;
}) {
  return (
    <section className={s.paper} aria-label={label} data-quiz-scroll>
      <div className={s.sheet} data-quiz-pane={name}>
        <div>{children}</div>
        <AnnotationLayer />
        <InkLayer pane={name} />
      </div>
    </section>
  );
}

export function TeachQuestion({
  q: a,
  tools,
  number,
  first,
  shown,
}: {
  q: Asked;
  tools: TeachTools;
  /** Its place among the ones being gone through. */
  number: number;
  /** The student's first name. */
  first: string;
  /** The answer is out. */
  shown: boolean;
}) {
  const { review } = useMemo(() => questionOf(a), [a]);
  const { q, state: work } = tools;
  if (!q) return null;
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
    : {
        // what they pick together this time, before the answer is out
        answer: work.ws?.answer ?? null,
        crossedOut: work.ws?.crossedOut ?? [],
        correct: null,
        locked: false,
      };
  return (
    <MathFractions.Provider value={math}>
      <PencilContext.Provider value={work.pencil}>
        <AnnotationContext.Provider value={work.annotations}>
          <div
            className={`figure-glass ${shell.shell} ${s.quiz}`}
            data-panes={plan.kind === "single" ? 1 : 2}
            data-quiz-shell=""
            data-pencil={work.pencilOn || undefined}
            data-highlighter={work.highlighterOn || undefined}
            data-drawing={work.drawing || undefined}
            data-finger-draw={(work.pencilOn && !work.penSeen) || undefined}
          >
            {plan.kind !== "single" && (
              <Paper pane="passage" label={math ? "Figure" : "Passage"}>
                {plan.kind === "lead" ? (
                  <LeadPane q={q} plan={plan} calculator={false} />
                ) : (
                  <div className={shell.passageText}>
                    {!math && <FigureSlot q={q} calculator={false} />}
                    {hasPassage(q) && <PassageBlock q={q} />}
                  </div>
                )}
              </Paper>
            )}
            <Paper pane="question" label={`Question ${number}`}>
              <div className={pane.header}>
                <span className={pane.number}>{number}</span>
                <WhereFrom q={a} />
              </div>
              {math ? (
                <h3 className={shell.stem} data-ink-block="stem">
                  <MathStem text={q.question_text} calculator={false} />
                </h3>
              ) : (
                <div className={shell.stemRead} data-ink-block="stem">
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
                  pickOffer={work.pickOffer}
                  onPick={(letter) => work.act({ type: "answer", value: letter })}
                  onCross={(letter) => work.act({ type: "toggleCross", letter })}
                />
              )}
              {shown && <Explanation q={questionOf(a).asked} review={review} />}
            </Paper>
          </div>
        </AnnotationContext.Provider>
      </PencilContext.Provider>
    </MathFractions.Provider>
  );
}

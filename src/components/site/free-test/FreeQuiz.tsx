"use client";
// The real question screen (components/learn/quiz-shell) for the free test page's one question: every tool a
// student has, then the explanation, then the way on to the full test. It is put on the page's body, outside
// the site's frame, so the site's styles cannot reach it; the valley stays behind its glass.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuizGuardOff } from "@/components/learn/quiz-shell/guard-off";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { hanken } from "@/components/site/hanken-font";
import { litFonts } from "@/components/site/home/fonts";
import { track } from "@/lib/analytics/client";
import { FREE_QUESTION, FREE_SECTION, reviewFree } from "@/lib/free-test/question";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import { modeFor } from "@/lib/quiz/mode";
import { emptyWorkspace, loadWorkspaces, saveWorkspaces } from "@/lib/quiz/workspace";
import { Arrow } from "@/components/site/parts";
import { freeTestNext } from "./paths";
import styles from "./free-quiz.module.css";

const W = FREE_TEST.quiz;
const KEY = "free-test";
/** Practice as a student has it, with no clock and no hint: there is one question and it is not timed. */
const MODE = {
  ...modeFor("skill", { hasTutor: false, hints: false }),
  clock: { kind: "none" },
} as const;

export type FreeQuizProps = {
  /** The answer tapped on the page: it is picked here already. */
  picked: string;
  /** The answer handed in, when the question was answered before and is opened again. */
  answered: string | null;
  onAnswer(letter: string): void;
  onExit(): void;
};

export default function FreeQuiz({ picked, answered, onAnswer, onExit }: FreeQuizProps) {
  const host = useRef<HTMLDivElement>(null);
  // the shell opens on the work it finds kept for this question
  useState(() => {
    if (answered) return;
    const kept = loadWorkspaces(KEY)[FREE_QUESTION.id] ?? emptyWorkspace();
    saveWorkspaces(KEY, {
      [FREE_QUESTION.id]: {
        ...kept,
        answer: picked,
        crossedOut: kept.crossedOut.filter((l) => l !== picked),
      },
    });
  });
  const questions = useMemo(() => [FREE_QUESTION], []);
  const reviews = useMemo(
    () => (answered ? { [FREE_QUESTION.id]: reviewFree(answered) } : {}),
    [answered]
  );

  // the page steps aside (free-test.css) and the quiz takes the site's light or dark
  useEffect(() => {
    const root = document.documentElement;
    const ks = document.getElementById("ks");
    const had = root.getAttribute("data-kp-mode");
    root.setAttribute("data-kp-mode", ks?.dataset.mode === "light" ? "light" : "dark");
    root.setAttribute("data-free-quiz", "");
    ks?.setAttribute("inert", "");
    host.current?.focus({ preventScroll: true });
    return () => {
      if (had) root.setAttribute("data-kp-mode", had);
      else root.removeAttribute("data-kp-mode");
      root.removeAttribute("data-free-quiz");
      ks?.removeAttribute("inert");
    };
  }, []);

  const go = () => {
    track("form_step", { form: "free_test", step: "account", kind: "next" });
    window.location.assign(freeTestNext());
  };

  return createPortal(
    <div
      ref={host}
      tabIndex={-1}
      className={`${styles.host} ${hanken.variable} ${litFonts}`}
      role="dialog"
      aria-modal="true"
      aria-label={FREE_TEST.question}
    >
      <QuizGuardOff off>
        <QuizShell
          mode={MODE}
          questions={questions}
          attemptKey={KEY}
          index={0}
          section={FREE_SECTION}
          reviews={reviews}
          hasCalculator
          noWorld
          finishLabel={W.finish}
          onNavigate={() => {}}
          onExit={onExit}
          onSubmit={(_, letter) => onAnswer(letter)}
          onFinish={go}
          explanationAfter={
            <button type="button" className={styles.next} onClick={go}>
              <span>
                <b>{W.title}</b>
                <small>{W.line}</small>
              </span>
              <Arrow />
            </button>
          }
        />
      </QuizGuardOff>
    </div>,
    document.body
  );
}

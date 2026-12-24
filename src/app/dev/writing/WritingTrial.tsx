"use client";
// The quiz as a student has it, under one bar that is only here: which look the writing has, and day or
// night.
import "@/components/portal/portal.css";
import { useState } from "react";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { setInkLook, useInkLook } from "@/components/learn/quiz-shell/ink-look";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { portalFontVars } from "@/components/portal/fonts";
import { modeFor } from "@/lib/quiz/mode";
import { WRITING_QUESTIONS } from "./questions";
import styles from "./writing.module.css";

const LOOKS = [
  ["written", "As written"],
  ["tidied", "Tidied"],
  ["neat", "Neat letters"],
] as const;

export default function WritingTrial({
  world,
}: {
  /** Still pictures to stand in for the live place, where that cannot run. */
  world?: { day: string; night: string };
}) {
  const look = useInkLook();
  const [night, setNight] = useState(true);
  const [index, setIndex] = useState(0);
  useMode(night, false);
  const mounted = useMounted();
  if (!mounted) return null;
  return (
    <div className={`kp-shell ${portalFontVars} ${styles.page}`} data-night={night}>
      <div className={styles.bar}>
        <div role="group" aria-label="How your writing looks" className={styles.looks}>
          {LOOKS.map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={look === id}
              onClick={() => setInkLook(id)}
            >
              {name}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setNight(!night)}>
          {night ? "Day" : "Night"}
        </button>
      </div>
      <div
        className={styles.quiz}
        style={world ? { backgroundImage: `url(${night ? world.night : world.day})` } : undefined}
      >
        <QuizShell
          noWorld={!!world}
          mode={modeFor("skill", { hasTutor: false, hints: false })}
          questions={WRITING_QUESTIONS}
          total={WRITING_QUESTIONS.length}
          attemptKey="writing-trial"
          index={index}
          section="Math"
          topic=""
          reviews={{}}
          hasCalculator={false}
          onNavigate={(to) => setIndex(Math.max(0, Math.min(WRITING_QUESTIONS.length - 1, to)))}
          onExit={() => {}}
          onSubmit={() => setIndex((i) => (i + 1) % WRITING_QUESTIONS.length)}
          onFinish={() => setIndex(0)}
        />
      </div>
    </div>
  );
}

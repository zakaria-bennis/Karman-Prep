"use client";
// The explanation of an answered question on the real quiz screen, one invented question of each type.
import Link from "next/link";
import { useMemo, useState } from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { AgainButton } from "@/components/learn/remix/AgainButton";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizReview } from "@/types/quiz";
import { GUIDES, questionOf, SAMPLES, type GuideSample } from "./samples";
import styles from "./dev.module.css";

const reviewOf = (s: GuideSample, answer: string): StudentQuizReview => ({
  correct_answer: s.correct,
  numeric_tolerance: null,
  explanation_text: "",
  explanation_per_choice: null,
  desmos_strategy: null,
  explanation_parts: s.guide,
  isCorrect: answer === s.correct,
  studentAnswer: answer,
});

export default function ExplainWays({
  of,
  samples,
  answered,
  first,
  batches,
  night,
  right,
  shuffled,
}: {
  of: string;
  samples: GuideSample[];
  /** Every one is answered already (a batch to read); else only the first, and the next is to be tried. */
  answered: boolean;
  first: number;
  batches: string[];
  night: boolean;
  right: boolean;
  shuffled: boolean;
}) {
  useMode(night);
  const mounted = useMounted();
  const [index, setIndex] = useState(first);
  // the first one is already answered; the one after it is the student's to answer
  const [answers, setAnswers] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      (answered ? samples : samples.slice(0, 1)).map((s, i) => [i, right ? s.correct : s.picked])
    )
  );
  const questions = useMemo(
    () => samples.map((s, i) => questionOf(`way-${of}-${i}`, s)),
    [samples, of]
  );
  const reviews = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(answers).map(([i, a]) => [questions[+i].id, reviewOf(samples[+i], a)])
      ),
    [answers, questions, samples]
  );
  const query = (q: string, r = right, n = night) =>
    `?${q in GUIDES ? "q" : "batch"}=${q}${r ? "&right=1" : ""}${n ? "" : "&night=0"}${shuffled ? "&shuffled=1" : ""}`;
  return (
    <div className={styles.page} data-of={of}>
      {mounted && (
        <div className={`kp-shell ${portalFontVars}`}>
          <QuizShell
            mode={modeFor("skill", { hasTutor: false })}
            questions={questions}
            total={samples.length}
            attemptKey={`explain-way-${of}`}
            shuffleSeed={shuffled ? "a-student" : undefined}
            index={index}
            section={samples[index].title}
            reviews={reviews}
            hasCalculator={samples[index].subject === "math"}
            onNavigate={setIndex}
            onExit={() => {}}
            onSubmit={(_, answer) => setAnswers((a) => ({ ...a, [index]: answer }))}
            onFinish={() => {}}
            explanationAfter={
              <AgainButton
                onPress={() => index + 1 < samples.length && setIndex(index + 1)}
                state="idle"
              />
            }
          />
        </div>
      )}
      <nav className={styles.switch} aria-label="Samples">
        {SAMPLES.map((k) => (
          <Link key={k} href={query(k)} aria-current={k === of || undefined}>
            {GUIDES[k].name}
          </Link>
        ))}
        {batches.map((k) => (
          <Link key={k} href={query(k)} aria-current={k === of || undefined}>
            {k}
          </Link>
        ))}
        <i />
        <Link href={query(of, !right)}>{right ? "Show wrong" : "Show right"}</Link>
        <Link href={query(of, right, !night)}>{night ? "Light" : "Dark"}</Link>
      </nav>
    </div>
  );
}

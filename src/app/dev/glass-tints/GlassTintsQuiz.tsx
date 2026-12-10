"use client";
// The quiz screen with one made-up question, in one glass tint (see page.tsx). The tint is put on
// the page by the portal's own hook (glassStore.ts), as if the student owned it, so what is judged
// here is what a student who bought it would see.
// The portal's stylesheet comes first, as it does in the portal (Shell.tsx loads it before the quiz),
// so the quiz's own rules win where the two meet.
import "@/components/portal/portal.css";
import { useState, type CSSProperties } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { portalFontVars } from "@/components/portal/fonts";
import { tintPassKey, type TintId } from "@/lib/portal/glass-tints";
import { useGlassTint } from "@/app/dashboard/student/_portal/glassStore";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { HeroFlight } from "@/app/dashboard/student/_portal/HomeworkHero";
import challenge from "@/app/dashboard/student/_portal/homeworkChallenge.module.css";
import { GLASS_QUESTIONS, reviewFor, type GlassQuestionKey } from "./questions";

export default function GlassTintsQuiz({
  tint,
  night,
  question,
  state,
  city,
}: {
  tint: TintId;
  night: boolean;
  question: GlassQuestionKey;
  state: "open" | "right" | "wrong";
  /** The challenge question: its city fills the screen behind thinner glass (HomeworkChallenge.tsx
   *  grows its card to the whole screen and the quiz comes in over it). */
  city: boolean;
}) {
  useMode(night, false);
  useGlassTint(tint, { [tintPassKey(tint)]: 1 });
  // the quiz keeps its own clock, so it is drawn in the browser only, as a student's quiz is
  const mounted = useMounted();
  const [at, setAt] = useState(0); // TEMP-DIAG
  if (!mounted) return null;
  const sample = GLASS_QUESTIONS[question];
  const q = sample.question;
  const math = q.subject === "math";
  // TEMP-DIAG: a d* stem comes second, after the graph question, in a timed run, so Next moves to it
  if (question.startsWith("d")) {
    const list = [GLASS_QUESTIONS.graph.question, q];
    return (
      <div className={`kp-shell ${portalFontVars}`}>
        <QuizShell
          mode={modeFor("timed", { baseSeconds: 1800, hasTutor: false })}
          questions={list}
          total={list.length}
          attemptKey={`diag-${question}`}
          index={at}
          section="Math"
          unit="module"
          reviews={{}}
          hasCalculator
          onNavigate={setAt}
          onExit={() => {}}
          onFinish={() => {}}
        />
      </div>
    );
  }
  return (
    // Inside the portal's own type (kp-shell), as the quiz is when a student opens it there.
    <div className={`kp-shell ${portalFontVars}`}>
      {city && (
        <div
          className={challenge.card}
          style={
            {
              position: "fixed",
              inset: 0,
              width: "100vw",
              height: "100dvh",
              borderRadius: 0,
              "--h": "100dvh",
            } as CSSProperties
          }
        >
          <HeroFlight />
          <span className={challenge.shade} aria-hidden="true" />
        </div>
      )}
      <QuizShell
        noWorld={city}
        mode={modeFor("skill", { hasTutor: false })}
        questions={[q]}
        total={1}
        attemptKey={`glass-tints-${question}-${state}`}
        index={0}
        section={math ? "Math" : "Reading and Writing"}
        topic=""
        reviews={state === "open" ? {} : { [q.id]: reviewFor(sample, state === "right") }}
        hasCalculator={math}
        onNavigate={() => {}}
        onExit={() => {}}
        onSubmit={() => {}}
        onFinish={() => {}}
      />
    </div>
  );
}

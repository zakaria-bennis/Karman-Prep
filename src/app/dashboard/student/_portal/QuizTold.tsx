"use client";
// What every quiz in the student's portal is told: the account's screenshot guard, and the AI parts the
// server has switched on. The answers are sent after the page has begun (speed round, 2026-12-27: the
// layout used to wait for them before the loading frame could show). Until they are in, a quiz is guarded
// and those parts are off, as when they cannot be read.
import { startTransition, useEffect, useState, type ReactNode } from "react";
import { actionSawVerdicts } from "@/app/learn/question-ask-actions";
import { AskBarOn } from "@/components/learn/quiz-shell/explain/ask-state";
import { pageAwake } from "@/components/portal/FirstDraw";
import { QuizGuardOff } from "@/components/learn/quiz-shell/guard-off";
import { RemixOn } from "@/components/learn/remix/remix-on";
import type { Verdict } from "@/lib/question-ask/doubts";

export type Told = {
  guardOff: boolean;
  tutor: boolean;
  voice: boolean;
  work: boolean;
  remix: boolean;
  verdicts: Verdict[];
};

/** Once the page inside is awake, or three seconds after all it came with is in (a page that does not say so). */
const pageStarted = () =>
  new Promise<void>((done) => {
    void pageAwake.then(done);
    const late = () => setTimeout(done, 3000);
    if (document.readyState === "complete") late();
    else window.addEventListener("load", late, { once: true });
  });

export function QuizTold({ told, children }: { told: Promise<Told>; children: ReactNode }) {
  const [now, setNow] = useState<Told | null>(null);
  useEffect(() => {
    let on = true;
    told.then(
      async (t) => {
        // after the page has started, and never urgent: a change above a page React has not taken over yet makes it
        // take what the server drew off the screen and build it again (phone speed, 2027-01-02)
        await pageStarted();
        if (on) startTransition(() => setNow(t));
      },
      () => undefined
    );
    return () => {
      on = false;
    };
  }, [told]);
  return (
    <QuizGuardOff off={now?.guardOff ?? false}>
      <AskBarOn
        on={now?.tutor ?? false}
        voice={now?.voice}
        work={now?.work}
        verdicts={now?.verdicts}
        onSaw={actionSawVerdicts}
      >
        <RemixOn on={now?.remix ?? false}>{children}</RemixOn>
      </AskBarOn>
    </QuizGuardOff>
  );
}

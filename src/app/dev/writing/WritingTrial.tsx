"use client";
// The quiz as a student has it, under one bar that is only here: day or night, and a copy of what the
// pointer did.
import "@/components/portal/portal.css";
import { useRef, useState, type PointerEvent } from "react";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { portalFontVars } from "@/components/portal/fonts";
import { modeFor } from "@/lib/quiz/mode";
import { WRITING_QUESTIONS } from "./questions";
import styles from "./writing.module.css";

/** What the pointer really did, stroke by stroke: x, y and the time, so the pen can be tuned on a real
 *  hand. It stays on this page until it is copied. */
type Raw = { kind: string; at: number[][] };

export default function WritingTrial({
  world,
}: {
  /** Still pictures to stand in for the live place, where that cannot run. */
  world?: { day: string; night: string };
}) {
  const raw = useRef<Raw[]>([]);
  const [said, setSaid] = useState("");
  const [night, setNight] = useState(true);
  const [index, setIndex] = useState(0);
  useMode(night, false);
  const mounted = useMounted();
  if (!mounted) return null;
  const note = (e: PointerEvent, first: boolean) => {
    if (first) raw.current.push({ kind: e.pointerType, at: [] });
    else if (!e.buttons) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of events.length ? events : [e.nativeEvent])
      raw.current.at(-1)?.at.push([p.clientX, p.clientY, p.timeStamp].map(Math.round));
  };
  const copy = async () => {
    const text = JSON.stringify(raw.current.filter((r) => r.at.length > 3).slice(-60));
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Copied");
    } catch {
      setSaid("Couldn't copy");
    }
    setTimeout(() => setSaid(""), 1800);
  };
  return (
    <div className={`kp-shell ${portalFontVars} ${styles.page}`} data-night={night}>
      <div className={styles.bar}>
        <button type="button" onClick={copy}>
          {said || "Copy my writing"}
        </button>
        <button type="button" onClick={() => setNight(!night)}>
          {night ? "Day" : "Night"}
        </button>
      </div>
      <div
        className={styles.quiz}
        onPointerDownCapture={(e) => note(e, true)}
        onPointerMoveCapture={(e) => note(e, false)}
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

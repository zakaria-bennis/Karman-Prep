"use client";
// One module of a full-length exam on the quiz screen (QuizShell, unchanged): its countdown with hide and
// show, the question navigator, mark for review, the check-your-work page, and the calculator and
// reference sheet in Math. The clock comes from the server's deadline, so a reload or another device
// shows the same time left. Every answer and the time spent on each question are saved as the student
// works (every few seconds) and when the module is submitted or runs out.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import {
  clearWorkspaces,
  emptyWorkspace,
  loadWorkspaces,
  saveWorkspaces,
} from "@/lib/quiz/workspace";
import type { ModuleView } from "@/lib/exams/service";
import { EXIT_NOTICE } from "./exit-notice";
import s from "./exam.module.css";

type Entry = { answer: string | null; seconds: number; changes: number; flagged: boolean };

const SAVE_EVERY_MS = 15_000;

export function ExamModule({
  sittingId,
  module,
  serverNow,
  onSave,
  onSubmit,
}: {
  sittingId: string;
  module: ModuleView;
  serverNow: string;
  onSave(answers: (Entry & { questionId: string })[]): Promise<void>;
  onSubmit(answers: (Entry & { questionId: string })[]): Promise<void>;
}) {
  const router = useRouter();
  const attemptKey = `${sittingId}:${module.key}`;
  // The question the student is on is kept for this tab, so a reload reopens there and not on
  // question 1 (walk, 2026-12-01). Read after the first drawing: the server draws question 1, and
  // the browser's first drawing has to match it.
  const place = `kp-exam-at:${attemptKey}`;
  const [index, setIndex] = useState(0);
  const count = module.questions.length;
  useEffect(() => {
    try {
      const at = Number(window.sessionStorage.getItem(place));
      if (Number.isInteger(at) && at > 0 && at < count) setIndex(at);
    } catch {
      // a private window keeps nothing: a reload then opens on question 1
    }
  }, [place, count]);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(place, String(index));
    } catch {
      // as above
    }
  }, [place, index]);
  const [submitting, setSubmitting] = useState(false);
  const entries = useRef<Record<string, Entry>>({});
  const dirty = useRef(false);
  // the save on its way, if any: one at a time, so a slow save never lands after a newer one
  const inFlight = useRef<Promise<boolean> | null>(null);
  const leaving = useRef(false);
  const [unsaved, setUnsaved] = useState(false);

  // The module's start on this device's clock: the server's deadline, corrected for clock drift.
  const startedAtMs = useMemo(() => {
    const drift = Date.now() - new Date(serverNow).getTime();
    return new Date(module.deadline).getTime() + drift - module.seconds * 1000;
  }, [module.deadline, module.seconds, serverNow]);

  // What the server already holds (another device, a reload): seed the answers and the screen's memory.
  useMemo(() => {
    const seeded: Record<string, Entry> = {};
    for (const q of module.questions) {
      const saved = module.saved[q.id];
      seeded[q.id] = {
        answer: saved?.answer ?? null,
        seconds: saved?.seconds ?? 0,
        changes: saved?.changes ?? 0,
        flagged: saved?.flagged ?? false,
      };
    }
    entries.current = seeded;
    if (typeof window === "undefined") return;
    const stored = loadWorkspaces(attemptKey);
    let changed = false;
    for (const q of module.questions) {
      const saved = module.saved[q.id];
      if (!saved || stored[q.id]) continue;
      stored[q.id] = { ...emptyWorkspace(), answer: saved.answer, markedForReview: saved.flagged };
      changed = true;
    }
    if (changed) saveWorkspaces(attemptKey, stored);
    // an answer this tab kept that the server does not hold (a save that failed before a reload or
    // an Exit): back into the answers, to be saved, never sent empty at submit (data audit review)
    for (const q of module.questions) {
      const kept = stored[q.id];
      if (kept?.answer == null || seeded[q.id].answer !== null) continue;
      seeded[q.id] = { ...seeded[q.id], answer: kept.answer, flagged: kept.markedForReview };
      dirty.current = true;
    }
  }, [attemptKey, module.questions, module.saved]);

  const list = () =>
    Object.entries(entries.current).map(([questionId, e]) => ({ questionId, ...e }));

  const leave = () => router.push("/learn/tests");

  /** One save of every answer; false when it failed, and the answers wait for the next one. */
  function save(): Promise<boolean> {
    if (inFlight.current) return inFlight.current;
    dirty.current = false;
    const run = onSave(list())
      .then(
        () => true,
        () => {
          dirty.current = true;
          return false;
        }
      )
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  }

  // Save as the student works; a failed save waits for the next tick, and a tick is skipped while
  // a save is still on its way. After a failed Exit, a save that goes through leaves.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!dirty.current || submitting || inFlight.current) return;
      void save().then((ok) => {
        if (ok && leaving.current) leave();
      });
    }, SAVE_EVERY_MS);
    return () => clearInterval(timer);
    // save and leave read refs only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSave, submitting]);

  /** Exit: the last save, and one retry, before leaving (data audit review, 2026-12-04). */
  async function exit() {
    if (inFlight.current) await inFlight.current;
    const ok = !dirty.current || (await save()) || (await save());
    if (!ok) {
      console.error("[exam] answers not saved on Exit");
      // the notice is new words, off until approved (exit-notice.ts); off, Exit leaves as before
      if (EXIT_NOTICE.on) {
        leaving.current = true;
        setUnsaved(true);
        return;
      }
    }
    leave();
  }

  async function finish() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(list());
      clearWorkspaces(attemptKey);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <QuizShell
        mode={modeFor("timed", { baseSeconds: module.seconds, hasTutor: false })}
        questions={module.questions}
        total={module.questions.length}
        attemptKey={attemptKey}
        index={index}
        section={module.title}
        unit="module"
        reviews={{}}
        startedAtMs={startedAtMs}
        hasCalculator={module.section === "math"}
        onNavigate={setIndex}
        onSelectAnswer={(id, answer) => {
          const e = entries.current[id];
          if (!e) return;
          if (e.answer !== answer) e.changes = Math.min(999, e.changes + 1);
          e.answer = answer;
          dirty.current = true;
        }}
        onSignals={(signals) => {
          for (const item of signals.items) {
            const e = entries.current[item.questionId];
            if (!e) continue;
            e.seconds = Math.max(e.seconds, Math.round(item.activeMs / 1000));
            e.flagged = item.marked;
            dirty.current = true;
          }
        }}
        onFinish={() => void finish()}
        onExit={() => void exit()}
      />
      {unsaved && (
        <div className={s.veil} role="alert">
          <p>{EXIT_NOTICE.text}</p>
          <button type="button" onClick={leave}>
            {EXIT_NOTICE.leave}
          </button>
        </div>
      )}
      {submitting && (
        <div className={s.veil} role="status">
          Saving your answers…
        </div>
      )}
    </>
  );
}

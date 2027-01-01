"use client";
// One module of a full-length exam on the quiz screen (QuizShell, unchanged): its countdown with hide and
// show, the question navigator, the bookmark (which saves the question to the Library and marks it
// to come back to; founder, 2026-12-18), the check-your-work page, and the calculator and
// reference sheet in Math. The clock comes from the server's deadline, so a reload or another device
// shows the same time left. Every answer and the time spent on each question are saved as the student
// works (every few seconds) and when the module is submitted or runs out.
import { useEffect, useMemo, useRef, useState } from "react";
import { actionSetBookmark } from "@/app/learn/saved-question-actions";
import { NOT_SENT, QuizAlert } from "@/components/learn/quiz-shell/QuizAlert";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import { modeFor } from "@/lib/quiz/mode";
import { clearAnswerTimes, keepAnswerTime, settleAnswers } from "@/lib/quiz/answer-times";
import { SEND_AGAIN_MS, SUBMIT_GIVES_UP_MS, within } from "@/lib/quiz/hand-in";
import { givenAfter, useClockWatch, useSetBack } from "@/lib/quiz/server-clock";
import { useComeBack } from "@/lib/quiz/use-come-back";
import { useLeaveGuard } from "@/components/quiz-flows/use-leave-guard";
import { LeaveDialog } from "@/components/learn/quiz-shell/LeaveDialog";
import { clearMarks, keepMark, keptMarks, marksSaved } from "@/lib/quiz/kept-marks";
import { clearWorkspaces } from "@/lib/quiz/workspace";
import { examPathOf, type ExamPath } from "@/lib/quiz/signals";
import { EARLIER_KEPT } from "@/lib/exams/plan";
import type { ExamAnswerInput, ModuleView } from "@/lib/exams/service";
import { EXIT_NOTICE } from "./exit-notice";
import { SubmitRefused } from "./send-submit";
import s from "./exam.module.css";

type Entry = {
  answer: string | null;
  seconds: number;
  changes: number;
  flagged: boolean;
  /** Every pick and cross-out, for the student profile. */
  path?: ExamPath;
  /** When this answer was given, on the server's clock: with two devices the later one is kept. */
  answeredAt: string | null;
  /** What it replaced since the last save that arrived. */
  earlier?: ExamAnswerInput["earlier"];
};

const SAVE_EVERY_MS = 15_000;
/** An answer goes this long after it was given (or changed for the last time): a device that dies takes no
 *  more than that along, and a student trying out two choices is saved once. */
const ANSWER_GOES_AFTER_MS = 1_000;
/** A save that has not answered by then counts as failed, so the next tick can save (a request that
 *  never settles once stopped every autosave for the module; data audit review, 2026-12-04). */
const SAVE_GIVES_UP_MS = 8_000;
/** The longest Exit waits for the last save before leaving. */
const EXIT_WAITS_MS = 3_000;
/** The longest it is asked whether a module whose answer was lost is in. */
const ASK_GIVES_UP_MS = 8_000;

const at = (time: string | null | undefined) => (time ? Date.parse(time) : 0);

export function ExamModule({
  sittingId,
  module,
  serverNow,
  notice,
  onSave,
  onLeaving,
  onSubmit,
  onAsk,
  onClockMoved,
  onLook,
}: {
  sittingId: string;
  module: ModuleView;
  serverNow: string;
  /** A calm word beside the question: why the student was led here. */
  notice?: string | null;
  onSave(answers: (Entry & { questionId: string })[]): Promise<void>;
  /** The page is going away (closed, put aside, Back): one last save that outlives it. */
  onLeaving(answers: (Entry & { questionId: string })[]): void;
  /** `timeUp`: the clock ran out. "open": by the server's clock there is time left, so the module
   *  goes on. `signal` ends one that has taken too long. */
  onSubmit(
    answers: (Entry & { questionId: string })[],
    timeUp: boolean,
    signal: AbortSignal
  ): Promise<"open" | undefined | void>;
  /** A submit's answer was lost: true when the module is in after all, and the screen moves on. */
  onAsk(): Promise<boolean>;
  /** This device's clock was set: the server's is to be read again (a new `serverNow`). */
  onClockMoved(): Promise<void>;
  /** Reads the exam again, for what another device answered (a new `module`). False when this module is no
   *  longer the open one. */
  onLook(): Promise<boolean>;
}) {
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
  // why the last Submit did not go through: said where it was pressed, until the student moves on
  const [notSent, setNotSent] = useState<string | null>(null);
  // pinched bigger: the veil beside the quiz screen goes solid too (exam.module.css)
  const pinched = usePinched();
  const entries = useRef<Record<string, Entry>>({});
  const dirty = useRef(false);
  /** When the answer that Karman has from this device was given, by question. */
  const savedAt = useRef<Record<string, string | null>>({});
  // the save on its way, if any: one at a time, so a slow save never lands after a newer one
  const inFlight = useRef<Promise<boolean> | null>(null);
  const leaving = useRef(false);
  // the clock ran out: the submit is sent until it arrives
  const timeUp = useRef(false);
  const sending = useRef(false);
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => void (onScreen.current = false);
  }, []);
  const [unsaved, setUnsaved] = useState(false);
  // Exit is waiting for the last save: its controls show busy (no new words)
  const [exiting, setExiting] = useState(false);

  // how far this device's clock is ahead of the server's
  const ahead = useMemo(() => Date.now() - new Date(serverNow).getTime(), [serverNow]);
  const drift = ahead - useSetBack(serverNow);
  useClockWatch(serverNow, onClockMoved);
  // The module's start on this device's clock: the server's deadline, corrected for clock drift.
  const startedAtMs = useMemo(
    () => new Date(module.deadline).getTime() + drift - module.seconds * 1000,
    [module.deadline, module.seconds, drift]
  );

  // the module these answers were seeded for: a new copy of the same module (the state read again
  // after a submit that failed) must not put back the server's older answers over unsaved ones
  const seededFor = useRef<string | null>(null);

  // What the server already holds (another device, a reload): seed the answers and the screen's memory.
  const answers = useMemo(() => {
    const again = seededFor.current === attemptKey;
    seededFor.current = attemptKey;
    // a bookmark set or taken off since the last save is this device's too
    const marks = again ? keptMarks(attemptKey) : {};
    const seeded: Record<string, Entry> = {};
    for (const q of module.questions) {
      const saved = module.saved[q.id];
      const mine = entries.current[q.id];
      // the same module again: what this device holds stays, and only a question it never touched
      // takes the server's copy (reliability sweep, 2026-12-09)
      const touched = mine && (mine.answer !== null || mine.changes > 0 || mine.flagged);
      if (again && mine && (touched || q.id in marks)) {
        // unless another device answered it later
        if (at(saved?.answeredAt) > at(mine.answeredAt))
          Object.assign(mine, { answer: saved.answer, answeredAt: saved.answeredAt });
        seeded[q.id] = mine;
        continue;
      }
      seeded[q.id] = {
        answer: saved?.answer ?? null,
        seconds: Math.max(saved?.seconds ?? 0, (again && mine?.seconds) || 0),
        changes: saved?.changes ?? 0,
        flagged: saved?.flagged ?? false,
        answeredAt: saved?.answeredAt ?? null,
        ...(again && mine?.path && { path: mine.path }),
      };
    }
    entries.current = seeded;
    if (typeof window === "undefined") return undefined;
    // the newer of this tab's answer and the server's, which another device may have changed since
    // (reliability A9)
    const server = Object.fromEntries(
      Object.keys(module.saved).map((id) => {
        const e = seeded[id] ?? module.saved[id];
        return [id, { answer: e.answer, at: e.answeredAt ?? null }];
      })
    );
    const ids = module.questions.map((q) => q.id);
    for (const [id, now] of Object.entries(settleAnswers(attemptKey, ids, server))) {
      const e = seeded[id];
      // one with no time yet is given its own when the quiz screen reports it
      if (!now.unsent || !now.at) continue;
      if (now.answer !== e.answer) e.changes = Math.min(999, e.changes + 1);
      seeded[id] = { ...e, answer: now.answer, answeredAt: now.at };
      dirty.current = true;
    }
    return again
      ? Object.fromEntries(Object.entries(seeded).map(([id, e]) => [id, e.answer]))
      : undefined;
  }, [attemptKey, module.questions, module.saved]);

  // What this module already had bookmarked when it opened: the server's copy ("flagged"), then what this
  // tab has not saved yet. Read after the first drawing, like the place above, and once: from then on the
  // quiz screen keeps the marks itself.
  const [bookmarked, setBookmarked] = useState<Record<string, "bookmark">>();
  useEffect(() => {
    for (const [id, on] of Object.entries(keptMarks(attemptKey))) {
      const e = entries.current[id];
      if (!e || e.flagged === on) continue;
      e.flagged = on;
      dirty.current = true;
    }
    const marked = Object.entries(entries.current).filter(([, e]) => e.flagged);
    setBookmarked(Object.fromEntries(marked.map(([id]) => [id, "bookmark" as const])));
  }, [attemptKey]);
  /** On at once in this tab and with the next save, not only once the question is left. */
  const setMark = (id: string, on: boolean) => {
    const e = entries.current[id];
    if (!e) return;
    e.flagged = on;
    dirty.current = true;
    keepMark(attemptKey, id, on);
  };

  const list = () =>
    Object.entries(entries.current).map(([questionId, e]) => ({ questionId, ...e }));

  // every way out asks first: Exit, and the browser's Back, which is a swipe from the side on a phone or a tablet
  const guard = useLeaveGuard(true, "/learn/tests");
  const leave = guard.leave;

  /** When an answer not saved yet was given; 0 for none. */
  const pickedAt = useRef(0);
  /** One save of every answer; false when it failed, and the answers wait for the next one. */
  function save(): Promise<boolean> {
    if (inFlight.current) return inFlight.current;
    dirty.current = false;
    const answers = list();
    const sent = onSave(answers).then(
      () => {
        marksSaved(attemptKey, answers);
        for (const a of answers) {
          savedAt.current[a.questionId] = a.answeredAt;
          const e = entries.current[a.questionId];
          const since = e?.earlier?.filter((x) => at(x.answeredAt) > at(a.answeredAt));
          if (e) e.earlier = since?.length ? since : undefined;
        }
        return true;
      },
      () => false
    );
    const run = within(sent, SAVE_GIVES_UP_MS, false)
      .then((ok) => {
        if (!ok) dirty.current = true;
        return ok;
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  }

  // Save as the student works; a failed save waits for the next tick, and a tick is skipped while
  // a save is still on its way. After a failed Exit, a save that goes through leaves.
  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => {
      if (!dirty.current || submitting || inFlight.current) return;
      const now = Date.now();
      const answered = pickedAt.current > 0 && now - pickedAt.current >= ANSWER_GOES_AFTER_MS;
      if (!answered && now - last < SAVE_EVERY_MS) return;
      last = now;
      pickedAt.current = 0;
      void save().then((ok) => {
        if (ok && leaving.current) leave();
      });
    }, 1_000);
    return () => clearInterval(timer);
    // save and leave read refs only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSave, submitting]);

  // The page may never come back once it is hidden (a phone closes it in the background), closed or left by
  // Back: what the timer has not saved yet goes now. The tab stays the one to say it was saved, so a send
  // that fails is sent again by the timer when the page is still there. A save still on its way may go with
  // the page, so until it is answered its answers go again (the server keeps the later of two).
  useEffect(() => {
    const send = () => (dirty.current || inFlight.current) && onLeaving(list());
    const hidden = () => document.hidden && send();
    window.addEventListener("pagehide", send);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", send);
      document.removeEventListener("visibilitychange", hidden);
    };
    // list reads refs only
  }, [onLeaving]);
  const lastSend = useRef(onLeaving);
  useEffect(() => {
    lastSend.current = onLeaving;
  }, [onLeaving]);
  useEffect(
    () => () => {
      // a module being submitted takes its answers along
      if ((dirty.current || inFlight.current) && !sending.current) lastSend.current(list());
    },
    []
  );

  // Two devices in one exam: what the other one answered is fetched as the student comes back to this one, and as
  // "Check your work" opens, so no question is shown as empty that is not.
  const look = useComeBack(async () => {
    if (sending.current) return;
    // handed in over there: a save is refused, and that says so to the student
    if (!(await onLook().catch(() => true)) && !sending.current) void save();
  });

  /** The last save, and one retry. */
  async function lastSave(): Promise<boolean> {
    if (inFlight.current) await inFlight.current;
    return !dirty.current || (await save()) || (await save());
  }

  /** Exit: the last save, and one retry, for at most a few seconds, then leave (data audit
   *  review, 2026-12-04: on a stalled connection Exit once did nothing). */
  async function exit() {
    if (exiting) return;
    setExiting(true);
    const ok = await within(lastSave(), EXIT_WAITS_MS, false);
    setExiting(false);
    if (!ok) {
      console.error("[exam] answers not saved on Exit");
      // the notice is new words, off until approved (exit-notice.ts); off, Exit leaves as before
      if (EXIT_NOTICE.on) {
        leaving.current = true;
        guard.stay();
        setUnsaved(true);
        return;
      }
    }
    leave();
  }

  /** The module is in: nothing of it is kept on this device any more. */
  const forget = () => {
    dirty.current = false;
    clearWorkspaces(attemptKey);
    clearAnswerTimes(attemptKey);
    clearMarks(attemptKey);
  };

  /** Submits the module. Before its time is up a failed submit gives the screen back; once it is up
   *  the clock will not ask again, so the submit is sent until the server has it. The server alone
   *  decides which answers were in time. */
  async function finish(reason?: "time") {
    if (reason === "time") timeUp.current = true;
    if (sending.current) return;
    sending.current = true;
    setSubmitting(true);
    setNotSent(null);
    while (onScreen.current) {
      const sent = new AbortController();
      try {
        // a save still on its way lands before the submit (it gives up after a few seconds); one that
        // lands after the module ended is refused by the server (exams/plan.ts acceptsAnswers)
        if (inFlight.current) await inFlight.current;
        const answer = await within<"open" | "late" | void>(
          onSubmit(list(), timeUp.current, sent.signal),
          SUBMIT_GIVES_UP_MS,
          "late"
        );
        if (answer === "late") {
          sent.abort();
          throw new Error("Exam submit not answered");
        }
        if (answer === "open") {
          timeUp.current = false;
          break;
        }
        forget();
        break;
      } catch (e) {
        dirty.current = true;
        // only the answer may have been lost: the server is asked before the student is told it failed
        const lost = !timeUp.current && !(e instanceof SubmitRefused);
        const asked = () => onAsk().catch(() => false);
        if (lost && (await within(asked(), ASK_GIVES_UP_MS, false))) {
          forget();
          break;
        }
        // read again: the time can run out while it is asked
        if (!timeUp.current) {
          setNotSent(e instanceof SubmitRefused ? e.message : NOT_SENT);
          break;
        }
        await new Promise((done) => setTimeout(done, SEND_AGAIN_MS));
      }
    }
    sending.current = false;
    setSubmitting(false);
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
        saved={bookmarked}
        onToggleBookmark={(id, on) => {
          setMark(id, on);
          return actionSetBookmark({ questionId: id, on }).catch((e: unknown) => {
            // the quiz screen takes it back and says so
            setMark(id, !on);
            throw e;
          });
        }}
        startedAtMs={startedAtMs}
        hasCalculator={module.section === "math"}
        onNavigate={(to) => {
          setNotSent(null);
          setIndex(to);
        }}
        feedback={<QuizAlert text={notSent} />}
        notice={notice}
        onSelectAnswer={(id, answer) => {
          const e = entries.current[id];
          if (!e) return;
          if (e.answer !== answer) {
            if (e.answeredAt && e.answeredAt !== savedAt.current[id])
              e.earlier = [
                ...(e.earlier ?? []),
                { answer: e.answer, answeredAt: e.answeredAt },
              ].slice(-EARLIER_KEPT);
            e.changes = Math.min(999, e.changes + 1);
            e.answeredAt = givenAfter(Date.now() - drift, e.answeredAt);
            keepAnswerTime(attemptKey, id, e.answeredAt, answer);
          }
          e.answer = answer;
          dirty.current = true;
          pickedAt.current = Date.now();
        }}
        onSignals={(signals) => {
          for (const item of signals.items) {
            const e = entries.current[item.questionId];
            if (!e) continue;
            e.seconds = Math.max(e.seconds, Math.round(item.activeMs / 1000));
            // the bookmark is setMark's alone: a reload draws question 1 for a moment before its marks are
            // known, and what is said of it as it is left would take its bookmark off
            // another device's fuller path is not replaced by an untouched one
            if (item.picks.length || item.crossed.length) e.path = examPathOf(item);
            dirty.current = true;
          }
        }}
        answers={answers}
        onCheck={look}
        onFinish={(reason) => void finish(reason)}
        submitting={submitting}
        onExit={guard.ask}
        asking={
          guard.asking ? (
            <LeaveDialog
              title="Leave this module?"
              onStay={guard.stay}
              onLeave={() => void exit()}
              leaving={exiting}
            />
          ) : null
        }
      />
      {unsaved && (
        <div className={s.veil} data-pinched={pinched || undefined} role="alert">
          <p>{EXIT_NOTICE.text}</p>
          <button type="button" onClick={leave}>
            {EXIT_NOTICE.leave}
          </button>
        </div>
      )}
      {submitting && (
        <div className={s.veil} data-pinched={pinched || undefined} role="status">
          Saving your answers…
        </div>
      )}
    </>
  );
}

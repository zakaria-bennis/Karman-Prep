"use client";
// The placard a time trial, endless mode and the Daily 10 start from (founder, 2026-12-22: "a placard that
// renders over the quiz engine while the quiz engine is blurred"; his pick, the glass one). It replaced three
// whole start pages. The questions load behind it, so the student reads the goal, not a loading screen:
//   trial    what it is on, its level of three, and the goal in three squares: how many questions, the time
//            for that many at this level, and the accuracy that passes it
//   endless  what it draws from, the three hearts, what a wrong answer costs, and the best run, if any; a run
//            left open, the hearts it has left, and Keep going
//   daily    the streak, and the ten; come back to half done, how many are in, and Keep going (gap G168)
//   short    a skill set of fewer than eight, a Free plan's last questions: that it can't raise the level.
//            Any other skill set opens straight onto its questions
// What is behind it is only the quiz's shape (Behind): the quiz itself is drawn on Start, so its clocks and
// its record of the first question begin with the student.
import { useEffect, useId, useRef, useState } from "react";
import { portalFontVars } from "@/components/portal/fonts";
import type { RunView } from "@/lib/assembler/run-types";
import { trialName, trialNames } from "@/lib/play/trial-name";
import type { PlayScope, TrialScope } from "@/lib/play/types";
import { accuracyBar, formatClock, TRIAL_LEVELS, trialLevel } from "@/lib/student/time-trial";
import type { Begun } from "@/lib/portal/begun";
import { usePortalData, useStreak } from "../portalData";
import { readPlay } from "./readPlay";
import type { PlayRequest } from "./usePlay";
import styles from "./placard.module.css";

export type PlacardOf =
  | { kind: "trial"; name: string; scope: TrialScope | null }
  | { kind: "endless"; name: string; scope: PlayScope | null }
  | { kind: "daily" }
  | { kind: "short"; name: string; questions: number };

/** The placard a request starts under, or null for one that opens straight onto its questions. */
export function placardOf(request: PlayRequest): PlacardOf | null {
  switch (request.kind) {
    case "daily":
      return { kind: "daily" };
    case "endless":
      return { kind: "endless", name: trialName(request.scope), scope: request.scope };
    case "trial":
      return { kind: "trial", name: trialNames(request.scope), scope: request.scope };
    case "demo": {
      const p = request.placard;
      return !p ? null : p.kind === "daily" ? { kind: "daily" } : { ...p, scope: null };
    }
    default:
      return null;
  }
}

const COPY = {
  trial: { title: "Time trial", start: "Start time trial" },
  endless: {
    title: "Endless mode",
    start: "Start endless",
    how: "Endless questions. Every wrong answer costs a heart, and the run ends when all three are gone.",
    hearts: ["No hearts left", "One heart left", "Two hearts left", "Three hearts"],
    on: "Keep going",
    done: (n: number) => `${n} answered so far. Pick up where you left off.`,
    best: (n: number) => `Your best run is ${n}`,
  },
  daily: {
    title: "Daily 10",
    start: "Start Daily 10",
    how: "Ten questions, picked from what you need most today.",
    streak: (n: number) => `${n} day streak`,
    on: "Keep going",
    done: (n: number, of: number) => `${n} of ${of} done. Pick up where you left off.`,
  },
  short: {
    title: "Skill set",
    start: "Start skill set",
    how: (n: number) =>
      `This set has ${n} ${n === 1 ? "question" : "questions"}, so it can\u2019t raise your level.`,
  },
  goal: "Your goal",
  level: (n: number) => `Level ${n}`,
  of: (n: number) => `Level ${n} of ${TRIAL_LEVELS}`,
  questions: "questions",
  time: "minutes",
  accuracy: "accuracy",
  close: "Close",
  busy: "One moment",
  slow: "This is taking longer than usual.",
  again: "Try again",
} as const;

type Goal = { level: number; questions: number; seconds: number; bar: number };

/** Stand-ins for the design page. */
const DEMO: { goal: Goal; best: number } = {
  goal: { level: 1, questions: 15, seconds: 1065, bar: 0.75 },
  best: 27,
};

/** The round's numbers: from the round itself once it is here, else from a quick read of what comes next. */
function useGoal(what: PlacardOf, view: RunView | null): Goal | null {
  const scope = what.kind === "trial" ? what.scope : null;
  const demo = what.kind === "trial" && !what.scope;
  const [next, setNext] = useState<Goal | null>(demo ? DEMO.goal : null);
  const here = !!view;
  useEffect(() => {
    if (!scope || here) return;
    let live = true;
    readPlay("trial-standing", scope)
      .then((r) => {
        if (!live || !r.ok) return;
        const { start, questions, seconds } = r.value;
        const bar = accuracyBar(start.baseline);
        setNext({ level: trialLevel(start.multiplier), questions, seconds, bar });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [scope, here]);
  if (!view?.trial) return next;
  return {
    level: trialLevel(view.trial.multiplier),
    questions: view.total,
    seconds: view.sections[0]?.seconds ?? 0,
    bar: view.trial.bar,
  };
}

/** The best run so far here; 0 when there is none, and then nothing is said of it. */
function useBest(what: PlacardOf): number {
  const scope = what.kind === "endless" ? what.scope : null;
  const [best, setBest] = useState(what.kind === "endless" && !what.scope ? DEMO.best : 0);
  useEffect(() => {
    if (!scope) return;
    let live = true;
    readPlay("endless-best", scope)
      .then((r) => live && r.ok && setBest(r.value.run))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [scope]);
  return best;
}

/** `still`: in a run left open it is as it is, and none of them shows how one is lost. */
function Heart({ lost, still }: { lost: boolean; still: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-lost={lost || undefined}
      data-still={still || undefined}
    >
      <path d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.900a4.600 4.600 0 0 1 8.500 2.400C20.500 15.500 12 20.500 12 20.500Z" />
    </svg>
  );
}

/** A square of the goal. Its number is a soft bar until it is known. */
function Square({ value, label }: { value: string | null; label: string }) {
  return (
    <li>
      {value === null ? <i className={styles.soon} aria-hidden="true" /> : <b>{value}</b>}
      {label}
    </li>
  );
}

function Trial({ what, view }: { what: PlacardOf & { kind: "trial" }; view: RunView | null }) {
  const goal = useGoal(what, view);
  const level = goal?.level ?? 0;
  return (
    <>
      <p className={styles.sub}>{what.name}</p>
      <p className={styles.level} aria-label={level ? COPY.of(level) : undefined}>
        {level ? COPY.level(level) : "\u00a0"}
        {Array.from({ length: TRIAL_LEVELS }, (_, i) => (
          <i key={i} data-on={i < level || undefined} aria-hidden="true" />
        ))}
      </p>
      <div className={styles.goal}>
        <h3>{COPY.goal}</h3>
        <ul>
          <Square value={goal && String(goal.questions)} label={COPY.questions} />
          <Square
            value={goal && formatClock(goal.seconds).replace(/^(\d+):00$/, "$1")}
            label={COPY.time}
          />
          <Square value={goal && `${Math.round(goal.bar * 100)}%`} label={COPY.accuracy} />
        </ul>
      </div>
    </>
  );
}

const HEARTS = 3;

function Endless({
  what,
  open,
}: {
  what: PlacardOf & { kind: "endless" };
  /** The run they left open, if they did. */
  open: RunView | null;
}) {
  const best = useBest(what);
  const missed = Object.values(open?.reviews ?? {}).filter((r) => !r.isCorrect).length;
  const left = Math.max(0, HEARTS - missed);
  return (
    <>
      <p className={styles.sub}>{what.name}</p>
      <div className={styles.hearts} role="img" aria-label={COPY.endless.hearts[left]}>
        {Array.from({ length: HEARTS }, (_, i) => (
          <Heart key={i} lost={i >= left} still={!!open} />
        ))}
      </div>
      <p className={styles.how}>{open ? COPY.endless.done(open.answered) : COPY.endless.how}</p>
      {best > 0 && <p className={styles.best}>{COPY.endless.best(best)}</p>}
    </>
  );
}

/** How far into today's ten they are: from the run once it is here, before that from what the portal read. Null
 *  when they have not begun. */
function useHalfDone(what: PlacardOf, view: RunView | null): Begun | null {
  const read = usePortalData()?.begun?.daily;
  if (what.kind !== "daily") return null;
  const far = view ?? read;
  return far && far.answered > 0 ? far : null;
}

function Daily({ half }: { half: Begun | null }) {
  const streak = useStreak();
  return (
    <>
      {streak > 0 && <p className={styles.sub}>{COPY.daily.streak(streak)}</p>}
      <div className={styles.dots} aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <i
            key={i}
            // answered ones are lit, so before the first none is
            data-ahead={i >= (half?.answered ?? 0) || undefined}
            style={{ animationDelay: `${0.25 + i * 0.045}s` }}
          />
        ))}
      </div>
      <p className={styles.how}>
        {half ? COPY.daily.done(half.answered, half.total) : COPY.daily.how}
      </p>
    </>
  );
}

/** The quiz screen's shape: its bars, its two sheets, the choices. Always under a blur. */
function Behind() {
  return (
    <div className={styles.shape} aria-hidden="true">
      <div className={styles.bar} />
      <div className={styles.sheets}>
        <div>
          <i />
          <i />
          <i />
        </div>
        <div>
          <i />
          <b />
          <b />
          <b />
          <b />
        </div>
      </div>
      <div className={styles.bar} />
    </div>
  );
}

export function PlacardOver({
  placard,
  view,
  shown,
  behind,
  pressed,
  slow,
  onStart,
  onAgain,
  onClose,
}: {
  placard: PlacardOf;
  /** The run, once its questions are here. */
  view: RunView | null;
  /** The placard is up; false once the quiz has taken over, and it leaves. */
  shown: boolean;
  /** The blurred quiz is behind it, or behind an error. */
  behind: boolean;
  /** Start was pressed, and the questions are still on their way. */
  pressed: boolean;
  slow: boolean;
  onStart(): void;
  /** Asks for the questions again, when they are taking too long. */
  onAgain(): void;
  onClose(): void;
}) {
  const title = useId();
  const start = useRef<HTMLButtonElement>(null);
  // both stay a moment after they are done with, to leave the screen
  const [gone, setGone] = useState(false);
  const [cleared, setCleared] = useState(false);
  useEffect(() => {
    if (shown) return;
    const timer = window.setTimeout(() => setGone(true), 420);
    return () => window.clearTimeout(timer);
  }, [shown]);
  useEffect(() => {
    if (behind) return;
    const timer = window.setTimeout(() => setCleared(true), 620);
    return () => window.clearTimeout(timer);
  }, [behind]);
  useEffect(() => {
    if (!shown) return;
    start.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, onClose]);
  const half = useHalfDone(placard, view);
  const run = placard.kind === "endless" && view && view.answered > 0 ? view : null;
  if (gone && cleared) return null;
  const words = COPY[placard.kind];
  const waiting = pressed && shown;
  return (
    <div className={`${portalFontVars} ${styles.over}`} data-up={shown || undefined}>
      {!cleared && (
        <div className={styles.behind} data-clear={!behind || undefined}>
          <Behind />
        </div>
      )}
      {!gone && (
        <div className={styles.stand}>
          <section
            className={styles.placard}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title}
            inert={!shown}
          >
            <button
              type="button"
              className={styles.close}
              aria-label={COPY.close}
              onClick={onClose}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </button>
            <h2 id={title}>{words.title}</h2>
            {placard.kind === "trial" && <Trial what={placard} view={view} />}
            {placard.kind === "endless" && <Endless what={placard} open={run} />}
            {placard.kind === "daily" && <Daily half={half} />}
            {placard.kind === "short" && (
              <>
                <p className={styles.sub}>{placard.name}</p>
                <p className={styles.how}>{COPY.short.how(placard.questions)}</p>
              </>
            )}
            <button
              ref={start}
              type="button"
              className={styles.start}
              data-busy={waiting || undefined}
              aria-busy={waiting || undefined}
              onClick={() => !pressed && onStart()}
            >
              {waiting && <span className={styles.ring} aria-hidden="true" />}
              {waiting ? COPY.busy : half ? COPY.daily.on : run ? COPY.endless.on : words.start}
            </button>
            {waiting && slow && (
              <div className={styles.slow} role="status">
                <p>{COPY.slow}</p>
                <button type="button" onClick={onAgain}>
                  {COPY.again}
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

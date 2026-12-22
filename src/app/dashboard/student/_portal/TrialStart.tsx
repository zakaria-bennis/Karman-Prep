"use client";

// A time trial's start page (founder, 2026-11-20: time trials feel "hyped"). Opened from a skill's
// page, a domain or a section (the same store as endless mode, endless.ts), in the Daily 10's layout:
//   Left    the racing stopwatch, flames off its back, in its window; the name of what the trial is
//           on and its round; and the pace, three steps, the SAT's own time, 0.9 of it
//           and 0.8, with this round lit.
//           Two or three skills together (from the study plan) are named under it.
//   Right   the rules: the questions and the clock, and the accuracy that makes the next round
//           faster; then one green Start, and a count of three before the first question.
// Never skipped; nothing starts until Start. A signed-in student's round is read from the server;
// the design page shows round 1.
import kit from "@/components/portal-kit/kit.module.css";
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";
import {
  formatClock,
  TRIAL_FLOOR,
  TRIAL_MODULE,
  TRIAL_QUESTIONS,
  TRIAL_START,
  TRIAL_STEP,
  trialSeconds,
} from "@/lib/student/time-trial";
import { skill72, SKILLS72 } from "@/lib/skills/ids72";
import type { PlayScope, TrialScope } from "@/lib/play/types";
import { readPlay } from "./play/readPlay";
import { closeEndless, type EndlessRun } from "./endless";
import lib from "./library.module.css";
import { Icon } from "./practice";
import { usePortalData } from "./portalData";
import { usePlay } from "./play/usePlay";
import styles from "./dailyStart.module.css";
import own from "./endlessStart.module.css";
import t from "./trialStart.module.css";

const KIND = { skill: "Skill", domain: "Domain", section: "Section" } as const;
const NOTCHES = Math.round((TRIAL_START - TRIAL_FLOOR) / TRIAL_STEP) + 1;

/** The scope a start page's run stands for. */
export function scopeOf(run: EndlessRun): PlayScope | null {
  if (run.kind === "section")
    return run.name === "Math" || run.name === "Reading and Writing"
      ? { kind: "section", section: run.name }
      : null;
  if (run.kind === "domain") return { kind: "domain", domain: run.name };
  const skill = SKILLS72.find((s) => s.name === run.name);
  return skill ? { kind: "skill", skillId: skill.id } : null;
}

type Standing = {
  round: number;
  multiplier: number;
  bar: number;
  questions: number;
  seconds: number;
};

export function TrialStart({
  run,
  scope: given,
  onClosed,
}: {
  run: Pick<EndlessRun, "kind" | "name">;
  /** The study plan's own trial, of one to three skills (else what `run` names). */
  scope?: TrialScope;
  /** The trial was left, `finished` when it reached its ending; on the design page, on Start. */
  onClosed?: (finished: boolean) => void;
}) {
  const real = usePortalData() !== null;
  const scope = given ?? scopeOf(run);
  const { layer, play } = usePlay(undefined, onClosed);
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  // until the student's own round is read: round 1
  const ids = scope?.kind === "skills" ? scope.skillIds : [];
  const about = scope?.kind === "skill" ? scope.skillId : ids[0];
  const section = scope?.kind === "section" ? scope.section : skill72(about ?? "")?.section;
  const subject =
    (section ?? SKILLS72.find((s) => s.domain === run.name)?.section) === "Math"
      ? "math"
      : "reading";
  const first =
    run.kind === "section"
      ? TRIAL_MODULE[subject].questions
      : run.kind === "domain"
        ? TRIAL_QUESTIONS.domain
        : TRIAL_QUESTIONS.skills[Math.max(1, ids.length) - 1];
  const [standing, setStanding] = useState<Standing>({
    round: 1,
    multiplier: TRIAL_START,
    bar: 0.75,
    questions: first,
    seconds: trialSeconds(subject, TRIAL_START, first),
  });
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!real || !scope) return;
    let live = true;
    readPlay("trial-standing", scope)
      .then((r) => {
        if (!live || !r.ok) return;
        const s = r.value.start;
        setStanding({
          round: s.round,
          multiplier: s.multiplier,
          bar: Math.max(0, s.baseline.accuracy - 0.05),
          questions: r.value.questions,
          seconds: r.value.seconds,
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [real, run.kind, run.name]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersStill()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-rise]",
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, ease: "power3.out", stagger: 0.07 }
      );
      gsap.fromTo(
        "[data-how]",
        { x: 18, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.45, ease: "power3.out", stagger: 0.08, delay: 0.35 }
      );
      // the notches light up to this round, fast, like a rev counter
      gsap.fromTo(
        "[data-notch]",
        { scaleY: 0.2, opacity: 0.2 },
        { scaleY: 1, opacity: 1, duration: 0.25, ease: "back.out(3)", stagger: 0.035, delay: 0.5 }
      );
    }, el);
    return () => ctx.revert();
  }, [run.kind, run.name]);

  // three, two, one: then the quiz
  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      setCount(null);
      if (scope && real) play({ kind: "trial", scope }, start.current);
      else if (onClosed) onClosed(true);
      else closeEndless();
      return;
    }
    const tick = window.setTimeout(() => setCount((n) => (n === null ? null : n - 1)), 650);
    return () => window.clearTimeout(tick);
  }, [count, scope, real, play, onClosed]);

  const here = Math.round((TRIAL_START - standing.multiplier) / TRIAL_STEP);
  const how = [
    {
      icon: <Icon name="trial" size={58} />,
      words: `${standing.questions} questions in ${formatClock(standing.seconds)}`,
    },
    {
      icon: <span className={t.bar}>{Math.round(standing.bar * 100)}%</span>,
      words:
        standing.multiplier > TRIAL_FLOOR
          ? `Finish in time with ${Math.round(standing.bar * 100)}% right and the next round is 10% faster`
          : `Finish in time with ${Math.round(standing.bar * 100)}% right at the fastest pace`,
    },
  ];
  return (
    <div ref={ref} className={`${lib.library} ${styles.page} ${t.page}`}>
      <div className={styles.left}>
        <section className={`${lib.glass} ${styles.today}`} data-rise>
          <div className={`${styles.window} ${t.window}`}>
            <span className={t.watch} aria-hidden="true">
              <Icon name="trial" size={180} />
            </span>
          </div>
          <div className={styles.hello}>
            <h2>{run.name}</h2>
            <p>
              {KIND[run.kind]} time trial, round {standing.round}
            </p>
            {scope?.kind === "skills" && (
              <p>{scope.skillIds.map((id) => skill72(id)?.name).join(", ")}</p>
            )}
          </div>
        </section>

        <section className={`${lib.glass} ${styles.streak} ${t.pace}`} data-rise>
          <p>
            <b>{standing.multiplier.toFixed(1)}× the SAT&rsquo;s time</b>
          </p>
          <ol className={t.track} aria-label={`Pace ${here + 1} of ${NOTCHES}`}>
            {Array.from({ length: NOTCHES }, (_, i) => (
              <li
                key={i}
                data-notch
                data-past={i < here || undefined}
                data-here={i === here || undefined}
              />
            ))}
          </ol>
        </section>
      </div>

      <section className={`${lib.glass} ${styles.mix}`} data-rise>
        <h2>Rules</h2>
        <ul className={own.how}>
          {how.map((h) => (
            <li key={h.words} data-how>
              <span className={own.mark}>{h.icon}</span>
              <b>{h.words}</b>
            </li>
          ))}
        </ul>
        <button
          ref={start}
          type="button"
          className={`${kit.go} ${styles.start}`}
          onClick={() => setCount(prefersStill() ? 0 : 3)}
        >
          <span>Start time trial</span>
          <Icon name="go" size={20} />
        </button>
      </section>

      {count !== null && count > 0 && (
        <div className={t.count} aria-live="assertive">
          <b key={count}>{count}</b>
        </div>
      )}
      {layer}
    </div>
  );
}

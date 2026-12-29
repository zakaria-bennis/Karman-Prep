"use client";
// The score box the college list and the country pages open with, and the two ways on from it: the
// plan-finder, which is handed the score and the goal and never asks for them again, or the free practice
// test for a student with no score yet.
import { useEffect, useId, useSyncExternalStore, type ReactNode } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { track } from "@/lib/analytics/client";
import { readScore, SCORE, scoreDigits, startsScore } from "@/lib/marketing/search/college-scores";
import { handOver } from "@/lib/onboarding/from-page";
import { readKnown } from "@/lib/onboarding/known";

/** The score in the box, one for the whole page: every section that measures something reads the same number.
 *  A whole score is put to the nearest ten in the box itself, so the box never shows one number while the list
 *  uses another. While one is half typed, everything waits on the last whole one, and leaving the box puts that
 *  one back in it. `own` says the number is the visitor's, not the one the page opened with; `fixed`, that what
 *  they typed was not a score the SAT gives and was put right, which the page then says. */
type Held = { typed: string; score: number; own: boolean; fixed: boolean };
const FIRST: Held = { typed: String(SCORE.start), score: SCORE.start, own: false, fixed: false };
let held = FIRST;
const watching = new Set<() => void>();
const set = (next: Held) => {
  held = next;
  watching.forEach((tell) => tell());
};
const hold = (typed: string) => {
  const score = readScore(typed);
  set(
    score === null
      ? { ...held, typed, fixed: false }
      : { typed: String(score), score, own: true, fixed: score !== Number(typed) }
  );
};
/** The box is left, or Enter pressed, on something that is not a score. */
const settle = () => {
  if (readScore(held.typed) === null) set({ ...held, typed: String(held.score), fixed: true });
};
const watch = (tell: () => void) => {
  // the page opens afresh each time it is come to
  if (!watching.size) held = FIRST;
  watching.add(tell);
  return () => void watching.delete(tell);
};

export function useScore() {
  const { typed, score, own, fixed } = useSyncExternalStore(
    watch,
    () => held,
    () => FIRST
  );
  // a score given before, on another page or in the plan-finder, is not asked for again
  useEffect(() => {
    const before = readKnown().score;
    if (!held.own && before && readScore(before) !== null) hold(before);
  }, []);
  return {
    typed,
    score,
    own,
    fixed,
    wrong: readScore(typed) === null && !startsScore(typed),
    settle,
    type: (value: string) => hold(scoreDigits(value)),
  };
}

/** Counts the press and hands the score and the goal to the plan-finder. A score nobody typed is not one. */
const carry = (at: string, { own, score }: ReturnType<typeof useScore>, goal: number | null) => {
  track("form_step", { form: "search_page", step: at, kind: "next" });
  handOver({ score: own ? score : null, goal });
};

/** The way on from the row that was tapped, where the score box is off the screen (search.css shows it on a
 *  phone only). */
export function RowPlan({
  at,
  state,
  goal,
  label,
}: {
  at: string;
  state: ReturnType<typeof useScore>;
  goal: number | null;
  label: string;
}) {
  return (
    <a className="spa-row when-out" href={ROUTES.start} onClick={() => carry(at, state, goal)}>
      {label}
      <Arrow />
    </a>
  );
}

export type ScoreWords = {
  yours: string;
  wrong: string;
  noScore: string;
  plan: string;
  portal: string;
};

export function ScoreAsk({
  at,
  words: W,
  state,
  goal,
  says,
  children,
}: {
  /** Which page this is, for the count of who goes on: "colleges" or "country-kenya". */
  at: string;
  words: ScoreWords;
  state: ReturnType<typeof useScore>;
  /** The score the chosen college asks for, when it is above the visitor's own. */
  goal: number | null;
  /** What the score means here, said again whenever it changes. */
  says: string;
  children?: ReactNode;
}) {
  const id = useId();
  const { typed, score, wrong, fixed, type, settle } = state;
  return (
    <form
      className="sp-glass spa"
      onSubmit={(e) => {
        e.preventDefault();
        settle();
      }}
    >
      <div className="spa-score">
        <label htmlFor={`${id}s`}>{W.yours}</label>
        <input
          id={`${id}s`}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={typed}
          aria-invalid={wrong || undefined}
          aria-describedby={`${id}r`}
          onChange={(e) => type(e.target.value)}
          onBlur={settle}
        />
        <input
          type="range"
          dir="ltr"
          aria-label={W.yours}
          min={800}
          max={SCORE.max}
          step={SCORE.step}
          value={Math.max(800, score)}
          onChange={(e) => type(e.target.value)}
        />
      </div>
      <p id={`${id}r`} aria-live="polite">
        {wrong ? W.wrong : fixed ? `${W.wrong} ${says}` : says}
      </p>
      {children}
      <div className="spa-go">
        <a className="btn when-out" href={ROUTES.start} onClick={() => carry(at, state, goal)}>
          <span className="lb">{W.plan}</span>
          <span className="go">
            <Arrow />
          </span>
        </a>
        <a className="btn when-in" href={ROUTES.portal}>
          <span className="lb">{W.portal}</span>
          <span className="go">
            <Arrow />
          </span>
        </a>
        <a className="spa-none" href={ROUTES.freeTest}>
          {W.noScore}
        </a>
      </div>
    </form>
  );
}

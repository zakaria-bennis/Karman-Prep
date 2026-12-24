"use client";
// The score box the college list and the country pages open with, and the two ways on from it: the
// plan-finder, which is handed the score and the goal and never asks for them again, or the free practice
// test for a student with no score yet.
import { useEffect, useId, useState, type ReactNode } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { track } from "@/lib/analytics/client";
import { readScore, SCORE } from "@/lib/marketing/search/college-scores";
import { handOver } from "@/lib/onboarding/from-page";
import { readKnown } from "@/lib/onboarding/known";

/** The score in the box. While one is half typed, everything measured against it waits on the last whole one. */
export function useScore() {
  const [typed, setTyped] = useState(String(SCORE.start));
  const [score, setScore] = useState<number>(SCORE.start);
  /** The number is the visitor's own, not the one the page opened with. */
  const [own, setOwn] = useState(false);
  const read = readScore(typed);
  if (read !== null && read !== score) setScore(read);
  // a score given before, on another page or in the plan-finder, is not asked for again
  useEffect(() => {
    const before = readKnown().score;
    if (!before || readScore(before) === null) return;
    setTyped(before);
    setOwn(true);
  }, []);
  const type = (value: string) => {
    setTyped(value.replace(/\D/g, ""));
    setOwn(true);
  };
  return { typed, score, own, wrong: read === null && typed.length > 3, type };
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
  const { typed, score, wrong, type } = state;
  return (
    <form className="sp-glass spa" onSubmit={(e) => e.preventDefault()}>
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
        />
        <input
          type="range"
          aria-label={W.yours}
          min={800}
          max={SCORE.max}
          step={SCORE.step}
          value={Math.max(800, score)}
          onChange={(e) => type(e.target.value)}
        />
      </div>
      <p id={`${id}r`} aria-live="polite">
        {wrong ? W.wrong : says}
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

"use client";
// The score box a state page opens with, and the state's universities further down, with the score
// drawn across them. Both read the
// one score the visitor typed (search/ScoreAsk), and the class they graduate with, since a state can ask more of
// one class than of another.
import { useSyncExternalStore } from "react";
import { COLLEGE_SCORES, SCORE } from "@/lib/marketing/search/college-scores";
import { reach, says, standing } from "@/lib/marketing/search/states/measure";
import type { Admits, Award, ClassOf } from "@/lib/marketing/search/states/types";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";

const CLASSES: readonly ClassOf[] = [2027, 2028];
let year: ClassOf = 2027;
const watching = new Set<() => void>();
const watch = (tell: () => void) => {
  watching.add(tell);
  return () => void watching.delete(tell);
};
const choose = (y: ClassOf) => {
  year = y;
  watching.forEach((tell) => tell());
};
const useYear = () =>
  useSyncExternalStore(
    watch,
    () => year,
    () => CLASSES[0]
  );

export function StateScore({
  slug,
  awards,
  classOf,
}: {
  slug: string;
  awards: readonly Award[];
  classOf: string;
}) {
  const state = useScore();
  const chosen = useYear();
  const { next } = reach(awards, chosen, state.score);
  return (
    <ScoreAsk
      at={`state-${slug}`}
      words={COLLEGE_SCORES}
      state={state}
      goal={next?.needs[chosen] ?? null}
      says={says(awards, chosen, state.score)}
    >
      <fieldset className="st-class">
        <legend>{classOf}</legend>
        {CLASSES.map((y) => (
          <label key={y}>
            <input
              type="radio"
              name={`class-${slug}`}
              checked={chosen === y}
              onChange={() => choose(y)}
            />
            <span>{y}</span>
          </label>
        ))}
      </fieldset>
    </ScoreAsk>
  );
}

function Logo({ college: { name, logo, shape } }: { college: Admits }) {
  if (!logo || !shape) return <span className="st-name">{name}</span>;
  // every logo covers about the same area, so a wide one does not shout and a tall one does not whisper
  const wide = Math.min(190, Math.round(Math.sqrt(4600 * shape)));
  return (
    <>
      {["", "night/"].map((hour) => (
        // eslint-disable-next-line @next/next/no-img-element -- a small SVG, served as it is
        <img
          key={hour}
          className={hour ? "st-logo at-night" : "st-logo by-day"}
          src={`/site/schools/${hour}${logo}.svg`}
          alt={name}
          width={wide}
          height={Math.round(wide / shape)}
          style={{ "--wide": wide } as React.CSSProperties}
          loading="lazy"
          decoding="async"
        />
      ))}
    </>
  );
}

/**
 * The universities, the hardest to get into at the top, and the visitor's score as a water line across them:
 * what it has reached is under the water, and what it hasn't says how many points are left. The slider beside it
 * raises and lowers the water (founder, 2026-12-25: every graphic has to make sense and have a purpose).
 */
export function StateColleges({
  slug,
  colleges,
  words: W,
  label,
}: {
  slug: string;
  colleges: readonly Admits[];
  words: { you: string; score: string; reached: (n: number, of: number, score: number) => string };
  /** The id of the heading that names the list. */
  label: string;
}) {
  const state = useScore();
  const { score, type } = state;
  const above = colleges.filter((c) => score < c.from).length;
  const next = above ? colleges[above - 1] : null;
  return (
    <div className="sp-glass st-reach">
      <div className="st-mine">
        <label htmlFor="st-slide">{W.score}</label>
        <output htmlFor="st-slide">{score}</output>
        <input
          id="st-slide"
          type="range"
          min={800}
          max={SCORE.max}
          step={SCORE.step}
          value={Math.max(800, score)}
          onChange={(e) => type(e.target.value)}
        />
        <p>{W.reached(colleges.length - above, colleges.length, score)}</p>
        <RowPlan
          at={`state-${slug}`}
          state={state}
          goal={next?.from ?? null}
          label={COLLEGE_SCORES.planFor(next?.from ?? null)}
        />
      </div>
      <div
        className="st-water"
        style={{ "--above": above, "--of": colleges.length } as React.CSSProperties}
      >
        <div className="st-line" aria-hidden="true">
          <span>
            {W.you}, {score}
          </span>
          <i />
        </div>
        <ul aria-labelledby={label}>
          {colleges.map((c, i) => (
            <li key={c.name} data-under={i >= above || undefined}>
              <a href={c.url} rel="noopener">
                <Logo college={c} />
              </a>
              <b>
                {c.from} to {c.to}
              </b>
              <span>{standing(score, c)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

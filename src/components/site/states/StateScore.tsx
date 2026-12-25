"use client";
// The score box a state page opens with, and the chart of the state's universities further down. Both read the
// one score the visitor typed (search/ScoreAsk), and the class they graduate with, since a state can ask more of
// one class than of another.
import { useSyncExternalStore } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import { at, CHART, reach, says, standing } from "@/lib/marketing/search/states/measure";
import type { Admits, Award, ClassOf } from "@/lib/marketing/search/states/types";
import { ScoreAsk, useScore } from "../search/ScoreAsk";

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
          loading="lazy"
          decoding="async"
        />
      ))}
    </>
  );
}

export function StateColleges({
  awards,
  colleges,
  you,
  label,
}: {
  awards: readonly Award[];
  colleges: readonly Admits[];
  you: string;
  /** The id of the heading that names the list. */
  label: string;
}) {
  const { score } = useScore();
  const chosen = useYear();
  const place = (v: number) => ({ "--at": `${at(v)}%` }) as React.CSSProperties;
  return (
    <div className="sp-glass st-chart">
      <div className="st-top" aria-hidden="true">
        <p className="st-you" style={place(score)} data-end={at(score) > 88 || undefined}>
          {you}, {score}
        </p>
      </div>
      <ul aria-labelledby={label}>
        {colleges.map((c) => (
          <li key={c.name} data-in={score >= c.from || undefined}>
            <a href={c.url} rel="noopener">
              <Logo college={c} />
            </a>
            <div className="st-line" aria-hidden="true">
              {awards.map((a) => (
                <i key={a.name} className="st-award" style={place(a.needs[chosen])} />
              ))}
              <i
                className="st-range"
                style={
                  { left: `${at(c.from)}%`, right: `${100 - at(c.to)}%` } as React.CSSProperties
                }
              />
              <i className="st-mark" style={place(score)} />
            </div>
            <p>
              <b>
                {c.from} to {c.to}
              </b>
              <span>{standing(score, c)}</span>
            </p>
          </li>
        ))}
      </ul>
      <div className="st-key" aria-hidden="true">
        {awards.map((a) => (
          <p key={a.name} style={place(a.needs[chosen])}>
            <em>
              {a.name.split(" ")[0]}
              <span> {a.name.split(" ").slice(1).join(" ")}</span>
            </em>
            <b>{a.needs[chosen]}</b>
          </p>
        ))}
        <span>{CHART.from}</span>
        <span>{CHART.to}</span>
      </div>
    </div>
  );
}

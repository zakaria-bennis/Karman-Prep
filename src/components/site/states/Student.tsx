"use client";
// Where a visitor says who they are on a state's page: the score on a slider, and a row of choices for the rest.
import { SCORE } from "@/lib/marketing/search/college-scores";
import type { useScore } from "../search/ScoreAsk";

/** The one score the whole page reads, large, with a slider beside it. */
export function ScoreSlide({
  state: { score, type },
  label,
}: {
  state: ReturnType<typeof useScore>;
  label: string;
}) {
  return (
    <div className="st-slide">
      <label htmlFor="st-slide">{label}</label>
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
    </div>
  );
}

export function Pick<T extends string | number>({
  name,
  label,
  options,
  value,
  onPick,
}: {
  name: string;
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="st-class">
      <legend>{label}</legend>
      {options.map(([at, says]) => (
        <label key={at}>
          <input type="radio" name={name} checked={value === at} onChange={() => onPick(at)} />
          <span>{says}</span>
        </label>
      ))}
    </fieldset>
  );
}

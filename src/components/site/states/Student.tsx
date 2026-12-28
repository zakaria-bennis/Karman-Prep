"use client";
// Where a visitor says who they are on a state's page: the score on a slider, and a row of choices for the rest.
import { SCORE } from "@/lib/marketing/search/college-scores";
import type { useScore } from "../search/ScoreAsk";

/** One number, large, with a slider beside it. */
export function Slide({
  id,
  label,
  says,
  onSlide,
  ...range
}: {
  id: string;
  label: string;
  says: string;
  onSlide: (value: string) => void;
  min: number;
  max: number;
  step: number;
  value: number;
}) {
  return (
    <div className="st-slide">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{says}</output>
      <input
        id={id}
        type="range"
        {...range}
        aria-valuetext={says}
        onChange={(e) => onSlide(e.target.value)}
      />
    </div>
  );
}

/** The one score the whole page reads. */
export function ScoreSlide({
  id = "st-slide",
  state: { score, type },
  label,
}: {
  /** Its own where the page has a second one (StateColleges). */
  id?: string;
  state: ReturnType<typeof useScore>;
  label: string;
}) {
  return (
    <Slide
      id={id}
      label={label}
      says={String(score)}
      min={800}
      max={SCORE.max}
      step={SCORE.step}
      value={Math.max(800, score)}
      onSlide={type}
    />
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

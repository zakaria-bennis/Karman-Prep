"use client";

import { arrowKeys } from "./radio-keys";

// The pieces every guided form on the landscape shares (the plan-finder and the registration flight):
// the segmented progress with its back button, and a list of answers to pick one from. The score's wheel is
// ScoreWheel.tsx, the frame they stand in StepFrame.tsx. Styles: app/onboarding/intake.css.

/** A low screen scrolls: the site's name goes up with the questions, or their words slide over it. */
const NAME_GOES_UP = "@media (max-height:640px){.ks .hd.hd{position:absolute}}";

/** One segment for each question. Answered ones are full; the one on screen fills as it opens. */
export function Progress({
  total,
  at,
  onBack,
  canBack,
}: {
  total: number;
  /** The question on screen, counted from 1. 0 before the first; total + 1 when all are answered. */
  at: number;
  onBack: () => void;
  canBack: boolean;
}) {
  return (
    <div
      className="ob-seg"
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(total, Math.max(0, at))}
    >
      <button type="button" onClick={onBack} disabled={!canBack} aria-label="Back">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <path
            d="M12 4l-6 6 6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-s={i + 1 < at ? "done" : i + 1 === at ? "now" : undefined} />
      ))}
      <style>{NAME_GOES_UP}</style>
    </div>
  );
}

/** Pick one. */
export function Options<T extends string | number>({
  label,
  options,
  value,
  onChange,
  row,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onChange: (v: T) => void;
  /** Dates ("March 2027"): side by side in one row, the month over its year, as many as the screen
   *  holds comfortably (a phone shows the first three or four). An answer with no year in it
   *  ("Not sure yet") runs the full width under them. Founder, 2026-11-25. */
  row?: boolean;
}) {
  return (
    <div
      className={row ? "ob-opts ob-row" : "ob-opts"}
      role="radiogroup"
      aria-label={label}
      onKeyDown={arrowKeys}
    >
      {options.map(([id, text]) => {
        const dated = row ? /^(.+) (\d{4})$/.exec(text) : null;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={value === id}
            data-wide={row && !dated ? "" : undefined}
            key={String(id)}
            onClick={() => onChange(id)}
          >
            {dated ? (
              <>
                <b>{dated[1]}</b>
                <small>{dated[2]}</small>
              </>
            ) : (
              text
            )}
          </button>
        );
      })}
    </div>
  );
}

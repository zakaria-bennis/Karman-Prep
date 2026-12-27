"use client";
// What a score is worth: two universities whose scholarship for international students is set by a published
// table of SAT totals. The same score as the picker's, so moving one moves the other. Tables:
// lib/marketing/search/programs.ts.
import { useId } from "react";
import { SCORE } from "@/lib/marketing/search/college-scores";
import type { Lang } from "@/lib/marketing/search/countries/types";
import { WORDS } from "@/lib/marketing/search/countries/words";
import { ALABAMA, MISSISSIPPI, worth } from "@/lib/marketing/search/programs";
import { useScore } from "./ScoreAsk";

export default function Worth({ lang }: { lang: Lang }) {
  const W = WORDS[lang];
  const id = useId();
  const { score, type } = useScore();
  return (
    <div className="spm">
      <div className="sp-glass spm-score">
        <label htmlFor={id}>{W.yours}</label>
        <output htmlFor={id}>{score}</output>
        <input
          id={id}
          type="range"
          dir="ltr"
          min={800}
          max={SCORE.max}
          step={SCORE.step}
          value={Math.max(800, score)}
          onChange={(e) => type(e.target.value)}
        />
      </div>
      {[
        { award: MISSISSIPPI, says: W.mississippi },
        { award: ALABAMA, says: W.alabama },
      ].map(({ award, says }) => {
        const { now, next, tier } = worth(award, score);
        return (
          <div className="sp-glass spm-award" key={award.at}>
            <h3>
              <a href={award.url} rel="noopener">
                {award.at}
              </a>
            </h3>
            <p className="spm-now" aria-live="polite">
              <strong>{W.year(now)}</strong>
              <span>{next ? W.step(next[0] - score, next[1]) : W.topped}</span>
            </p>
            <table>
              <thead>
                <tr>
                  {W.awardColumns.map((c) => (
                    <th scope="col" key={c}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {award.base ? (
                  <tr data-on={tier < 0 || undefined}>
                    <th scope="row">{W.base}</th>
                    <td>{W.yearShort(award.base)}</td>
                  </tr>
                ) : null}
                {award.tiers.map(([from, dollars], i) => (
                  <tr key={from} data-on={i === tier || undefined}>
                    <th scope="row">{W.tier(from)}</th>
                    <td>{W.yearShort(dollars)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>{says}</p>
          </div>
        );
      })}
    </div>
  );
}

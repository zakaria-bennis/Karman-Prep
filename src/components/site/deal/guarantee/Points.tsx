"use client";

// The guarantee page's first screen: how many points each plan guarantees by starting score, and what comes back
// when the score falls short. The table's top bar is the choice: a press lights that plan's column, and the words
// beside it and the cards under it say what that plan gives. Money back is for the Cohort and Private; Pro gives a
// free month (founder, 2026-12-27).
import { HomeCoffeeArt, MonthArt, SmallCoffeeArt } from "./back-art";
import { PLANS, useChoice, type Plan } from "./choice";

export interface PointsWords {
  headline: Record<"taught" | "pro", string>;
  lede: Record<"taught" | "pro", string>;
  /** "Starting SAT score", then the three plans. */
  columns: string[];
  rows: { from: string; points: (string | null)[] }[];
  high: [string, string];
  none: string;
  miss: string;
  /** What comes back, half then all: [when, what, the line under it]. */
  back: [string, string, string][];
  instead: string;
  beside: string;
  proBack: [string, string];
  proNote: string;
}

export function Points({ words: w }: { words: PointsWords }) {
  const { plan, pick } = useChoice();
  const pro = plan === "pro";
  return (
    <>
      <div className="gq-say">
        <h1>{pro ? w.headline.pro : w.headline.taught}</h1>
        <p className="lede" aria-live="polite">
          {pro ? w.lede.pro : w.lede.taught}
        </p>
      </div>
      <div className="gq-card gq-points">
        <table className="gq-table" data-plan={plan}>
          <thead>
            <tr>
              <th scope="col">{w.columns[0]}</th>
              {PLANS.map((p: Plan, i) => (
                <th scope="col" key={p} data-on={p === plan || undefined}>
                  <button type="button" aria-pressed={p === plan} onClick={() => pick(p)}>
                    {w.columns[i + 1]}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {w.rows.map((r) => (
              <tr key={r.from}>
                <th scope="row">{r.from}</th>
                {r.points.map((n, i) => (
                  <td key={PLANS[i]} className="num" data-on={PLANS[i] === plan || undefined}>
                    {n ?? <small>{w.none}</small>}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="gq-high">
              <th scope="row">{w.high[0]}</th>
              <td colSpan={2} data-on={!pro || undefined}>
                {w.high[1]}
              </td>
              <td className="num" data-on={pro || undefined}>
                <small>{w.none}</small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="gq-miss">
        <h2>{w.miss}</h2>
        {pro ? (
          <div className="gq-back" key="pro">
            <div className="gq-card gq-give" data-wide="">
              <MonthArt />
              <p>
                <b>{w.proBack[0]}</b>
                <span>{w.proBack[1]}</span>
              </p>
            </div>
            <p className="gq-instead">{w.proNote}</p>
          </div>
        ) : (
          <div className="gq-back" key="taught">
            {w.back.map(([when, what, line], i) => (
              <div className="gq-card gq-give" key={when}>
                {i ? <HomeCoffeeArt /> : <SmallCoffeeArt />}
                <p>
                  <small>{when}</small>
                  <b>{what}</b>
                  <span>{line}</span>
                </p>
              </div>
            ))}
            <p className="gq-instead">
              {w.instead} <b>{w.beside}</b>
            </p>
          </div>
        )}
      </div>
    </>
  );
}

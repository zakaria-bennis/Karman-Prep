"use client";
// West Virginia measures a score by one year's bill at WVU: what the state pays of it, what WVU pays, and what is
// left. Everything here reads the one score the visitor typed (search/ScoreAsk).
import { useState } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import { dollars } from "@/lib/marketing/search/states/measure";
import { BILL, billOf, nextOf, type Gpa } from "@/lib/marketing/search/states/west-virginia-bill";
import {
  moreSays,
  nextScore,
  OPENS,
  scoreSays,
  WEST_VIRGINIA_PAGE,
} from "@/lib/marketing/search/states/west-virginia";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Logo } from "./Logo";
import { Pick, ScoreSlide } from "./Student";

const AT = "state-west-virginia";
const W = WEST_VIRGINIA_PAGE.pays;

export function WestVirginiaScore() {
  const state = useScore();
  return (
    <ScoreAsk
      at={AT}
      words={COLLEGE_SCORES}
      state={state}
      goal={nextScore(state.score)}
      says={scoreSays(state.score)}
    />
  );
}

/** A piece of the bill, as wide as its share of the whole, in one color wherever it is named. */
const piece = (dollarsOf: number, color: string) =>
  ({
    "--of": color,
    "--part": Math.round((Math.min(dollarsOf, BILL) / BILL) * 1000) / 10,
  }) as React.CSSProperties;

export function WestVirginiaBill() {
  const state = useScore();
  // the grades with which both scores change the bill
  const [gpa, setGpa] = useState<Gpa>(3.8);
  const student = { score: state.score, gpa };
  const bill = billOf(student);
  const next = nextOf(student);
  const goal = next?.score ?? null;
  return (
    <div className="sp-glass st-pays">
      <div className="st-you">
        <ScoreSlide state={state} label={W.score} />
        <Pick name="wv-gpa" label={W.gpa} options={W.gpas} value={gpa} onPick={setGpa} />
      </div>
      <div className="st-gets">
        <p className="st-total">
          {W.bill[0]} <b>{W.bill[1]}</b> {W.bill[2]}
        </p>
        <div className="wv-bill" aria-hidden="true">
          <i style={piece(bill.state, "var(--st-bar)")} />
          <i style={piece(bill.wvu, "var(--wv-own)")} />
          <i className="wv-then" style={piece(Math.min(next?.adds ?? 0, bill.left), "none")} />
        </div>
        <dl className="wv-lines" aria-live="polite">
          <div style={piece(bill.state, "var(--st-bar)")}>
            <dt>
              <span>{W.state}</span>
            </dt>
            <dd>{dollars(bill.state)}</dd>
          </div>
          <div style={piece(bill.wvu, "var(--wv-own)")}>
            <dt>
              <span>{W.wvu}</span>
            </dt>
            <dd>{dollars(bill.wvu)}</dd>
          </div>
          <div className="wv-left" style={piece(bill.left, "transparent")}>
            <dt>
              <span>{W.left}</span>
            </dt>
            <dd>
              {W.bill[0]} {dollars(bill.left)}
            </dd>
          </div>
        </dl>
        <p className={next ? "st-next" : undefined}>{moreSays(student)}</p>
        <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
      </div>
      <p className="wv-note">{W.note}</p>
    </div>
  );
}

/** The four scores that open something, and how far the visitor is from each. */
export function WestVirginiaOpens({ label }: { label: string }) {
  const { score } = useScore();
  const { there, togo } = WEST_VIRGINIA_PAGE.opens;
  return (
    <ol className="sp-glass wv-opens" aria-labelledby={label}>
      {OPENS.map((step) => (
        <li key={step.score} data-there={score >= step.score || undefined}>
          <b>{step.score}</b>
          <ul>
            {step.what.map(({ at, url, says }) => (
              <li key={says} className={at ? undefined : "wv-state"}>
                {at && (
                  <a href={url} rel="noopener">
                    <Logo college={at} />
                  </a>
                )}
                <span>{says}</span>
              </li>
            ))}
          </ul>
          <span>{score >= step.score ? there : `${step.score - score} ${togo}`}</span>
        </li>
      ))}
    </ol>
  );
}

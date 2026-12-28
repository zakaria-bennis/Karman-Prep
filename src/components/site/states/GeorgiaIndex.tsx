"use client";
// Georgia adds a GPA and a score into one number. The bar shows how much each of them brings and which
// universities' marks it passes; the list under it turns the same sum round, into the score each university takes
// with this GPA. Everything reads the one score the visitor typed (search/ScoreAsk) and the one GPA they set here.
import { useSyncExternalStore } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import {
  ASKS,
  GPA,
  indexOf,
  INDEX_TOP,
  needed,
  nextNeeded,
  sectionsSay,
} from "@/lib/marketing/search/states/georgia-index";
import { GEORGIA_PAGE, nextScore, scoreSays } from "@/lib/marketing/search/states/georgia";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Logo } from "./Logo";
import { ScoreSlide, Slide } from "./Student";

const AT = "state-georgia";
const I = GEORGIA_PAGE.index;
const A = GEORGIA_PAGE.asks;

let gpa: number = GPA.start;
const watching = new Set<() => void>();
const watch = (tell: () => void) => {
  // the page opens afresh each time it is come to
  if (!watching.size) gpa = GPA.start;
  watching.add(tell);
  return () => void watching.delete(tell);
};
const setGpa = (value: string) => {
  gpa = Number(value);
  watching.forEach((tell) => tell());
};
const useGpa = () =>
  useSyncExternalStore(
    watch,
    () => gpa,
    () => GPA.start
  );

/** "3.0", "2.75" */
const points = (n: number) => (Number.isInteger(n * 10) ? n.toFixed(1) : n.toFixed(2));
const whole = (n: number) => n.toLocaleString("en-US");
/** How far along the bar. */
const along = (n: number) => `${Math.round((n / INDEX_TOP) * 1000) / 10}%`;

export function GeorgiaScore() {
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

/** The universities that share a mark on the bar, lowest first. */
const MARKS = [...new Set(ASKS.map((a) => a.index))].map((index) => ({
  index,
  who: ASKS.filter((a) => a.index === index)
    .map((a) => a.short)
    .join(", "),
}));

export function GeorgiaIndex() {
  const state = useScore();
  const mine = useGpa();
  const { grades, sat, total } = indexOf({ score: state.score, gpa: mine });
  return (
    <div className="sp-glass st-pays ga-index">
      <div className="st-you">
        <ScoreSlide id="ga-score" state={state} label={I.score} />
        <Slide
          id="ga-gpa"
          label={I.gpa}
          says={mine.toFixed(2)}
          min={GPA.min}
          max={GPA.max}
          step={GPA.step}
          value={mine}
          onSlide={setGpa}
        />
      </div>
      <div className="st-gets" aria-live="polite">
        <p className="st-total">
          {I.total} <b>{whole(total)}</b>
        </p>
        <div className="ga-bar" aria-hidden="true">
          <div>
            <i className="ga-grades" style={{ width: along(grades) }} />
            <i className="ga-sat" style={{ width: along(sat) }} />
          </div>
          {MARKS.map(({ index, who }) => (
            <span
              key={index}
              data-there={total >= index || undefined}
              style={{ insetInlineStart: along(index) }}
            >
              <em>
                <b>{whole(index)}</b> {who}
              </em>
            </span>
          ))}
        </div>
        <dl className="ga-parts">
          <div>
            <dt className="ga-grades">{I.grades}</dt>
            <dd>{whole(grades)}</dd>
          </div>
          <div>
            <dt className="ga-sat">{I.sat}</dt>
            <dd>{whole(sat)}</dd>
          </div>
        </dl>
      </div>
      <p className="ga-note">{I.note}</p>
    </div>
  );
}

/** The lowest score each of the four takes with the visitor's GPA. */
export function GeorgiaAsks({ label }: { label: string }) {
  const state = useScore();
  const { score } = state;
  const mine = useGpa();
  const goal = nextNeeded({ score, gpa: mine }) ?? nextScore(score);
  return (
    <div className="sp-glass ga-asks">
      <Slide
        id="ga-gpa-2"
        label={I.gpa}
        says={mine.toFixed(2)}
        min={GPA.min}
        max={GPA.max}
        step={GPA.step}
        value={mine}
        onSlide={setGpa}
      />
      <ul aria-labelledby={label} aria-live="polite">
        {ASKS.map((at) => {
          const asks = needed(at, mine);
          return (
            <li key={at.name} data-there={(asks !== null && score >= asks) || undefined}>
              <div>
                <Logo college={at} />
              </div>
              <b>{asks}</b>
              <p>{sectionsSay(at)}</p>
              <span>
                {asks === null
                  ? `${A.under} ${points(at.gpa)}`
                  : score >= asks
                    ? A.there
                    : `${asks - score} ${A.togo}`}
              </span>
            </li>
          );
        })}
      </ul>
      <p>{A.note}</p>
      <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
    </div>
  );
}

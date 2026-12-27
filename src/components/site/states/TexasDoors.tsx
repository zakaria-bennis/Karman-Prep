"use client";
// Texas admits by class rank first, so the visitor gives a rank beside the score. Each university is a door: it
// stands open when the university's own rule admits this rank and this score for sure, and a shut one says how
// many points are left. Under it, the one table that pays by score: Texas Tech's. Everything reads the one score
// the visitor typed (search/ScoreAsk) and the one rank they pick here.
import { useState, useSyncExternalStore } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import { dollars } from "@/lib/marketing/search/states/measure";
import { nextScore, scoreSays, TEXAS_PAGE } from "@/lib/marketing/search/states/texas";
import {
  awardOf,
  AWARDS,
  nextAward,
  rowOf,
  type Gpa,
} from "@/lib/marketing/search/states/texas-award";
import {
  doorOf,
  DOORS,
  nextDoor,
  openDoors,
  type Rank,
} from "@/lib/marketing/search/states/texas-doors";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Pick, ScoreSlide } from "./Student";

const AT = "state-texas";
const D = TEXAS_PAGE.doors;
const A = TEXAS_PAGE.award;
/** The second quarter of a class: a rank at which three doors ask for a score. */
const FIRST_RANK: Rank = 50;

let rank: Rank = FIRST_RANK;
const watching = new Set<() => void>();
const watch = (tell: () => void) => {
  // the page opens afresh each time it is come to
  if (!watching.size) rank = FIRST_RANK;
  watching.add(tell);
  return () => void watching.delete(tell);
};
const setRank = (to: Rank) => {
  rank = to;
  watching.forEach((tell) => tell());
};
const useRank = () =>
  useSyncExternalStore(
    watch,
    () => rank,
    () => FIRST_RANK
  );

export function TexasScore() {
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

export function TexasDoors({ label }: { label: string }) {
  const state = useScore();
  const mine = useRank();
  const student = { rank: mine, score: state.score };
  const goal = nextDoor(student);
  return (
    <div className="sp-glass tx-doors">
      <div className="st-you tx-you">
        <ScoreSlide id="tx-score" state={state} label={D.score} />
        <Pick name="tx-rank" label={D.rank} options={D.ranks} value={mine} onPick={setRank} />
      </div>
      <p className="tx-count" aria-live="polite">
        <b>
          {openDoors(student)} {D.of} {DOORS.length}
        </b>{" "}
        {D.open}
      </p>
      <ul aria-labelledby={label} aria-live="polite">
        {DOORS.map((door) => {
          const { lock, open, togo } = doorOf(door, student);
          return (
            <li key={door.short} data-open={open || undefined} data-by={lock.by}>
              <i className="tx-door" aria-hidden="true">
                <i />
              </i>
              <p className="tx-lock">
                {lock.by === "score" ? (
                  <>
                    <small>{D.asks}</small> <b>{lock.score}</b>
                  </>
                ) : (
                  <small>{D.lock[lock.by]}</small>
                )}
              </p>
              <a href={door.url} rel="noopener">
                {door.short}
              </a>
              <span>
                {lock.by === "rank"
                  ? D.byRank
                  : lock.by === "review"
                    ? D.review
                    : open
                      ? D.byScore
                      : `${togo} ${D.togo}`}
              </span>
              {lock.by === "score" && door.gpa && (
                <em>
                  {D.or} {door.gpa}
                </em>
              )}
            </li>
          );
        })}
      </ul>
      <p className="tx-note">{D.note}</p>
      <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
    </div>
  );
}

/** Texas Tech's table, turned to the visitor's GPA: one row for each hundred points, and theirs lit. */
export function TexasAward() {
  const state = useScore();
  const [gpa, setGpa] = useState<Gpa>(3.76);
  const student = { score: state.score, gpa };
  const pays = awardOf(student);
  const mine = rowOf(state.score);
  const next = nextAward(student);
  const column = A.gpas.length - 1 - A.gpas.findIndex(([at]) => at === gpa);
  return (
    <div className="sp-glass st-pays tx-award">
      <div className="st-you">
        <ScoreSlide id="tx-score-2" state={state} label={A.score} />
        <Pick name="tx-gpa" label={A.gpa} options={A.gpas} value={gpa} onPick={setGpa} />
      </div>
      <div className="st-gets" aria-live="polite">
        <p className="st-total">
          {pays === null ? (
            <b>{A.under}</b>
          ) : (
            <>
              {A.pays[0]} <b>{dollars(pays)}</b> {A.pays[1]}
            </>
          )}
        </p>
        <ol className="tx-ladder" reversed>
          {[...AWARDS].reverse().map(([from, row], i) => {
            const at = AWARDS.length - 1 - i;
            return (
              <li key={from} data-there={at === mine || undefined}>
                <span>
                  {from} {A.row} {at === AWARDS.length - 1 ? 1600 : from + 90}
                </span>
                {at === mine && <em>{A.you}</em>}
                <b>{dollars(row[column])}</b>
              </li>
            );
          })}
        </ol>
        <p className={next ? "st-next" : undefined}>
          {next
            ? `${next.score - state.score} ${A.more[0]} ${next.score}, ${A.more[1]} ${dollars(next.pays)} ${A.more[2]}.`
            : A.top}
        </p>
        <RowPlan
          at={AT}
          state={state}
          goal={next?.score ?? null}
          label={COLLEGE_SCORES.planFor(next?.score ?? null)}
        />
      </div>
      <p className="tx-note">{A.note}</p>
    </div>
  );
}

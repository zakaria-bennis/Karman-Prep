"use client";
// Kentucky's KEES counts in ACT points, so the picture is a ruler with two edges: SAT points along one, the ACT
// point each stretch counts as along the other, and under each notch what it adds to a year of college. The
// visitor's SAT and ACT both stand on it, and the higher one is the one the state uses. Under it, the whole
// account (grades and score), and the three universities that start paying where the ruler ends. Everything
// reads the one SAT score the visitor typed (search/ScoreAsk) and the one ACT score they set here.
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import {
  campusSays,
  KENTUCKY_PAGE,
  nextSays,
  nextScore,
  scoreSays,
  verdict,
} from "@/lib/marketing/search/states/kentucky";
import {
  account,
  CAMPUSES,
  counted,
  FIRST,
  LAST,
  nextCampus,
  NOTCHES,
  ODD,
  type Gpa,
} from "@/lib/marketing/search/states/kentucky-kees";
import { dollars } from "@/lib/marketing/search/states/measure";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Pick, ScoreSlide, Slide } from "./Student";

const AT = "state-kentucky";
const R = KENTUCKY_PAGE.ruler;
const A = KENTUCKY_PAGE.account;
const C = KENTUCKY_PAGE.campus;
/** The slider's first stop: no ACT score, or one under the ruler's first notch. */
const NO_ACT = FIRST.act - 1;

let act = NO_ACT;
const watching = new Set<() => void>();
const watch = (tell: () => void) => {
  // the page opens afresh each time it is come to
  if (!watching.size) act = NO_ACT;
  watching.add(tell);
  return () => void watching.delete(tell);
};
const setAct = (to: number) => {
  act = to;
  watching.forEach((tell) => tell());
};
/** The visitor's two scores: the SAT from the page's one score, the ACT from this ruler's own slider. */
function useScores() {
  const state = useScore();
  const mine = useSyncExternalStore(
    watch,
    () => act,
    () => NO_ACT
  );
  return { state, scores: { sat: state.score, act: mine > NO_ACT ? mine : null }, slider: mine };
}

export function KentuckyScore() {
  const state = useScore();
  return (
    <ScoreAsk
      at={AT}
      words={COLLEGE_SCORES}
      state={state}
      goal={nextScore({ sat: state.score, act: null })}
      says={scoreSays(state.score)}
    />
  );
}

/** How many ten-point steps of the SAT a notch covers: its length on the ruler. The last one is drawn as five. */
const steps = (n: (typeof NOTCHES)[number]) => (n === LAST ? 5 : (n.to - n.from) / 10 + 1);

export function KentuckyRuler({ label }: { label: string }) {
  const { state, scores, slider } = useScores();
  const { sat } = scores;
  const now = counted(scores);
  const next = nextSays(scores);
  const goal = nextScore(scores);
  return (
    <div className="sp-glass ky-rule">
      <div className="st-you ky-you">
        <ScoreSlide id="ky-sat" state={state} label={R.sat} />
        <Slide
          id="ky-act"
          label={R.act}
          says={slider > NO_ACT ? String(slider) : R.none}
          min={NO_ACT}
          max={36}
          step={1}
          value={slider}
          onSlide={(v) => setAct(Number(v))}
        />
      </div>
      <p className="ky-verdict" aria-live="polite">
        {verdict(scores)}
      </p>
      <div className="ky-stick">
        <p className="ky-edges" aria-hidden="true">
          {R.edges.map((edge) => (
            <span key={edge}>{edge}</span>
          ))}
        </p>
        <ol aria-labelledby={label}>
          <li className="ky-under" data-sat={sat < FIRST.from || undefined}>
            <span className="ky-range">{R.under}</span>
            <b>{"\u2013"}</b>
            <span className="ky-pays">$0</span>
            {sat < FIRST.from && <em className="ky-mark ky-mark-sat">{R.marks.sat}</em>}
          </li>
          {NOTCHES.map((n) => {
            const here = now.bySat === n;
            const actHere = now.byAct === n;
            const span = steps(n);
            // where on the notch the SAT stands: the middle of its own ten-point step
            const at = here ? (Math.min((sat - n.from) / 10, span - 1) + 0.5) / span : 0.5;
            return (
              <li
                key={n.act}
                style={{ "--span": span, "--at": at } as CSSProperties}
                data-counts={now.notch === n || undefined}
                data-sat={here || undefined}
                data-act={actHere || undefined}
              >
                <span className="ky-range">
                  {n.from}
                  <i>{n === LAST ? ` ${R.up}` : ` to ${n.to}`}</i>
                </span>
                <b>{n === LAST ? `${n.act}+` : n.act}</b>
                <span className="ky-pays">{dollars(n.pays)}</span>
                {here && <em className="ky-mark ky-mark-sat">{R.marks.sat}</em>}
                {actHere && <em className="ky-mark ky-mark-act">{R.marks.act}</em>}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="ky-says" aria-live="polite">
        <p className={next ? "st-next" : undefined}>{next ?? R.top}</p>
        {sat === ODD.score && <p className="ky-odd">{R.odd}</p>}
      </div>
      <p className="ky-note">{R.note}</p>
      <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
    </div>
  );
}

/** Grades and score together: what the account holds for a year of college, and for four. */
export function KentuckyAccount() {
  const { state, scores } = useScores();
  const [gpa, setGpa] = useState<Gpa>(3.5);
  const sum = account(gpa, scores);
  const lines = [sum.grades, sum.score, sum.year, sum.college];
  return (
    <div className="sp-glass st-pays ky-account">
      <div className="st-you">
        <Pick name="ky-gpa" label={A.gpa} options={A.gpas} value={gpa} onPick={setGpa} />
        <ScoreSlide id="ky-sat-2" state={state} label={R.sat} />
      </div>
      <div className="st-gets" aria-live="polite">
        <dl className="ky-sum">
          {A.lines.map((line, i) => (
            <div key={line} data-total={i > 1 || undefined}>
              <dt>{line}</dt>
              <dd>
                {i === 1 && "+ "}
                {dollars(lines[i])}
              </dd>
            </div>
          ))}
        </dl>
        <p className="ky-note">{A.note}</p>
      </div>
    </div>
  );
}

/** Where the ruler ends: the score each university asks for, the GPA that goes with it, and what it pays. */
export function KentuckyCampus({ label }: { label: string }) {
  const state = useScore();
  const goal = nextCampus(state.score)?.score ?? null;
  return (
    <div className="sp-glass ky-campus">
      <ul aria-labelledby={label} aria-live="polite">
        {CAMPUSES.map((c) => (
          <li key={c.score} data-there={state.score >= c.score || undefined}>
            <p className="ky-asks">
              <small>{C.asks}</small> <b>{c.score}</b>
            </p>
            <p className="ky-who">
              <a href={c.url} rel="noopener">
                {c.name}
              </a>
              <span>
                {c.award}, {C.with} {c.gpa}. {c.beside}
              </span>
            </p>
            <p className="ky-gives">
              <b>{dollars(c.pays)}</b> {C.pays}
            </p>
            <em>{campusSays(state.score, c.score)}</em>
          </li>
        ))}
      </ul>
      <p className="ky-note">{C.note}</p>
      <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
    </div>
  );
}

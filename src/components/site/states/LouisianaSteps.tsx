"use client";
// Louisiana pays by steps: five TOPS awards, one above the other, each with its SAT score and its core GPA. The
// visitor's flag stands on the step they have reached, the next one says how many points away it is, and a row of
// semesters loses one when the score comes after the March SAT. Under it, what the same score adds at two
// universities. Everything reads the one score the visitor typed (search/ScoreAsk).
import { useState, useSyncExternalStore } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import {
  gpaSays,
  LA_TECH,
  LOUISIANA_PAGE,
  LSU,
  nextScore,
  scoreSays,
  UL,
} from "@/lib/marketing/search/states/louisiana";
import {
  nextAdds,
  nextTech,
  nextUl,
  techAdds,
  TECH_ROWS,
  UL_GPA,
  UL_ROWS,
  ulAdds,
  type Adds,
  type Gpa as AddsGpa,
} from "@/lib/marketing/search/states/louisiana-adds";
import {
  above,
  gpaShort,
  holds,
  nextStep,
  semestersOf,
  stepOf,
  STEPS,
  unsure,
  type Gpa,
  type When,
} from "@/lib/marketing/search/states/louisiana-tops";
import { dollars, standing } from "@/lib/marketing/search/states/measure";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Pick, ScoreSlide } from "./Student";

const AT = "state-louisiana";
const S = LOUISIANA_PAGE.steps;
const A = LOUISIANA_PAGE.adds;
/** What the page opens with: grades that reach Performance, and a score in time. */
const FIRST = { gpa: 3.25 as Gpa, when: "march" as When };

let mine = FIRST;
const watching = new Set<() => void>();
const watch = (tell: () => void) => {
  // the page opens afresh each time it is come to
  if (!watching.size) mine = FIRST;
  watching.add(tell);
  return () => void watching.delete(tell);
};
const set = (to: Partial<typeof FIRST>) => {
  mine = { ...mine, ...to };
  watching.forEach((tell) => tell());
};
const useMine = () =>
  useSyncExternalStore(
    watch,
    () => mine,
    () => FIRST
  );

export function LouisianaScore() {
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

export function LouisianaSteps({ label }: { label: string }) {
  const state = useScore();
  const { gpa, when } = useMine();
  const student = { score: state.score, gpa, when };
  const at = stepOf(student);
  const next = nextStep(student);
  const up = above(student);
  const short = gpaShort(student);
  const terms = semestersOf(student);
  const goal = next?.step.score ?? up?.step.score ?? nextScore(state.score);
  return (
    <div className="sp-glass st-pays la-tops">
      <div className="st-you">
        <ScoreSlide id="la-score" state={state} label={S.score} />
        <Pick
          name="la-gpa"
          label={S.gpa}
          options={S.gpas}
          value={gpa}
          onPick={(to) => set({ gpa: to })}
        />
        <Pick
          name="la-when"
          label={S.when}
          options={S.whens}
          value={when}
          onPick={(to) => set({ when: to })}
        />
        <div className="la-when" aria-live="polite">
          {at >= 0 && (
            <p className="la-terms" data-late={when === "late" || undefined}>
              {terms && (
                <>
                  <span aria-hidden="true">
                    {Array.from({ length: terms.of }, (_, n) => (
                      <i key={n} data-off={n >= terms.paid || undefined} />
                    ))}
                  </span>
                  {S.semesters[0]}{" "}
                  <b>
                    {terms.paid} {S.semesters[1]} {terms.of}
                  </b>{" "}
                  {S.semesters[2]}{" "}
                </>
              )}
              {when === "late" ? S.late : S.onTime}
            </p>
          )}
          <p className="la-seniors">{S.seniors}</p>
        </div>
      </div>
      <div className="st-gets" aria-live="polite">
        <p className="st-total">
          {at < 0 ? (
            <b>{S.none}</b>
          ) : (
            <>
              {S.on}{" "}
              <b>
                {S.tops} {STEPS[at].name}
              </b>
            </>
          )}
        </p>
        <div className="la-stairs">
          <ol aria-labelledby={label} reversed>
            {[...STEPS].reverse().map((step, down) => {
              const i = STEPS.length - 1 - down;
              const held = holds(step, student);
              return (
                <li
                  key={step.name}
                  style={{ "--up": i + 1 } as React.CSSProperties}
                  data-there={i === at || undefined}
                  data-under={i < at || undefined}
                  data-next={step === next?.step || undefined}
                >
                  {i === at && (
                    <i className="la-flag">
                      <b>{S.you}</b>
                    </i>
                  )}
                  <a href={step.url} rel="noopener">
                    {step.name}
                  </a>
                  <b>
                    <small>{S.sat}</small> {step.score}
                  </b>
                  <span>
                    {gpaSays(step.gpa)} {S.core}. {S.pays[step.name]}.
                  </span>
                  {i > at && held && (
                    <em>
                      {held === "gpa"
                        ? S.gpaOnly
                        : `${step.score - state.score} ${held === "both" ? S.both : S.togo}`}
                    </em>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="la-ground" data-there={at < 0 || undefined}>
            {at < 0 && (
              <i className="la-flag">
                <b>{S.you}</b>
              </i>
            )}
            <span>{S.ground}</span>
          </p>
        </div>
        {gpa < STEPS[0].gpa ? (
          <p>{S.under}</p>
        ) : (
          <>
            {next && (
              <p className="st-next">
                {next.togo} {S.more[0]} {next.step.name}, {S.more[1]} {next.step.score}.
              </p>
            )}
            {up?.held === "both" && (
              <p>
                {S.next[0]} {up.step.name}, {S.next[1]} {up.step.score} {S.next[2]}{" "}
                {gpaSays(up.step.gpa)} {S.next[3]}
              </p>
            )}
            {short && (
              <p>
                {S.short[0]} {short.name}. {S.short[1]} {gpaSays(short.gpa)} {S.short[2]}
              </p>
            )}
            {!up && <p>{S.top}</p>}
          </>
        )}
        {unsure(student) && <p className="la-unsure">{S.unsure}</p>}
        <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
      </div>
      <p className="la-note">{S.note}</p>
    </div>
  );
}

/** "1260 to 1320", or "1450 and up" on a table's last row. */
const span = ({ from, to }: Adds) => (to >= 1600 ? `${from} ${A.andUp}` : `${from} ${A.to} ${to}`);

/** What Louisiana Tech and UL Lafayette add for this score and this GPA, and where the score stands at LSU. */
export function LouisianaAdds({ label }: { label: string }) {
  const state = useScore();
  const { score } = state;
  const [gpa, setGpa] = useState<AddsGpa>(3);
  const student = { score, gpa };
  const [tech, ul] = [techAdds(student), ulAdds(student)];
  const [techNext, ulNext] = [nextTech(student), nextUl(student)];
  const goal = nextAdds(student) ?? (score < LSU.from ? LSU.from : null);
  /** The first row of Louisiana Tech's table that pays this GPA. */
  const techFirst = TECH_ROWS.find(([, , low]) => gpa >= 3.75 || low !== null)![0];
  const housing = (adds: Adds) =>
    adds.housing ? ` ${A.and} ${dollars(adds.housing)} ${A.semester} ${A.housing}` : "";
  return (
    <div className="sp-glass la-adds">
      <div className="st-you">
        <ScoreSlide id="la-score-2" state={state} label={A.score} />
        <Pick name="la-gpa-2" label={A.gpa} options={A.gpas} value={gpa} onPick={setGpa} />
      </div>
      <ul aria-labelledby={label} aria-live="polite">
        <li data-there={!!tech || undefined}>
          <a href={LA_TECH.url} rel="noopener">
            {LA_TECH.short}
          </a>
          <b>
            {dollars(tech?.pays ?? 0)} <small>{A.year}</small>
          </b>
          <span>
            {tech
              ? `${tech.name} ${A.award}, ${span(tech)}`
              : gpa < 3
                ? `${A.asks} 3.0 ${A.gpaWord}`
                : `${A.starts} ${techFirst}`}
          </span>
          <em>
            {techNext
              ? `${techNext.score - score} ${A.more[0]} ${techNext.score}, ${A.more[1]} ${dollars(techNext.adds.pays)} ${A.year}.`
              : tech
                ? A.top
                : null}
          </em>
        </li>
        <li data-there={!!ul || undefined}>
          <a href={UL.url} rel="noopener">
            {UL.short}
          </a>
          <b>
            {dollars(ul?.pays ?? 0)} <small>{A.semester}</small>
          </b>
          <span>
            {ul
              ? `${ul.name} ${A.award}, ${span(ul)}${housing(ul)}`
              : gpa < UL_GPA
                ? `${A.asks} ${UL_GPA.toFixed(1)} ${A.gpaWord}`
                : `${A.starts} ${UL_ROWS[0][0]}`}
          </span>
          <em>
            {ulNext
              ? `${ulNext.score - score} ${A.more[0]} ${ulNext.score}, ${A.more[1]} ${dollars(ulNext.adds.pays)} ${A.semester}${housing(ulNext.adds)}.`
              : ul
                ? A.top
                : null}
          </em>
        </li>
        <li data-there={score >= LSU.from || undefined}>
          <a href={LSU.url} rel="noopener">
            {LSU.short}
          </a>
          <b>
            {LSU.from} {A.to} {LSU.to}
          </b>
          <span>{A.range}</span>
          <em>{standing(score, LSU)}</em>
        </li>
      </ul>
      <p className="la-note">{A.note}</p>
      <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
    </div>
  );
}

"use client";
// Alabama's universities print a price for each score, and they don't all read the same score: two take the
// total of one test day, two add the best sections from every day. So the visitor gives both numbers and a GPA,
// and each university hangs its price tag on the line of the score it reads, with the points to its next step.
// The first number is the one score the whole page reads (search/ScoreAsk).
import { useState } from "react";
import { COLLEGE_SCORES, SCORE } from "@/lib/marketing/search/college-scores";
import {
  ALABAMA_PAGE,
  nearestSays,
  nextScore,
  price,
  scoreSays,
} from "@/lib/marketing/search/states/alabama";
import {
  nearest,
  student,
  tagOf,
  UNIVERSITIES,
  type Counts,
  type Gpa,
} from "@/lib/marketing/search/states/alabama-tags";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Pick, ScoreSlide, Slide } from "./Student";

const AT = "state-alabama";
const T = ALABAMA_PAGE.tags;
/** How far the superscore stands over the best day when the page opens: one step of Alabama's list. */
const FIRST_OVER = 30;
const RAILS: readonly Counts[] = ["day", "best"];
/** Which of two days' four sections count, a row for each day: all of one day, or the best of each section. */
const COUNTED: Readonly<Record<Counts, readonly boolean[]>> = {
  day: [true, true, false, false],
  best: [true, false, false, true],
};

export function AlabamaScore() {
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

/** Two test days and their two sections, with the ones this rule counts filled in. */
function Counted({ counts }: { counts: Counts }) {
  return (
    <i className="al-days" aria-hidden="true">
      <span />
      {T.picture.sections.map((name) => (
        <small key={name}>{name}</small>
      ))}
      {T.picture.days.map((day, row) => (
        <i key={day}>
          <small>{day}</small>
          {[0, 1].map((col) => (
            <b key={col} data-on={COUNTED[counts][row * 2 + col] || undefined} />
          ))}
        </i>
      ))}
    </i>
  );
}

export function AlabamaTags({ label }: { label: string }) {
  const state = useScore();
  const [over, setOver] = useState(FIRST_OVER);
  const [gpa, setGpa] = useState<Gpa>(3.5);
  const day = Math.max(800, state.score);
  const me = student(day, Math.min(SCORE.max, day + over), gpa);
  const goal = nearest(me)?.step.from ?? null;
  return (
    <div className="sp-glass al-tags" role="group" aria-labelledby={label}>
      <div className="st-you al-you">
        <ScoreSlide id="al-day" state={state} label={T.day} />
        <div>
          <Slide
            id="al-best"
            label={T.best}
            says={String(me.best)}
            min={800}
            max={SCORE.max}
            step={SCORE.step}
            value={me.best}
            onSlide={(value) => setOver(Math.max(0, Number(value) - day))}
          />
          <p className="al-hint">{T.bestSays}</p>
        </div>
        <Pick name="al-gpa" label={T.gpa} options={T.gpas} value={gpa} onPick={setGpa} />
      </div>
      <div className="al-rails" aria-live="polite">
        {RAILS.map((counts) => (
          <section key={counts} className="al-rail" data-counts={counts}>
            <header>
              <Counted counts={counts} />
              <h3>
                {T.rails[counts].name} <b>{counts === "day" ? me.day : me.best}</b>
              </h3>
              <p>{T.rails[counts].says}</p>
            </header>
            <ul>
              {UNIVERSITIES.filter((u) => u.counts === counts).map((u) => {
                const tag = tagOf(u, me);
                const none = !u.steps[gpa].length;
                return (
                  <li key={u.short} data-got={tag.step ? "" : undefined}>
                    <a href={u.url} rel="noopener">
                      {u.short}
                    </a>
                    <p className="al-price">
                      {tag.step ? (
                        <>
                          <span>{tag.step.name}</span>
                          <b>{price(tag.step.pays)}</b>
                          {typeof tag.step.pays === "number" && <small>{T.year}</small>}
                        </>
                      ) : (
                        <span>{none ? T.noGpa : T.none}</span>
                      )}
                    </p>
                    {!none && (
                      <>
                        <i
                          className="al-way"
                          aria-hidden="true"
                          style={{ "--along": tag.along } as React.CSSProperties}
                        >
                          <i />
                        </i>
                        <p className="al-next">
                          {tag.next ? (
                            <>
                              <b>{tag.togo}</b> {T.togo} {tag.next.name}, {price(tag.next.pays)}
                            </>
                          ) : (
                            T.top
                          )}
                        </p>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="al-near">
        <p aria-live="polite">
          <small>{T.nearest}</small> {nearestSays(me)}
        </p>
        <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
      </div>
      <p className="al-note">{T.note}</p>
    </div>
  );
}

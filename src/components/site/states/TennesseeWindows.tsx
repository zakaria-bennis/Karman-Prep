"use client";
// Tennessee's graphic is a calendar: senior year from August to August, and one line for each award, drawn for as
// long as it still takes a new score. The visitor's score lights the awards it has reached; the others say how
// many points are left and the day they stop counting. Everything reads the one score the visitor typed
// (search/ScoreAsk) and the class they pick here.
import { useSyncExternalStore } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import {
  nextScore,
  paysSays,
  scoreSays,
  TENNESSEE,
  TENNESSEE_PAGE,
} from "@/lib/marketing/search/states/tennessee";
import {
  nextUp,
  place,
  reach,
  switchedOn,
  windowFor,
  WINDOWS,
  type Student,
  type Window,
} from "@/lib/marketing/search/states/tennessee-windows";
import type { ClassOf } from "@/lib/marketing/search/states/types";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Pick, ScoreSlide } from "./Student";

const AT = "state-tennessee";
const W = TENNESSEE_PAGE.windows;
/** Most of the class of 2027's days have passed by the day the page was checked, so it opens on the juniors. */
const FIRST_YEAR: ClassOf = 2028;

let year: ClassOf = FIRST_YEAR;
const watching = new Set<() => void>();
const watch = (tell: () => void) => {
  // the page opens afresh each time it is come to
  if (!watching.size) year = FIRST_YEAR;
  watching.add(tell);
  return () => void watching.delete(tell);
};
const setYear = (to: ClassOf) => {
  year = to;
  watching.forEach((tell) => tell());
};
const useYear = () =>
  useSyncExternalStore(
    watch,
    () => year,
    () => FIRST_YEAR
  );

/** The day the page was checked, as a date: what the server draws, before the visitor's own day is known. */
const CHECKED = new Date(`${TENNESSEE.checked} UTC`).toISOString().slice(0, 10);
const still = () => () => {};
const useToday = () =>
  useSyncExternalStore(
    still,
    () => new Date().toISOString().slice(0, 10),
    () => CHECKED
  );

export function TennesseeScore() {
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

const percent = (part: number) => `${(Math.min(1, Math.max(0, part)) * 100).toFixed(2)}%`;

/** What one line says under its name. */
function says(w: Window, student: Student): string {
  const { on, next, togo, open } = windowFor(w, student);
  const shut = `${w.until}.`;
  if (!open)
    return on
      ? `${W.on}: ${paysSays(w, on)}. ${W.shut.on} ${shut}`
      : `${W.shut.lead} ${W.shut.off} ${shut}`;
  if (!on) return `${togo} ${W.togo} ${paysSays(w, next!)}.`;
  const got = `${W.on}: ${paysSays(w, on)}.`;
  return next ? `${got} ${togo} ${W.more} ${paysSays(w, next).replace(/ a year$/, "")}.` : got;
}

export function TennesseeWindows({ label }: { label: string }) {
  const state = useScore();
  const mine = useYear();
  const today = useToday();
  const student: Student = { score: state.score, year: mine, today };
  const next = nextUp(student);
  const now = place(today, mine);
  const anyLeft = WINDOWS.some((w) => windowFor(w, student).next);
  return (
    <div className="sp-glass tn-windows">
      <div className="st-you tn-you">
        <ScoreSlide id="tn-score" state={state} label={W.score} />
        <Pick name="tn-year" label={W.year} options={W.years} value={mine} onPick={setYear} />
      </div>
      <div className="tn-sum" aria-live="polite">
        <p className="tn-count">
          <b>
            {switchedOn(state.score)} {W.count[0]} {WINDOWS.length}
          </b>{" "}
          {W.count[1]}
        </p>
        <p className={next ? "st-next" : undefined}>
          {next
            ? `${W.next[0]} ${next.togo} ${W.next[1]} ${paysSays(next.window, next.step)} at ${
                next.window.by === "The state" ? "the state's" : `${next.window.by}'s`
              } ${next.window.name}. ${W.next[2]} ${next.window.until}.`
            : anyLeft
              ? W.none.shut
              : W.none.top}
        </p>
      </div>
      <div
        className="tn-year"
        style={{ "--now": percent(now) } as React.CSSProperties}
        data-junior={now < 0 || undefined}
      >
        <div className="tn-axis">
          <b aria-hidden="true">{W.axis}</b>
          <div className="tn-months">
            <ol aria-hidden="true">
              {W.months.map((month) => (
                <li key={month}>{month}</li>
              ))}
            </ol>
            <p className="tn-now">
              <i aria-hidden="true" />
              <span>{now < 0 ? W.junior : W.today}</span>
            </p>
          </div>
        </div>
        <ul aria-labelledby={label} aria-live="polite">
          {WINDOWS.map((w) => {
            const { on, open } = windowFor(w, student);
            return (
              <li
                key={w.by + w.name}
                data-on={on ? "" : undefined}
                data-shut={open ? undefined : ""}
                data-late={reach(w, mine) > 0.55 ? "" : undefined}
                style={{ "--reach": percent(reach(w, mine)) } as React.CSSProperties}
              >
                <i className="tn-lamp" aria-hidden="true" />
                <div className="tn-what">
                  <a href={w.url} rel="noopener">
                    {w.by}
                  </a>
                  <b>{w.name}</b>
                  <small>
                    {W.asks} {(on ?? w.steps[0])[0]} {w.with}
                  </small>
                </div>
                <p className="tn-says">{says(w, student)}</p>
                <div className="tn-track">
                  <i aria-hidden="true" />
                  <span>
                    {W.until} {w.until}
                  </span>
                </div>
                <p className="tn-rule">
                  {w.rule}. {W.best[w.best]}.{w.note ? ` ${w.note}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="tn-note">{W.printed[mine]}</p>
      <RowPlan
        at={AT}
        state={state}
        goal={next ? next.step[0] : null}
        label={COLLEGE_SCORES.planFor(next ? next.step[0] : null)}
      />
    </div>
  );
}

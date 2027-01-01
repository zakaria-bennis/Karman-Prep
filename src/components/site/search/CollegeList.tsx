"use client";
// The list on the college scores page: type a score and a line with it moves to its place among the
// colleges; tap a college to make its average the goal, which the plan-finder then starts from. The whole
// list is in the page as it arrives, so it reads without scripts and a search engine sees every college.
// Words and order: lib/marketing/search/college-scores.ts.
import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";
import {
  COLLEGE_SCORES as W,
  COLLEGES,
  findColleges,
  goalFor,
  placeOf,
  searchNote,
  STATES,
} from "@/lib/marketing/search/college-scores";
import { RowPlan, ScoreAsk, useScore } from "./ScoreAsk";

export default function CollegeList() {
  const state = useScore();
  const { score } = state;
  const [query, setQuery] = useState("");
  const [where, setWhere] = useState("");
  const [chosen, setChosen] = useState<number | null>(null);
  const looked = useDeferredValue(query);
  const list = useMemo(() => findColleges(looked, where), [looked, where]);
  const note = useMemo(() => searchNote(looked, where), [looked, where]);
  const place = placeOf(score, list);
  const college = COLLEGES.find((c) => c.id === chosen);

  // the list keeps the reader's own line in view; only the list moves, never the page
  const box = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    const el = box.current;
    const row = el?.querySelector<HTMLElement>(".spc-mark");
    if (!el || !row) return;
    const middle = row.offsetTop - (el.clientHeight - row.offsetHeight) / 2;
    // from there, the next whole row: half a row under the heading looks like a fault
    const head = el.querySelector("thead")?.offsetHeight ?? 0;
    const rows = [...el.querySelectorAll<HTMLElement>("tbody tr")];
    const top = (rows.find((r) => r.offsetTop >= middle + head) ?? row).offsetTop - head;
    el.scrollTo?.({ top, behavior: opened.current && !prefersStill() ? "smooth" : "instant" });
    opened.current = true;
  }, [place, list]);

  const mark = (
    <tr className="spc-mark">
      <th scope="row">{W.mark}</th>
      <td>{score}</td>
      <td />
    </tr>
  );
  const says = college
    ? W.aim(college.name, college.sat, score)
    : list.length
      ? `${W.above(list.length - place, list.length)} ${W.hint}`
      : "";
  return (
    <div className="sp-check">
      <ScoreAsk
        at="colleges"
        words={W}
        state={state}
        goal={college ? goalFor(college.sat, score) : null}
        says={says}
      />
      <div className="sp-glass spc-list">
        <div className="spc-find">
          <label>
            <span>{W.search}</span>
            <input
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            <span>{W.state}</span>
            <select value={where} onChange={(e) => setWhere(e.target.value)}>
              <option value="">{W.everyState}</option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div aria-live="polite">{note ? <p className="spc-none">{note}</p> : null}</div>
        {/* every college is a stop for the keyboard: one press goes past them all */}
        <a className="spc-past" href="#past-colleges">
          {W.past}
        </a>
        <div className="spc-rows" ref={box}>
          {list.length ? (
            <table>
              <thead>
                <tr>
                  {W.columns.map((c) => (
                    <th scope="col" key={c}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((c, i) => (
                  <Fragment key={c.id}>
                    {i === place && mark}
                    <tr data-on={c.id === chosen || undefined}>
                      <th scope="row">
                        <button
                          type="button"
                          aria-pressed={c.id === chosen}
                          onClick={() => setChosen(c.id === chosen ? null : c.id)}
                        >
                          {c.name} <span>{c.state}</span>
                        </button>
                        {c.id === chosen ? (
                          <RowPlan
                            at="colleges"
                            state={state}
                            goal={goalFor(c.sat, score)}
                            label={W.planFor(goalFor(c.sat, score))}
                          />
                        ) : null}
                      </th>
                      <td>{c.sat}</td>
                      <td>{c.admits}%</td>
                    </tr>
                  </Fragment>
                ))}
                {place === list.length && mark}
              </tbody>
            </table>
          ) : null}
        </div>
        <span id="past-colleges" tabIndex={-1} />
      </div>
    </div>
  );
}

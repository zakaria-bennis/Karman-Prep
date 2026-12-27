"use client";
// What do you want to study? One field at a time, each program's SAT scores on one scale, with the visitor's
// own score as a line down through all of them. A bar with two ends is the middle half of a class; one that
// runs off the right starts at a minimum or a cutoff; a dot is an average. Numbers:
// lib/marketing/search/programs.ts, and each country's own first list in countries/.
import { useState, type CSSProperties } from "react";
import { ROUTES } from "@/components/site/routes";
import type { CountryPage, Lang } from "@/lib/marketing/search/countries/types";
import { WORDS } from "@/lib/marketing/search/countries/words";
import {
  FIELDS,
  nextGoal,
  pointsTo,
  PROGRAMS,
  reachOf,
  type Program,
} from "@/lib/marketing/search/programs";
import { RowPlan, ScoreAsk, useScore } from "./ScoreAsk";

/** The scale every bar is drawn on. */
const LOW = 900;
const HIGH = 1600;
const along = (n: number) => `${((Math.min(HIGH, Math.max(LOW, n)) - LOW) / (HIGH - LOW)) * 100}%`;
const keyOf = (p: Program) => `${p.at} ${p.name}`;

export default function Programs({
  slug,
  lang,
  home,
  today,
  start,
}: {
  slug: string;
  lang: Lang;
  home: CountryPage["home"];
  today: string;
  /** The list to open, when the page has asked whose way in the visitor's is (ByRoute.tsx): "home", or a field. */
  start?: string;
}) {
  const W = WORDS[lang];
  const state = useScore();
  const { score } = state;
  const at = `country-${slug}`;
  const groups = [
    ...(home ? [{ id: "home", label: home.label, how: home.how, programs: home.programs }] : []),
    ...FIELDS.map((f) => ({
      id: f,
      label: W.fields[f],
      how: f === "aid" ? W.howAid : W.how,
      programs: PROGRAMS[f],
    })),
  ];
  const [open, setOpen] = useState(groups[0].id);
  const [chosen, setChosen] = useState<string | null>(null);
  // a new answer above opens that visitor's list; the tabs still open any other
  const [from, setFrom] = useState(start);
  if (start !== from) {
    setFrom(start);
    if (start && groups.some((g) => g.id === start)) {
      setOpen(start);
      setChosen(null);
    }
  }
  const { programs, how } = groups.find((g) => g.id === open)!;
  const program = programs.find((p) => keyOf(p) === chosen);
  const goal = program ? nextGoal(program, score) : null;

  const left = programs.map(reachOf).filter((n) => n > score);
  const says = program
    ? W.aim(program, score)
    : W.reached(
        programs.length - left.length,
        programs.length,
        left.length ? pointsTo(Math.min(...left), score) : 0
      );
  return (
    <div className="sp-check">
      <ScoreAsk at={at} words={W} state={state} goal={goal} says={says}>
        <a className="spa-more" href={ROUTES.collegeScores}>
          {W.colleges}
        </a>
      </ScoreAsk>
      <div className="sp-glass spp" style={{ "--you": along(score) } as CSSProperties}>
        <h2 id="spp-study">{W.study}</h2>
        <div className="spp-fields" role="group" aria-labelledby="spp-study">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === open}
              onClick={() => {
                setOpen(g.id);
                setChosen(null);
              }}
            >
              {g.label}
            </button>
          ))}
        </div>
        {/* whose line it is */}
        <p className="spp-you" aria-hidden="true">
          <span>
            <b>{score}</b>
          </span>
        </p>
        {/* every field is in the page as it arrives, so a search engine reads them all */}
        {groups.map((g) => (
          <ul key={g.id} hidden={g.id !== open} aria-label={g.label}>
            {g.programs.map((p) => {
              const on = g.id === open && keyOf(p) === chosen;
              const also = p.also && W.alsoNow[p.also];
              const more = [
                p.note ?? (p.also && W.also[p.also]),
                also && today <= also.until ? also.text : null,
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <li key={keyOf(p)} data-on={on || undefined}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setChosen(on ? null : keyOf(p))}
                  >
                    <span className="spp-name">
                      <b>{p.at}</b>
                      {p.land ? `${W.comma}${W.lands[p.land]}` : ""}{" "}
                      <span>{W.programNames[p.name] ?? p.name}</span>
                    </span>
                    <span className="spp-num">{W.number(p)}</span>
                    <span
                      className="spp-bar"
                      dir="ltr"
                      aria-hidden="true"
                      data-kind={p.range ? "range" : p.average ? "average" : "least"}
                      data-there={score >= reachOf(p) || undefined}
                      style={
                        {
                          "--from": along(reachOf(p)),
                          "--to": along(p.range?.[1] ?? HIGH),
                        } as CSSProperties
                      }
                    />
                  </button>
                  <div className="spp-more" hidden={!on}>
                    {more ? <p>{more}</p> : null}
                    <a href={p.url} rel="noopener">
                      {W.readAt(p.source ?? p.at)}
                    </a>
                    {on ? (
                      <RowPlan at={at} state={state} goal={goal} label={W.planFor(goal)} />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ))}
        <p className="spp-how">{how}</p>
      </div>
    </div>
  );
}

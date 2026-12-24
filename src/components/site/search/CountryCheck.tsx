"use client";
// A country page's opening: the visitor's score against each university's own published rule. Tapping one
// that names a score makes it the goal, which the plan-finder then starts from. Rules and words:
// lib/marketing/search/countries.
import { useState } from "react";
import { ROUTES } from "@/components/site/routes";
import { goalFor } from "@/lib/marketing/search/college-scores";
import type { CountryPage, Lang, University } from "@/lib/marketing/search/countries/types";
import { WORDS } from "@/lib/marketing/search/countries/words";
import { RowPlan, ScoreAsk, useScore } from "./ScoreAsk";

export default function CountryCheck({
  slug,
  lang,
  use,
  today,
}: {
  slug: string;
  lang: Lang;
  use: CountryPage["use"];
  today: string;
}) {
  const W = WORDS[lang];
  const state = useScore();
  const { score } = state;
  const [chosen, setChosen] = useState<string | null>(null);
  const goal = use.list.find((u) => u.name === chosen);

  const verdict = (u: University) => {
    if (!u.needs) return null;
    if (score < u.needs) return W.toGo(u.needs - score);
    return u.more ? W.meetsTotal : W.meets;
  };
  return (
    <div className="sp-check">
      <ScoreAsk
        at={`country-${slug}`}
        words={W}
        state={state}
        goal={goal?.needs ? goalFor(goal.needs, score) : null}
        says={goal?.needs ? W.aim(goal.name.split(",")[0], goal.needs, score) : W.hint}
      >
        <a className="spa-more" href={ROUTES.collegeScores}>
          {W.colleges}
        </a>
      </ScoreAsk>
      <div className="sp-glass spw-rules">
        <p>{use.text}</p>
        <ul>
          {use.list.map((u) => (
            <li key={u.name} data-on={u.name === chosen || undefined}>
              <div>
                <h2>
                  <a href={u.url} rel="noopener">
                    {u.name}
                  </a>
                </h2>
                {u.needs ? (
                  <button
                    type="button"
                    aria-pressed={u.name === chosen}
                    aria-label={`${u.name}: ${verdict(u)}`}
                    data-there={score >= u.needs || undefined}
                    onClick={() => setChosen(u.name === chosen ? null : u.name)}
                  >
                    {verdict(u)}
                  </button>
                ) : null}
              </div>
              <p>
                {u.rule}
                {u.now && today <= u.now.until ? ` ${u.now.text}` : null}
              </p>
              {u.needs && u.name === chosen ? (
                <RowPlan
                  at={`country-${slug}`}
                  state={state}
                  goal={goalFor(u.needs, score)}
                  label={W.planFor(goalFor(u.needs, score))}
                />
              ) : null}
            </li>
          ))}
        </ul>
        {use.ask ? <p>{use.ask}</p> : null}
      </div>
    </div>
  );
}

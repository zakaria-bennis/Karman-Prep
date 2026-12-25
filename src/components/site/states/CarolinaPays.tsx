"use client";
// South Carolina measures a score in dollars: the scholarship it brings with these grades and this class rank, and
// what that pays in each of four years. Everything here reads the one score the visitor typed (search/ScoreAsk).
import { useState } from "react";
import { COLLEGE_SCORES, SCORE } from "@/lib/marketing/search/college-scores";
import {
  awardOf,
  nextOf,
  totalOf,
  yearsOf,
  type Gpa,
  type Rank,
} from "@/lib/marketing/search/states/carolina-awards";
import { standing } from "@/lib/marketing/search/states/measure";
import {
  AWARD_NAME,
  CAROLINA_PAGE,
  dollars,
  moreSays,
  nextScore,
  SCHOOLS,
  scoreSays,
} from "@/lib/marketing/search/states/south-carolina";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Logo } from "./Logo";

const AT = "state-south-carolina";
const W = CAROLINA_PAGE.pays;

export function CarolinaScore() {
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

function Pick<T extends string | number>({
  name,
  label,
  options,
  value,
  onPick,
}: {
  name: string;
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="st-class">
      <legend>{label}</legend>
      {options.map(([at, says]) => (
        <label key={at}>
          <input type="radio" name={name} checked={value === at} onChange={() => onPick(at)} />
          <span>{says}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** The four years, each a bar as tall as what it pays, and above it, outlined, what the next score would add. */
export function CarolinaPays() {
  const state = useScore();
  const { score, type } = state;
  // a 4.0 with no class rank: the student for whom the score decides at each of the three numbers
  const [gpa, setGpa] = useState<Gpa>(4);
  const [rank, setRank] = useState<Rank>("other");
  const [major, setMajor] = useState(false);
  const student = { score, gpa, rank, major };
  const award = awardOf(student);
  const years = yearsOf(award, major);
  const next = nextOf(student);
  const goal = next?.score ?? null;
  const then = yearsOf(next?.award ?? null, major);
  return (
    <div className="sp-glass sc-pays">
      <div className="sc-you">
        <div className="sc-score">
          <label htmlFor="sc-slide">{W.score}</label>
          <output htmlFor="sc-slide">{score}</output>
          <input
            id="sc-slide"
            type="range"
            min={800}
            max={SCORE.max}
            step={SCORE.step}
            value={Math.max(800, score)}
            onChange={(e) => type(e.target.value)}
          />
        </div>
        <Pick name="sc-gpa" label={W.gpa} options={W.gpas} value={gpa} onPick={setGpa} />
        <Pick name="sc-rank" label={W.rank} options={W.ranks} value={rank} onPick={setRank} />
        <label className="sc-major">
          <input type="checkbox" checked={major} onChange={(e) => setMajor(e.target.checked)} />
          {W.major}
        </label>
      </div>
      <div className="sc-gets">
        <div aria-live="polite">
          <h3>{award ? AWARD_NAME[award] : W.none}</h3>
          <p className="sc-total">
            {W.total[0]} <b>{dollars(totalOf(award, major))}</b>{" "}
            {award === "hope" ? W.once : W.total[1]}
          </p>
        </div>
        <ol className="sc-years">
          {years.map(({ pays, extra }, i) => (
            <li key={W.years[i]}>
              <div
                style={
                  {
                    "--pays": pays,
                    "--all": pays + extra,
                    "--then": Math.max(pays + extra, then[i].pays + then[i].extra),
                  } as React.CSSProperties
                }
              >
                <i aria-hidden="true" />
                <b>{dollars(pays + extra)}</b>
              </div>
              <span>{W.years[i]}</span>
            </li>
          ))}
        </ol>
        {years[1].extra > 0 && <p className="sc-extra">{W.extra}</p>}
        <p className={next ? "sc-next" : undefined}>{moreSays(student)}</p>
        <RowPlan at={AT} state={state} goal={goal} label={COLLEGE_SCORES.planFor(goal)} />
      </div>
    </div>
  );
}

/** Each university once, with the groups of students it reports, and where the visitor's score stands in each. */
export function CarolinaSchools({ label }: { label: string }) {
  const { score } = useScore();
  return (
    <ul className="sp-glass sc-schools" aria-labelledby={label}>
      {SCHOOLS.map((school) => (
        <li key={school.name}>
          <a href={school.url} rel="noopener">
            <Logo college={school} />
          </a>
          <dl>
            {school.groups.map((g) => (
              <div key={g.who}>
                <dt>{g.who}</dt>
                <dd>
                  <b>
                    {g.from} to {g.to}
                  </b>
                  <span>{standing(score, g)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}

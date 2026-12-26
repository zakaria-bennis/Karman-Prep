"use client";
// Louisiana's TOPS as a line of pelicans, one for each payment: a score from May or June leaves the last place in
// the line empty. The money and the rules: lib/marketing/search/states/louisiana-tops.ts.
import { useState } from "react";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import { LOUISIANA_PAGE, nextScore, scoreSays } from "@/lib/marketing/search/states/louisiana";
import {
  nextTops,
  OWN,
  ownOf,
  termsOf,
  TOPS,
  topsOf,
  type Gpa,
  type School,
  type When,
} from "@/lib/marketing/search/states/louisiana-tops";
import { dollars } from "@/lib/marketing/search/states/measure";
import { RowPlan, ScoreAsk, useScore } from "../search/ScoreAsk";
import { Logo } from "./Logo";
import { Pick, ScoreSlide } from "./Student";

const AT = "state-louisiana";
const LSU = { name: "LSU", logo: "lsu", shape: 3.03 };
const { pays: W, late: L, own: O } = LOUISIANA_PAGE;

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

/** A brown pelican on a glide, seen from its side. */
const Pelican = ({ lost }: { lost: boolean }) => (
  <svg viewBox="0 0 96 60" data-lost={lost || undefined} aria-hidden="true">
    <path d="M94 31.5 73 25.4c-1.8-3.4-6.6-4-8.8-1-1.500 2.100-1.300 4.500-2.700 6.300-1.900 2.400-5.600 2.700-9.500 2.500C47 21 37.500 9.500 20.500 2.500c4 5.200 6.200 8.900 7.300 12.200-3.200-1.700-6.200-2.600-9.600-2.900 4.600 3.300 7.600 6.200 9.500 9.200-3-.8-5.900-1-8.900-.6 6.200 2.300 10.900 5.800 15.200 11.600-6.900.6-13.500 2.700-21 7 6.600.8 12.700 1 18.500.6 7.500 5.400 19.200 6.400 28.200 2.200 5.300-2.500 8.700-6.300 10.700-10.900 6.900 3.300 14.300 4.200 23.600.6Z" />
  </svg>
);

export function LouisianaTops() {
  const state = useScore();
  const { score } = state;
  const [gpa, setGpa] = useState<Gpa>(3.5);
  const [when, setWhen] = useState<When>("april");
  const [school, setSchool] = useState<School>("lsu");
  const student = { score, gpa, school, when };
  const { award, terms, paid, each, total } = topsOf(student);
  const next = nextTops(student);
  return (
    <div className="sp-glass st-pays la-tops">
      <div className="st-you">
        <ScoreSlide state={state} label={W.score} />
        <Pick name="la-gpa" label={W.gpa} options={W.gpas} value={gpa} onPick={setGpa} />
        <Pick name="la-when" label={W.when} options={W.whens} value={when} onPick={setWhen} />
        <Pick
          name="la-school"
          label={W.school}
          options={W.schools}
          value={school}
          onPick={setSchool}
        />
      </div>
      <div className="st-gets">
        <div aria-live="polite">
          <h3>{award ? award.name : W.none}</h3>
          <p className="st-total">
            <b>{dollars(total)}</b> {W.over}
            {award && (
              <span>
                {dollars(Math.round(each))} {terms === 2 ? W.semester : W.quarter}
              </span>
            )}
          </p>
        </div>
        <ol className="la-line" data-none={!award || undefined}>
          {W.years.map((year, y) => (
            <li key={year}>
              <div>
                {Array.from({ length: terms }, (_, i) => (
                  <Pelican key={i} lost={!award || y * terms + i >= paid} />
                ))}
              </div>
              <span>{year}</span>
            </li>
          ))}
        </ol>
        {award && when === "june" && <p>{terms === 2 ? W.lostSemester : W.lostQuarters}</p>}
        <p>
          {next
            ? `${next.award.sat - score} more points reach ${next.award.sat}, for ${next.award.name}: ${dollars(next.more)} more ${W.over}.`
            : award === TOPS[3]
              ? W.top
              : `The next award asks for a ${TOPS[TOPS.indexOf(award ?? TOPS[0]) + 1].gpa} GPA.`}
        </p>
        <RowPlan
          at={AT}
          state={state}
          goal={next?.award.sat ?? null}
          label={COLLEGE_SCORES.planFor(next?.award.sat ?? null)}
        />
      </div>
      <p className="la-note">{W.note}</p>
    </div>
  );
}

/** The four awards at LSU, each paid from a score by April and from one in May or June. */
export function LouisianaLate({ label }: { label: string }) {
  const most = termsOf(TOPS.length - 1, "lsu", "april").total;
  return (
    <div className="sp-glass la-late">
      <p className="la-key" aria-hidden="true">
        <span data-when="april">{L.april}</span>
        <span data-when="june">{L.june}</span>
        <Logo college={LSU} />
      </p>
      <ul aria-labelledby={label}>
        {TOPS.map(({ name, sat }, i) => (
          <li key={sat}>
            <p>
              <b>{sat}</b> {name}
            </p>
            <dl>
              {(["april", "june"] as const).map((when) => {
                const { total } = termsOf(i, "lsu", when);
                return (
                  <div key={when} data-when={when}>
                    <dt className="sr-only">{L[when]}</dt>
                    <dd>
                      <i
                        style={{ "--share": total / most } as React.CSSProperties}
                        aria-hidden="true"
                      />
                      <b>{dollars(total)}</b>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>
      <p>{L.note}</p>
    </div>
  );
}

/** What each university's own scholarship pays for the visitor's score, and the next score that pays more. */
export function LouisianaOwn({ label }: { label: string }) {
  const state = useScore();
  const { score } = state;
  return (
    <div className="sp-glass la-own">
      <ScoreSlide id="la-score-2" state={state} label={O.score} />
      <ul aria-labelledby={label} aria-live="polite">
        {OWN.map((at) => {
          const { now, next } = ownOf(at, score);
          return (
            <li key={at.name}>
              <a href={at.url} rel="noopener">
                <Logo college={at} />
              </a>
              <p>
                <b>{now ? dollars(now.pays) : `${O.from} ${next!.score}`}</b>
                {now && <span>{now.housing ? O.housing : O.over}</span>}
              </p>
              <p>
                {next ? `${next.score - score} ${O.more} ${O.reach} ${dollars(next.pays)}` : O.top}
              </p>
            </li>
          );
        })}
      </ul>
      <p>{O.note}</p>
    </div>
  );
}

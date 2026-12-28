"use client";
// Where is the score going? For a country where the SAT is first a test for universities abroad, and at home
// counts only on routes that each have their own rule on who may apply (South Korea), the page asks before it
// shows a score. One destination at a time: who it is for, what the SAT counts as there, where to send it, the
// deadline, and every coming test day marked as before that deadline or after it, with the national exam's own
// day standing among them. Every answer is in the page as it arrives, so a search engine reads them all. Words
// and rules: lib/marketing/search/countries.
import { useState } from "react";
import type { CountryPage, Lang } from "@/lib/marketing/search/countries/types";
import { LANGUAGES } from "@/lib/marketing/search/countries/languages";
import { testsFrom } from "@/lib/marketing/search/sat-tests";

type Goes = NonNullable<CountryPage["goes"]>;

/** "Sep 18" or "9월 18일": a day short enough to stand three to a row on a phone. */
const shortDay = (lang: Lang, day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(LANGUAGES[lang].locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** The test days still to come, the expected ones too, and the national exam's day among them, in order. */
export function daysOf(goes: Goes, today: string) {
  const firm = testsFrom(today).map((t) => ({ day: t.day, kind: "open" as const }));
  const expected = goes.expectedDays
    .filter((day) => day >= today)
    .map((day) => ({ day, kind: "expected" as const }));
  const exam = goes.examDay >= today ? [{ day: goes.examDay, kind: "exam" as const }] : [];
  return [...firm, ...expected, ...exam].sort((a, b) => a.day.localeCompare(b.day));
}

export default function ScoreGoes({
  lang,
  goes,
  today,
}: {
  lang: Lang;
  goes: Goes;
  today: string;
}) {
  const [picked, setPicked] = useState(0);
  const days = daysOf(goes, today);
  const { labels } = goes;
  return (
    <div className="sp-glass spg">
      <div className="spg-ask">
        <h2 id="spg-ask">{goes.headline}</h2>
        <p>{goes.intro}</p>
      </div>
      <div className="spg-choices" role="group" aria-labelledby="spg-ask">
        {goes.choices.map((c, i) => (
          <button
            key={c.label}
            type="button"
            aria-pressed={i === picked}
            aria-controls={`spg-${i}`}
            onClick={() => setPicked(i)}
          >
            {c.label}
          </button>
        ))}
      </div>
      {goes.choices.map((c, i) => {
        const last = c.last.day;
        return (
          <div key={c.label} id={`spg-${i}`} className="spg-sheet" hidden={i !== picked}>
            <dl>
              <div>
                <dt>{labels.who}</dt>
                <dd>{c.who}</dd>
              </div>
              <div>
                <dt>{labels.sat}</dt>
                <dd>{c.sat}</dd>
              </div>
              {c.code ? (
                <div>
                  <dt>{labels.code}</dt>
                  <dd>{c.code}</dd>
                </div>
              ) : null}
              <div>
                <dt>{labels.by}</dt>
                <dd>
                  {c.now && today <= c.now.until ? `${c.now.text} ` : null}
                  {c.by}
                </dd>
              </div>
              <div className="spg-last">
                <dt>{labels.last}</dt>
                <dd>
                  <p>{c.last.text}</p>
                  <ol className="spg-days">
                    {days.map(({ day, kind }) => (
                      <li
                        key={day}
                        data-kind={kind}
                        data-mark={
                          kind === "exam" || !last ? undefined : day <= last ? "before" : "after"
                        }
                      >
                        <b>{shortDay(lang, day)}</b>
                        {kind === "open" ? null : (
                          <span>{kind === "exam" ? goes.exam : goes.expected}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                  {last && days.some((d) => d.kind !== "exam") ? (
                    <ul className="spg-key">
                      {days.some((d) => d.kind !== "exam" && d.day <= last) ? (
                        <li data-mark="before">{c.last.before}</li>
                      ) : null}
                      {days.some((d) => d.kind !== "exam" && d.day > last) ? (
                        <li data-mark="after">{c.last.after}</li>
                      ) : null}
                    </ul>
                  ) : null}
                </dd>
              </div>
            </dl>
            <p className="spg-source">
              {c.links.map(([label, url]) => (
                <a key={url} href={url} rel="noopener">
                  {label}
                </a>
              ))}
            </p>
          </div>
        );
      })}
      <p className="spg-note">{goes.note}</p>
    </div>
  );
}

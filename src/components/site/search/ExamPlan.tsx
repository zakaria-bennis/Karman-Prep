"use client";
// The test day that misses a visitor's own exams (the United Kingdom's page). One question: which exams are you
// sitting? The picture then shows the exam weeks as a band across the season and each SAT as a pin on it, named
// by its date and marked by how it fits; below it, the day to sit, the last day to register on the country's own
// clock, and the way on to the plan-finder, which is handed that day and never asks for it again. Under it, every
// test center by date, which College Board's search shows one date at a time. Facts and words: the country's own
// file in lib/marketing/search/countries.
import { useState, type CSSProperties } from "react";
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import type { ExamPlan as Plan, Fit } from "@/lib/marketing/search/countries/types";
import { dayIn, deadlineIn, stageOf, testsFrom } from "@/lib/marketing/search/sat-tests";
import { keepKnown } from "@/lib/onboarding/known";
import { carry, useScore } from "./ScoreAsk";

const DAY = 86_400_000;
const utc = (day: string) => Date.parse(`${day}T12:00:00Z`);
const MARK: Record<Fit, string> = { clear: "✓", tight: "!", clash: "✕" };
/** "Mar 6": a pin and a column have no room for more. */
const short = (day: string) =>
  new Date(utc(day)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export default function ExamPlan({
  slug,
  plan,
  zone,
  today,
}: {
  slug: string;
  plan: Plan;
  /** The country's own clock, for the last day to register. */
  zone: string;
  today: string;
}) {
  const [open, setOpen] = useState(plan.paths[0].id);
  const state = useScore();
  const path = plan.paths.find((p) => p.id === open)!;
  const tests = testsFrom(today);
  const [from, to] = plan.season.map(utc);
  const along = (day: string) => `${((utc(day) - from) / (to - from)) * 100}%`;
  // each month's share of the season, by its days
  const months: { name: string; days: number }[] = [];
  for (let at = from; at <= to; at += DAY) {
    const name = new Date(at).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
    if (months.at(-1)?.name === name) months.at(-1)!.days++;
    else months.push({ name, days: 1 });
  }
  const pick = path.picks.find((p) =>
    tests.some((t) => t.day === p.day && stageOf(t, today) !== "closed")
  );
  const test = tests.find((t) => t.day === pick?.day);
  const stage = test ? stageOf(test, today) : "closed";
  const weeks = pick ? Math.floor((utc(pick.day) - utc(today)) / (7 * DAY)) : 0;
  const { centers } = plan;
  return (
    <>
      <div className="sp-glass spx" data-track-area={`plan-${slug}`}>
        <h3 id="spx-ask">{plan.ask}</h3>
        <div className="spp-fields" role="group" aria-labelledby="spx-ask">
          {plan.paths.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === open}
              onClick={() => setOpen(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* the season: what the list under it says, at a glance */}
        <div className="spx-season" aria-hidden="true">
          <div className="spx-pins">
            {tests.map((t) => (
              <span key={t.day} data-fit={path.days[t.day][0]} style={{ left: along(t.day) }}>
                <b>{short(t.day)}</b>
                <i>{MARK[path.days[t.day][0]]}</i>
              </span>
            ))}
          </div>
          <div className="spx-track">
            {path.exams ? (
              <span
                className="spx-exams"
                style={
                  {
                    left: along(path.exams.from),
                    right: `calc(100% - ${along(path.exams.to)})`,
                  } as CSSProperties
                }
              />
            ) : null}
            {tests.map((t) => (
              <span
                key={t.day}
                className="spx-stem"
                data-fit={path.days[t.day][0]}
                style={{ left: along(t.day) }}
              />
            ))}
          </div>
          <div
            className="spx-months"
            style={{ gridTemplateColumns: months.map((m) => `minmax(0, ${m.days}fr)`).join(" ") }}
          >
            {months.map((m) => (
              <span key={m.name}>{m.name}</span>
            ))}
          </div>
        </div>
        <p className="spx-key" data-free={path.exams ? undefined : true}>
          {path.exams ? <i aria-hidden="true" /> : null}
          {path.exams?.key ?? path.free}
        </p>

        <ul className="spx-days" aria-live="polite">
          {tests.map((t) => {
            const [fit, why] = path.days[t.day];
            return (
              <li key={t.day} data-fit={fit}>
                <b>{dayIn("en", t.day)}</b>
                <span className="spx-fit">
                  <i aria-hidden="true">{MARK[fit]}</i>
                  {plan.fits[fit]}
                </span>
                <span>{why}</span>
              </li>
            );
          })}
        </ul>

        <div className="spx-pick" aria-live="polite">
          {pick && test && stage !== "closed" ? (
            <>
              <p>
                <strong>{plan.sit.replace("{day}", dayIn("en", pick.day))}</strong> {pick.text}
              </p>
              <p className="spx-by">
                {plan.by.replace("{when}", deadlineIn("en", zone, test[stage]))}
                {weeks > 1 ? ` ${plan.weeks.replace("{n}", String(weeks))}` : null}
              </p>
              <a
                className="btn when-out"
                href={ROUTES.start}
                onClick={() => {
                  // the plan-finder skips the question this answers
                  keepKnown({ satDate: pick.day });
                  carry(`country-${slug}-plan`, state, null);
                }}
              >
                <span className="lb">{plan.planFor.replace("{day}", dayIn("en", pick.day))}</span>
                <span className="go">
                  <Arrow />
                </span>
              </a>
            </>
          ) : (
            <p>{path.after}</p>
          )}
        </div>
      </div>

      <div className="sp-glass spx-where">
        <h3>{centers.headline}</h3>
        <p>{centers.text}</p>
        <table>
          <thead>
            <tr>
              <th scope="col">{centers.column}</th>
              {tests.map((t) => (
                <th scope="col" key={t.day} data-on={t.day === pick?.day || undefined}>
                  {short(t.day)}
                </th>
              ))}
            </tr>
          </thead>
          {centers.regions.map((r) => (
            <tbody key={r.name}>
              <tr>
                <th scope="colgroup" colSpan={tests.length + 1}>
                  {r.name}
                </th>
              </tr>
              {r.list.map((c) => (
                <tr key={c.name}>
                  <th scope="row">{c.name}</th>
                  {tests.map((t) => {
                    const listed = c.days.includes(t.day);
                    return (
                      <td key={t.day} data-on={t.day === pick?.day || undefined}>
                        <span role="img" aria-label={listed ? centers.listed : centers.none}>
                          {listed ? "✓" : "–"}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p>{centers.gaps}</p>
      </div>
    </>
  );
}

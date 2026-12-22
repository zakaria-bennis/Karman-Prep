"use client";
// The study plan on the level check's result (founder, 2026-12-21): made from the skills they just
// missed, their SAT date and the hours they said they have (level-check-plan.ts). It is drawn, not
// listed: three numbers, then a card a week with its seven days as dots, a gold one for a
// full-length exam. The first four weeks show; one press opens the rest. "Add to my calendar" saves
// the whole plan as a calendar file.
import { useMemo, useState } from "react";
import s from "@/components/learn/exam/exam.module.css";
import e from "@/components/learn/exam/ending.module.css";
import { dateOf, planIcs, type StudyPlan } from "./level-check-plan";
import p from "./level-check.module.css";

export const PLAN_WORDS = {
  label: "Your study plan",
  calendar: "Add to my calendar",
  saved: "Saved. Open the file to add every session to your calendar.",
  all: (n: number) => `See all ${n} weeks`,
  fewer: "Show 4 weeks",
  again: "Harder questions",
  exam: "Full-length exam",
  sat: "Your SAT",
} as const;

const LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const short = (day: string) =>
  dateOf(day).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function LevelCheckPlan({ plan, goal }: { plan: StudyPlan; goal: number | null }) {
  const W = PLAN_WORDS;
  const [all, setAll] = useState(false);
  const [saved, setSaved] = useState(false);
  const shown = all ? plan.weeks : plan.weeks.slice(0, 4);
  const stats = useMemo(
    () => [
      { n: plan.perWeek, of: "sessions a week" },
      { n: plan.minutes, of: "minutes each" },
      { n: plan.exams, of: plan.exams === 1 ? "full-length exam" : "full-length exams" },
    ],
    [plan]
  );

  function save() {
    const file = new Blob([planIcs(plan, window.location.origin)], { type: "text/calendar" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "karman-study-plan.ics";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    setSaved(true);
  }

  return (
    <div className={`${s.block} ${s.rise}`}>
      <h2 className={s.label}>{W.label}</h2>
      <p className={e.big}>
        <b>{plan.weeks.length}</b> weeks{" "}
        {goal ? (
          <>
            to your <b>{goal}</b>
          </>
        ) : (
          "to a higher score"
        )}
      </p>
      <ul className={p.stats}>
        {stats.map((x) => (
          <li key={x.of}>
            <b>{x.n}</b>
            <span>{x.of}</span>
          </li>
        ))}
      </ul>
      <ol className={p.weeks}>
        {shown.map((week) => (
          <li key={week.n} data-exam={week.exam || undefined}>
            <p className={p.when}>
              <b>Week {week.n}</b>
              <span>{short(week.start)}</span>
            </p>
            <p className={p.focus}>{week.focus.join(" and ")}</p>
            {week.again || week.exam ? (
              <p className={p.tags}>
                {week.again ? <span>{W.again}</span> : null}
                {week.exam ? <span data-gold>{W.exam}</span> : null}
              </p>
            ) : null}
            <ul className={p.days} aria-hidden="true">
              {week.days.map((kind, i) => (
                <li key={i} data-kind={kind || undefined}>
                  {LETTER[(dateOf(week.start).getDay() + i) % 7]}
                </li>
              ))}
            </ul>
          </li>
        ))}
        {all && plan.satDay ? (
          <li data-sat>
            <p className={p.when}>
              <b>{W.sat}</b>
              <span>{short(plan.satDay)}</span>
            </p>
          </li>
        ) : null}
      </ol>
      <div className={p.planActs}>
        <button type="button" className={s.quiet} onClick={save}>
          {W.calendar}
        </button>
        {plan.weeks.length > 4 && (
          <button type="button" className={s.quiet} onClick={() => setAll(!all)}>
            {all ? W.fewer : W.all(plan.weeks.length)}
          </button>
        )}
        {saved ? (
          <p className={p.asked} role="status">
            {W.saved}
          </p>
        ) : null}
      </div>
    </div>
  );
}

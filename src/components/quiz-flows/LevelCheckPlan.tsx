"use client";
// The study plan on the level check's result (founder, 2026-12-21), drawn from level-check-plan.ts.
//   - Four moving tiles say what the plan is: the days they study (seven rounded squares that are
//     also the way to choose them: a press makes a day a rest day), the time a day, the full-length
//     exams, and how many of the 72 skills it reaches, as 72 small squares that fill.
//   - The SAT has its own piece: the date as a calendar leaf, and the days left, counted.
//   - The weeks are swiped through, or stepped with the arrows: seven days each, every day with its
//     length and what is on it. An exam day is an exam's length, not a study day's.
// Squares are rounded squares, as on the portal's calendar (founder, 2026-12-21: no circles).
import { useEffect, useMemo, useRef, useState } from "react";
import s from "@/components/learn/exam/exam.module.css";
import e from "@/components/learn/exam/ending.module.css";
import { prefersStill } from "@/lib/painting/motion";
import {
  buildPlan,
  dateOf,
  dayTitle,
  defaultStudyDays,
  minutesText,
  planIcs,
  type KnownSkill,
} from "./level-check-plan";
import p from "./level-check-plan.module.css";

export const PLAN_WORDS = {
  label: "Your study plan",
  days: "Tap a day to rest on it.",
  calendar: "Add to my calendar",
  saved: "Saved. Open the file to add every day to your calendar.",
  before: "Week before",
  after: "Next week",
  satLabel: "Your SAT",
} as const;

const DAYS_KEY = "kp:plan-days";
const LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const fmt = (day: string, how: Intl.DateTimeFormatOptions) =>
  dateOf(day).toLocaleDateString("en-US", how);

/** A number that counts up to its value once it is on screen; at once when motion is reduced. */
function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersStill() || !("IntersectionObserver" in window)) return setShown(to);
    let frame = 0;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 900);
        setShown(Math.round(to * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [to]);
  return <span ref={ref}>{shown}</span>;
}

export function LevelCheckPlan({
  known,
  satDate,
  hours,
  goal,
  onPlan,
}: {
  known: readonly KnownSkill[];
  satDate: string | null;
  hours: number | null;
  goal: number | null;
  /** Told the plan's size whenever it changes, for the offer under it. */
  onPlan?: (size: { days: number; exams: number }) => void;
}) {
  const W = PLAN_WORDS;
  const [studyDays, setStudyDays] = useState<number[]>(() => defaultStudyDays(hours));
  const [at, setAt] = useState(0);
  const [saved, setSaved] = useState(false);
  const rail = useRef<HTMLOListElement>(null);
  // the days they chose before, in this browser
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(DAYS_KEY) ?? "null") as number[] | null;
      if (Array.isArray(kept) && kept.length) setStudyDays(kept);
    } catch {
      /* storage blocked: the default days */
    }
  }, []);
  const plan = useMemo(
    () => buildPlan({ known, today: new Date(), satDate, hours, studyDays }),
    [known, satDate, hours, studyDays]
  );
  const busy = useMemo(
    () => plan.weeks.flatMap((w) => w.days).filter((d) => d.kind !== "rest" && d.kind !== "sat"),
    [plan]
  );
  useEffect(() => {
    onPlan?.({ days: busy.length, exams: plan.exams });
  }, [onPlan, busy.length, plan.exams]);

  function toggle(day: number) {
    const next = studyDays.includes(day)
      ? studyDays.filter((d) => d !== day)
      : [...studyDays, day].sort((a, b) => a - b);
    if (!next.length) return; // one study day at least
    setStudyDays(next);
    try {
      localStorage.setItem(DAYS_KEY, JSON.stringify(next));
    } catch {
      /* kept for this page only */
    }
  }
  function go(to: number) {
    const el = rail.current?.children[to] as HTMLElement | undefined;
    if (!el || !rail.current) return;
    rail.current.scrollTo({
      left: el.offsetLeft - rail.current.offsetLeft,
      behavior: prefersStill() ? "auto" : "smooth",
    });
  }
  function onScroll() {
    const r = rail.current;
    if (r)
      setAt(Math.max(0, Math.min(plan.weeks.length - 1, Math.round(r.scrollLeft / r.clientWidth))));
  }
  function save() {
    const file = new Blob([planIcs(plan, window.location.origin)], { type: "text/calendar" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "karman-study-plan.ics";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    setSaved(true);
  }

  const week = plan.weeks[at] ?? plan.weeks[0];
  const daysLeft = plan.satDay
    ? Math.round((dateOf(plan.satDay).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
    : null;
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

      <ul className={p.tiles}>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.studyDays.length} />
            </b>{" "}
            days a week
          </p>
          <div className={p.pick} role="group" aria-label="The days you study">
            {LETTER.map((letter, day) => (
              <button
                key={day}
                type="button"
                aria-pressed={studyDays.includes(day)}
                aria-label={NAME[day]}
                style={{ "--i": day } as React.CSSProperties}
                onClick={() => toggle(day)}
              >
                {letter}
              </button>
            ))}
          </div>
          <p className={p.hint}>{W.days}</p>
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.minutes} />
            </b>{" "}
            minutes a day
          </p>
          <div className={p.clock} aria-hidden="true">
            <i
              style={{ "--w": Math.min(100, (plan.minutes / 150) * 100) } as React.CSSProperties}
            />
          </div>
          <p className={p.hint}>An exam day is {minutesText(135)}.</p>
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.exams} />
            </b>{" "}
            full-length {plan.exams === 1 ? "exam" : "exams"}
          </p>
          <div className={p.exams} aria-hidden="true">
            {Array.from({ length: plan.exams }, (_, i) => (
              <i key={i} style={{ "--i": i } as React.CSSProperties} />
            ))}
          </div>
          <p className={p.hint}>The first one is this week.</p>
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.covered} />
            </b>{" "}
            of {plan.toCover} skills
          </p>
          <div className={p.grid72} aria-hidden="true">
            {Array.from({ length: plan.toCover }, (_, i) => (
              <i
                key={i}
                data-on={i < plan.covered || undefined}
                style={{ "--i": i } as React.CSSProperties}
              />
            ))}
          </div>
          <p className={p.hint}>Your weakest come first.</p>
        </li>
      </ul>

      {plan.satDay && daysLeft !== null ? (
        <div className={p.sat}>
          <div className={p.leaf} aria-hidden="true">
            <span>{fmt(plan.satDay, { month: "short" })}</span>
            <b>{dateOf(plan.satDay).getDate()}</b>
          </div>
          <div className={p.satSaid}>
            <p className={s.label}>{W.satLabel}</p>
            <p className={p.satDate}>
              {fmt(plan.satDay, { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <p className={p.satLine}>
              You rest the day before. Then you walk in ready{goal ? ` for your ${goal}` : ""}.
            </p>
          </div>
          <p className={p.left}>
            <b>
              <Count to={daysLeft} />
            </b>
            <span>days to go</span>
          </p>
        </div>
      ) : null}

      <div className={p.head}>
        <button type="button" aria-label={W.before} disabled={at === 0} onClick={() => go(at - 1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M14.5 6.5L9 12l5.5 5.500" />
          </svg>
        </button>
        <p aria-live="polite">
          <b>
            Week {week.n} of {plan.weeks.length}
          </b>
          <span>
            {fmt(week.days[0].day, { month: "short", day: "numeric" })} to{" "}
            {fmt(week.days[week.days.length - 1].day, { month: "short", day: "numeric" })}
          </span>
        </p>
        <button
          type="button"
          aria-label={W.after}
          disabled={at === plan.weeks.length - 1}
          onClick={() => go(at + 1)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9.5 6.5L15 12l-5.5 5.500" />
          </svg>
        </button>
      </div>
      <ol className={p.rail} ref={rail} onScroll={onScroll}>
        {plan.weeks.map((w) => (
          <li key={w.n} aria-label={`Week ${w.n}`}>
            <ul className={p.week}>
              {w.days.map((d) => (
                <li key={d.day} data-kind={d.kind}>
                  <p className={p.when}>
                    <span>{fmt(d.day, { weekday: "short" })}</span>
                    <b>{dateOf(d.day).getDate()}</b>
                  </p>
                  <p className={p.what}>{dayTitle(d)}</p>
                  {d.minutes ? <p className={p.long}>{minutesText(d.minutes)}</p> : null}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <div className={p.acts}>
        <button type="button" className={s.quiet} onClick={save}>
          {W.calendar}
        </button>
        {saved ? (
          <p className={p.note} role="status">
            {W.saved}
          </p>
        ) : null}
      </div>
    </div>
  );
}

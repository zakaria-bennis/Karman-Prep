"use client";
// The study plan on the level check's result (founder, 2026-12-21), drawn from level-check-plan.ts.
//   - Four tiles say what the plan is, each with its own picture (PlanArt.tsx): the days they study
//     (seven rounded squares that are also the way to choose them: a press makes a day a rest day),
//     the time a day, the full-length exams, and how many of the 72 skills it reaches.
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
import art from "./plan-art.module.css";
import { ClockArt, DaySquares, HourSquares, WeekBars } from "./PlanArt";
import { SkillWindows } from "./SkillWindows";

export const PLAN_WORDS = {
  label: "Your study plan",
  calendar: "Add to my calendar",
  saved: "Saved. Open the file to add every day to your calendar.",
  before: "Week before",
  after: "Next week",
  satLabel: "Your SAT",
} as const;

const DAYS_KEY = "kp:plan-days";
const fmt = (day: string, how: Intl.DateTimeFormatOptions) =>
  dateOf(day).toLocaleDateString("en-US", how);

/** A number that counts up to its value once it is on screen; at once when motion is reduced. */
function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    last.current = shown;
  }, [shown]);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersStill() || !("IntersectionObserver" in window)) return setShown(to);
    let frame = 0;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const from = last.current; // a changed number moves from where it stood, not from zero
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / (from ? 400 : 900));
        setShown(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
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
  // the founder is choosing the study-time picture: ?time=clock|week shows the other two (not in production)
  const [timeArt, setTimeArt] = useState("hours");
  useEffect(() => {
    if (process.env.NODE_ENV !== "production")
      setTimeArt(new URLSearchParams(window.location.search).get("time") ?? "hours");
  }, []);
  const rail = useRef<HTMLOListElement>(null);
  // the pictures move once the tiles are on screen
  const tiles = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = tiles.current;
    if (!el || !("IntersectionObserver" in window)) return setSeen(true);
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        watch.disconnect();
      },
      { threshold: 0.25 }
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const aim = useRef<number | null>(null);
  const idle = useRef(0);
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
    setStudyDays((now) => {
      const next = now.includes(day)
        ? now.filter((d) => d !== day)
        : [...now, day].sort((x, y) => x - y);
      if (!next.length) return now; // one study day at least
      try {
        localStorage.setItem(DAYS_KEY, JSON.stringify(next));
      } catch {
        /* kept for this page only */
      }
      return next;
    });
  }
  // quick taps on an arrow add up: each one steps from the week being headed to, not the one in view
  function go(by: number) {
    const r = rail.current;
    if (!r) return;
    const to = Math.max(0, Math.min(plan.weeks.length - 1, (aim.current ?? at) + by));
    aim.current = to;
    const el = r.children[to] as HTMLElement | undefined;
    if (el)
      r.scrollTo({
        left: el.offsetLeft - r.offsetLeft,
        behavior: prefersStill() ? "auto" : "smooth",
      });
  }
  function onScroll() {
    const r = rail.current;
    if (!r) return;
    setAt(Math.max(0, Math.min(plan.weeks.length - 1, Math.round(r.scrollLeft / r.clientWidth))));
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => (aim.current = null), 160);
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

      <ul className={p.tiles} ref={tiles} data-seen={seen || undefined}>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.studyDays.length} />
            </b>{" "}
            days a week
          </p>
          <DaySquares days={studyDays} onToggle={toggle} />
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.average} />
            </b>{" "}
            minutes a day
          </p>
          {timeArt === "clock" ? (
            <ClockArt minutes={plan.average} />
          ) : timeArt === "week" ? (
            <WeekBars
              days={(plan.weeks[1] ?? plan.weeks[0]).days.map((d) => ({
                letter: fmt(d.day, { weekday: "narrow" }),
                minutes: d.minutes,
                exam: d.kind === "exam",
              }))}
            />
          ) : (
            <HourSquares minutes={plan.average} />
          )}
          <p className={p.hint}>
            {timeArt === "clock"
              ? "About an hour on each study day."
              : timeArt === "week"
                ? "A normal week in your plan."
                : "About one hour out of your 24."}
          </p>
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.exams} />
            </b>{" "}
            full-length {plan.exams === 1 ? "exam" : "exams"}
          </p>
          {/* the real quiz screen with a made-up question (scripts/dev: /dev/exam-panes) */}
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static picture; images are served unoptimized */}
          <img
            className={art.shot}
            src="/site/quiz-screen.webp"
            alt="A Karman exam question on screen"
            width={960}
            height={750}
            loading="lazy"
            decoding="async"
          />
          <p className={p.hint}>Timed like the real one. The first is this week.</p>
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={plan.covered} />
            </b>{" "}
            of {plan.toCover} skills
          </p>
          <SkillWindows covered={plan.covered} toCover={plan.toCover} />
          <p className={p.hint}>Each skill you reach opens a window.</p>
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
          </div>
          <p className={p.left}>
            <b className={p.sheen}>
              <Count to={daysLeft} />
            </b>
            <span>days to go</span>
          </p>
        </div>
      ) : null}

      <div className={p.head}>
        <button type="button" aria-label={W.before} disabled={at === 0} onClick={() => go(-1)}>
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
          onClick={() => go(1)}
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

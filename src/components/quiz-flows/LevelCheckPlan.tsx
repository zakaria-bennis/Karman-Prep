"use client";
// The study plan on the level check's result (founder, 2026-12-21), drawn from level-check-plan.ts.
//   - Four tiles say what the plan is, each with its own picture (PlanArt.tsx): the days they study
//     (seven rounded squares that are also the way to choose them: a press makes a day a rest day),
//     the time a day, the full-length exams, and how many of the 72 skills it reaches.
//   - The SAT has its own piece: the date as a calendar leaf, and the days left, counted.
//   - The weeks are stepped through with the arrows, one on screen at a time. A week is a list, as the portal lists
//     work (founder, 2026-12-21: no wall of text, no boxes round the days): each study day's date, then
//     a row for every piece of work on it with its picture, how long it takes, and Start. Rest days
//     are left out.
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
  type PlanDay,
} from "./level-check-plan";
import p from "./level-check-plan.module.css";
import art from "./plan-art.module.css";
import { DaySquares } from "./PlanArt";
import { SandClock } from "./SandClock";
import { SkillWindows } from "./SkillWindows";

export const PLAN_WORDS = {
  label: "Your study plan",
  calendar: "Add to my calendar",
  saved: "Saved. Open the file to add every day to your calendar.",
  before: "Week before",
  after: "Next week",
  satLabel: "Your SAT",
} as const;

/** One piece of work on a day: what the portal's list shows for it. */
interface Piece {
  key: string;
  sort: "skill" | "exam" | "review" | "sat";
  name: string;
  minutes: number;
  href: string | null;
}
function pieces(d: PlanDay): Piece[] {
  if (d.kind === "practice") {
    const each = Math.max(5, Math.round(d.minutes / Math.max(1, d.skills.length) / 5) * 5);
    return d.skills.map((k) => ({
      key: k.id,
      sort: "skill",
      name: k.name,
      minutes: each,
      href: `/dashboard/student?page=library&skill=${encodeURIComponent(k.id)}`,
    }));
  }
  const sort = d.kind === "exam" ? "exam" : d.kind === "sat" ? "sat" : "review";
  return [
    {
      key: d.kind,
      sort,
      name: dayTitle(d),
      minutes: d.minutes,
      href: d.kind === "exam" ? "/learn/tests" : null,
    },
  ];
}

/** The small picture of a piece of work, drawn as the portal's Homework list draws them. */
function PieceIcon({ sort }: { sort: Piece["sort"] }) {
  return (
    <svg className={p.icon} viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
      {sort === "skill" && (
        <>
          <rect x="4" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="4" y="15.500" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="15.500" width="8.500" height="8.500" rx="2.500" />
        </>
      )}
      {sort === "exam" && (
        <>
          <circle cx="14" cy="16" r="9" />
          <path d="M11 3.500h6M14 3.500V7M14 16V10.500" />
        </>
      )}
      {sort === "review" && (
        <>
          <rect x="8" y="4" width="14" height="18" rx="3" transform="rotate(10 15 13)" />
          <rect x="5" y="6" width="14" height="18" rx="3" data-fill />
          <path d="M9 12h6M9 16h4" />
        </>
      )}
      {sort === "sat" && (
        <path
          d="M14 3.500l3.200 6.600 7.300 1-5.300 5.100 1.300 7.200L14 20l-6.500 3.400 1.300-7.200-5.300-5.100 7.300-1z"
          data-fill
        />
      )}
    </svg>
  );
}

const SKILL_COUNT = 72;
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
  onDays,
}: {
  known: readonly KnownSkill[];
  satDate: string | null;
  hours: number | null;
  goal: number | null;
  /** Told the plan's size whenever it changes, for the offer under it. */
  onPlan?: (size: { days: number; exams: number }) => void;
  /** Told the days they study, at first and after each change, so they can be kept with the account. */
  onDays?: (days: number[]) => void;
}) {
  const W = PLAN_WORDS;
  const [studyDays, setStudyDays] = useState<number[]>(() => defaultStudyDays(hours));
  const [at, setAt] = useState(0);
  const [saved, setSaved] = useState(false);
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
  const daysKey = plan.studyDays.join(",");
  useEffect(() => {
    onDays?.(daysKey.split(",").map(Number));
  }, [onDays, daysKey]);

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
  const go = (by: number) => setAt((now) => Math.max(0, Math.min(plan.weeks.length - 1, now + by)));
  function save() {
    const file = new Blob([planIcs(plan, window.location.origin)], { type: "text/calendar" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "karman-study-plan.ics";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    setSaved(true);
  }

  // a skill is proven when every level check question on it was right (founder, 2026-12-21: what
  // they start with, not what the plan will reach)
  const proven = known.filter((k) => (k.total ?? 0) > 0 && k.right === k.total).length;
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
          <SandClock />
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
            width={1280}
            height={800}
            loading="lazy"
            decoding="async"
          />
        </li>
        <li>
          <p className={p.num}>
            <b>
              <Count to={proven} />
            </b>{" "}
            of {SKILL_COUNT} skills proven
          </p>
          <SkillWindows open={proven} />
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
      <ul className={p.week} key={week.n} aria-label={`Week ${week.n}`}>
        {week.days
          .filter((d) => d.kind !== "rest")
          .map((d) => (
            <li key={d.day} data-kind={d.kind}>
              <p className={p.when}>
                <span>{fmt(d.day, { weekday: "short" })}</span>
                <b>{dateOf(d.day).getDate()}</b>
              </p>
              <ul className={p.works}>
                {pieces(d).map((piece) => (
                  <li key={piece.key} className={p.work} data-sort={piece.sort}>
                    <PieceIcon sort={piece.sort} />
                    <span className={p.what}>
                      <b>{piece.name}</b>
                      {piece.minutes ? <small>{minutesText(piece.minutes)}</small> : null}
                    </span>
                    {piece.href ? (
                      <a className={p.start} href={piece.href} aria-label={`Start ${piece.name}`}>
                        Start
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
      </ul>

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

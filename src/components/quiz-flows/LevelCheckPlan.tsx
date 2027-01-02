"use client";
// The study plan on the level check's result (founder, 2026-12-21), drawn from level-check-plan.ts.
//   - Four tiles say what the plan is, each with its own picture (PlanArt.tsx): the days they study
//     (seven rounded squares that are also the way to choose them: a press makes a day a rest day),
//     the time a day, the full-length exams, and how many of the skills it reaches.
//   - The SAT has its own piece: the date as a calendar leaf, and the days left, counted.
//   - The weeks are a row of day cards on a carousel (founder, 2026-12-22: "like a schedule rather
//     than a list", then "in a card format", no Start buttons, no date range): a card for every
//     day, rest days too, with its weekday and date on top and its work under it. About three are
//     on screen and the next fades at the edge; a swipe or the arrows slide on through the days,
//     and the heading says which week it is.
//   - A free student sees the first two weeks; the last card says what the rest of the plan holds and
//     opens the trial (founder, 2026-12-22: "it should end at 2 weeks, and if they want to see more,
//     they can pay for it as they scroll").
//   - Every piece of work has the time it really takes (lib/study-plan/minutes.ts).
// Squares are rounded squares, as on the portal's calendar (founder, 2026-12-21: no circles).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "@/components/learn/exam/exam.module.css";
import e from "@/components/learn/exam/ending.module.css";
import { onStill, prefersStill } from "@/lib/painting/motion";
import {
  FREE_WEEKS,
  afterFree,
  buildPlan,
  dateOf,
  dayTitle,
  defaultStudyDays,
  minutesText,
  planIcs,
  type KnownSkill,
  type PlanDay,
} from "@/lib/study-plan/level-check-plan";
import type { Classes } from "@/lib/study-plan/classes";
import { Steady } from "@/components/learn/Steady";
import { Go } from "./FlowStage";
import p from "./level-check-plan.module.css";
import art from "./plan-art.module.css";
import { DaySquares } from "./PlanArt";
import { SandClock } from "./SandClock";
import { SkillWindows } from "./SkillWindows";
import { SKILLS72 } from "@/lib/skills/ids72";

export const PLAN_WORDS = {
  label: "Your study plan",
  calendar: "Add to my calendar",
  saved: "Saved. Open the file to add every day to your calendar.",
  before: "Earlier days",
  after: "Later days",
  rest: "Rest",
  satLabel: "Your SAT",
  work: {
    daily: "Daily 10",
    challenge: "Challenge",
    lesson: "Lesson",
    set: "Practice set",
    review: "Review your mistakes",
    exam: "Full-length exam",
  },
  /** The end of what a free student sees. */
  more: {
    from: "From",
    weeks: "more weeks",
    exams: "full-length exams",
    exam: "full-length exam",
    skills: "new skills",
  },
} as const;

/** One piece of work on a day: what the portal's list shows for it. */
interface Piece {
  key: string;
  sort: "daily" | "skill" | "exam" | "review" | "sat";
  name: string;
  /** What to do on it, for a skill: its lesson or a practice set. */
  how?: string;
  minutes: number;
}
function pieces(d: PlanDay): Piece[] {
  if (d.kind === "sat") return [{ key: "sat", sort: "sat", name: dayTitle(d), minutes: 0 }];
  return d.work.map(({ type, skill, minutes }) => ({
    key: skill ? `${type}-${skill.id}` : type,
    sort: skill ? "skill" : type === "exam" || type === "review" ? type : "daily",
    name: skill?.name ?? PLAN_WORDS.work[type],
    ...(skill ? { how: PLAN_WORDS.work[type] } : {}),
    minutes,
  }));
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
      {sort === "daily" && (
        <>
          <rect x="4" y="4" width="20" height="20" rx="6" data-fill />
          <path d="M9.500 14.500l3 3 6-6.500" />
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

const SKILL_COUNT = SKILLS72.length;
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
    const off = onStill(() => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      setShown(to);
    });
    return () => {
      off();
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [to]);
  return (
    <Steady widest={Math.max(to, shown)}>
      <span ref={ref}>{shown}</span>
    </Steady>
  );
}

export function LevelCheckPlan({
  known,
  satDate,
  hours,
  days: chosen = null,
  classes = null,
  goal,
  onPlan,
  onDays,
  onMore,
  more,
}: {
  known: readonly KnownSkill[];
  satDate: string | null;
  hours: number | null;
  /** The days they study, as kept with the account. */
  days?: number[] | null;
  /** Their math and English classes, from sign-up. */
  classes?: Classes | null;
  goal: number | null;
  /** Told the plan's size whenever it changes, for the offer under it. */
  onPlan?: (size: { days: number; exams: number }) => void;
  /** Told the days they study, at first and after each change, so they can be kept with the account. */
  onDays?: (days: number[]) => void;
  /** Given for a free student: the schedule ends after two weeks, and its last card opens this. */
  onMore?: () => void;
  /** That card's button. */
  more?: string;
}) {
  const W = PLAN_WORDS;
  const [studyDays, setStudyDays] = useState<number[]>(() => chosen ?? defaultStudyDays(hours));
  const rail = useRef<HTMLUListElement>(null);
  const [view, setView] = useState({ week: 1, start: true, end: false, tall: 0 });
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
  // the days they chose before, in this browser, when the account keeps none
  useEffect(() => {
    if (chosen) return;
    try {
      const kept = JSON.parse(localStorage.getItem(DAYS_KEY) ?? "null") as number[] | null;
      if (Array.isArray(kept) && kept.length) setStudyDays(kept);
    } catch {
      /* storage blocked: the default days */
    }
  }, [chosen]);
  const plan = useMemo(
    () => buildPlan({ known, today: new Date(), satDate, hours, studyDays, classes }),
    [known, satDate, hours, studyDays, classes]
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
  // every day a student may see in one row; the heading follows the first day on screen
  const rest = useMemo(() => afterFree(plan), [plan]);
  const ends = !!onMore && rest.weeks > 0;
  const shown = useMemo(
    () => (ends ? plan.weeks.slice(0, FREE_WEEKS) : plan.weeks),
    [ends, plan.weeks]
  );
  const days = useMemo(() => shown.flatMap((w) => w.days.map((d) => ({ d, week: w.n }))), [shown]);
  const step = () => {
    const el = rail.current;
    const [one, two] = [el?.children[0], el?.children[1]] as (HTMLElement | undefined)[];
    // a card and the gap after it
    return el && one ? { el, wide: two ? two.offsetLeft - one.offsetLeft : one.offsetWidth } : null;
  };
  const read = useCallback(() => {
    const now = step();
    if (!now || now.wide === 0) return;
    const { el, wide } = now;
    // the week named is the one most of the days on screen belong to: the second day's
    const first = Math.round(el.scrollLeft / wide);
    const next = {
      week: days[Math.min(days.length - 1, first + 1)]?.week ?? 1,
      start: el.scrollLeft < 4,
      end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4,
      // as tall as the days on screen need, not as the fullest day of the whole plan
      tall: 0,
    };
    const last = Math.min(el.children.length - 1, first + Math.ceil(el.clientWidth / wide));
    for (let i = Math.max(0, first); i <= last; i += 1) {
      const col = el.children[i] as HTMLElement;
      const foot = col.lastElementChild as HTMLElement | null;
      if (foot) next.tall = Math.max(next.tall, foot.offsetTop - col.offsetTop + foot.offsetHeight);
    }
    setView((was) =>
      was.week === next.week &&
      was.start === next.start &&
      was.end === next.end &&
      was.tall === next.tall
        ? was
        : next
    );
  }, [days]);
  useEffect(() => {
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [read]);
  function go(by: number) {
    const now = step();
    if (!now) return;
    const whole = Math.max(1, Math.floor(now.el.clientWidth / now.wide));
    now.el.scrollBy({ left: by * whole * now.wide, behavior: prefersStill() ? "auto" : "smooth" });
  }
  function save() {
    const file = new Blob([planIcs(shown, window.location.origin)], { type: "text/calendar" });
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
        <button type="button" aria-label={W.before} disabled={view.start} onClick={() => go(-1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M14.5 6.5L9 12l5.5 5.500" />
          </svg>
        </button>
        <p aria-live="polite">
          <b>
            Week {view.week} of {plan.weeks.length}
          </b>
        </p>
        <button type="button" aria-label={W.after} disabled={view.end} onClick={() => go(1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9.5 6.5L15 12l-5.5 5.500" />
          </svg>
        </button>
      </div>
      <ul
        className={p.rail}
        ref={rail}
        onScroll={read}
        tabIndex={0}
        aria-label="Your schedule, day by day"
        data-end={view.end || undefined}
        style={view.tall ? { height: view.tall + 20 } : undefined}
      >
        {days.map(({ d }) => (
          <li key={d.day} data-kind={d.kind}>
            <p className={p.when}>
              <span>{fmt(d.day, { weekday: "short" })}</span>
              <b>{dateOf(d.day).getDate()}</b>
            </p>
            {d.kind === "rest" ? (
              <p className={p.rest}>{W.rest}</p>
            ) : (
              <ul className={p.works}>
                {pieces(d).map((piece) => (
                  <li key={piece.key} className={p.work} data-sort={piece.sort}>
                    <PieceIcon sort={piece.sort} />
                    <span className={p.what}>
                      <b>{piece.name}</b>
                      {piece.minutes ? (
                        <small>
                          {piece.how ? `${piece.how}, ` : ""}
                          {minutesText(piece.minutes)}
                        </small>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {ends ? (
          <li data-kind="more">
            <p className={p.when}>
              <span>
                {W.more.from}{" "}
                {fmt(plan.weeks[FREE_WEEKS].days[0].day, { month: "short", day: "numeric" })}
              </span>
              <b>
                {rest.weeks} {W.more.weeks}
              </b>
            </p>
            <div className={p.beyond}>
              <p>
                <b>{rest.exams}</b> {rest.exams === 1 ? W.more.exam : W.more.exams}
              </p>
              <p>
                <b>{rest.skills}</b> {W.more.skills}
              </p>
              <Go onClick={onMore}>{more}</Go>
            </div>
          </li>
        ) : null}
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

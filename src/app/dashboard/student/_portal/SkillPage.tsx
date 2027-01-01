"use client";

// One skill's page, and the start of its skill set. Opening a skill slides this in over the Library
// (page.tsx). The founder's layout, kept (2026-11-20): the lesson at the left
// (SkillLesson.tsx, done in its own player), and everything else at the right, made livelier:
//   where they stand: the skill's card in each of its four metals, theirs lit, and what earns the next one
//   their last set on this skill, one dot an answer, and the coins a set can earn
//   when it is due, if it was set as homework (the date only, not who set it)
//   Start; then, small, Endless mode, Time trial and Review mistakes
// While the student's school class practices the skill together (classPractice.ts) the page is for that alone
// (founder, 2026-12-30): the time left, the film, the lesson and the strategy to go to, and one Start.
// One button on the page is the main one: the lesson's until it is done or the skill has moved, then Start.
// What moves a skill up is said under its cards (founder, 2026-12-23). No timer, difficulty or
// calculator switch: skill sets are untimed, their difficulty adjusts itself, and the calculator is
// always there. A signed-in student plays for real over this page (play/PlayLayer.tsx): Start is
// eight questions on this one of the skills, Time trial and Review mistakes too; the design page
// plays eight made-up questions.
import kit from "@/components/portal-kit/kit.module.css";
import gsap from "gsap";
import { useLayoutEffect, useRef, useState } from "react";
import { Coin } from "@/components/portal/Coin";
import { prefersStill } from "@/lib/painting/motion";
import { setPaysUpTo } from "@/lib/coins/earn";
import { clampLevel72, standingOf } from "@/lib/play/mastery";
import { SKILLS72 } from "@/lib/skills/ids72";
import { isOnSkill } from "@/lib/skills/named-in";
import { nextMetal } from "./cards/card";
import { CardPic } from "./cards/CardPic";
import { CIRCLES } from "./play/demo-questions";
import { LEVELS } from "./skills72";
import { usePlay } from "./play/usePlay";
import { requestOf } from "./play/requestOf";
import { useWarm } from "./play/warm";
import lib from "./library.module.css";
import { Icon, Tile } from "./practice";
import { askForSets, useSetWord } from "./useSetWord";
import practice from "./practice.module.css";
import { LessonFilm } from "./lesson/LessonFilm";
import { useSkillFilm } from "./lesson/useSkillFilm";
import { SkillLesson } from "./SkillLesson";
import { useLessons } from "./lesson/lessonStore";
import { lookAgain, useClassPractice } from "./classPractice";
import { PracticeClock } from "./PracticeClock";
import { useJustRight } from "./justDone";
import { lastSetOn } from "./mistakeLogData";
import { usePortalData, useSittingsSoon, useToday } from "./portalData";
import { addDays } from "@/lib/dates/calendar-days";
import { ledgerOf, stillMissed } from "@/lib/portal/still-missed";
import styles from "./skill.module.css";
import skeleton from "./tabSkeleton.module.css";

export interface OpenSkill {
  name: string;
  level: number;
  tried?: boolean;
  atRisk?: boolean;
  domain: string;
  /** What the skill tests, in a line. */
  tests?: string;
  /** How many questions the Library holds for it. */
  questions?: number;
}

/** The design page's stand-ins: the last set, the coins, the due date. A signed-in student's own
 *  come from `useSkillFacts`; "Up to" is the most the next set can pay (setPaysUpTo). A skill's first try is left
 *  out: what it still pays is worked out as a round ends (play/server/first-tries.ts), not on this page. */
const LAST = [1, 1, 0, 1, 1, 1, 0, 1];
const LAST_WHEN = "2 days ago";
const DUE = "Thursday";
const TO_REVIEW = 3;

function Trail({ skill: { name: skill, ...stand } }: { skill: OpenSkill }) {
  const { level } = stand;
  return (
    <ol className={styles.trail} aria-label={`Your level: ${standingOf(stand)}`}>
      {LEVELS.map(
        (name, i) =>
          i > 0 && (
            <li
              key={name}
              data-stop
              data-past={i < level || undefined}
              data-here={i === level || undefined}
              data-ahead={i > level || undefined}
            >
              <span className={styles.stop}>
                <CardPic skill={skill} level={i} atRisk={i === level && stand.atRisk} eager />
              </span>
              <small>{name}</small>
            </li>
          )
      )}
    </ol>
  );
}

/** The last set on this skill, the homework due on it and the misses to review, for a signed-in
 *  student; the stand-ins on the design page. */
function useSkillFacts(name: string) {
  const real = usePortalData();
  const today = useToday();
  // the student's past sittings follow the first screen (portalData.tsx)
  const soon = useSittingsSoon();
  const right = useJustRight();
  if (!real)
    return {
      waiting: false,
      failed: false,
      last: LAST,
      lastWhen: LAST_WHEN,
      due: DUE as string | null,
      ...reviewOf({ left: TO_REVIEW, fixed: 0 }),
    };
  const failed = soon === "failed";
  const sittings = failed ? [] : (soon?.sittings ?? []);
  const mistakes = failed ? undefined : soon?.mistakes;
  const half = real.begun?.[`set:${SKILLS72.find((s) => s.name === name)?.id}`]?.answered;
  const mine = lastSetOn(name, sittings, half);
  const work = real.homework?.work.find(
    (w) => w.state !== "done" && w.from >= 0 && isOnSkill(w.name, name)
  );
  return {
    waiting: soon === null,
    failed,
    last: (mine?.asked ?? []).map((q) => (q.right ? 1 : 0)),
    lastWhen: mine ? daysAgo(real.student.days - mine.day) : "",
    due: work ? dueWord(work.from, today) : null,
    ...reviewOf(
      mistakes
        ? countOf(ledgerOf(mistakes, (m) => m.skill === name, right))
        : stillMissed(sittings, name, right)
    ),
    // not read is not none: the set itself is asked for again at the press
    ...(failed ? { toReview: null, reviewSays: "Didn't load" } : {}),
  };
}
const countOf = ({ left, fixed }: { left: string[]; fixed: number }) => ({
  left: left.length,
  fixed,
});
/** How many mistakes are left to put right, and how the button says it. */
const reviewOf = ({ left, fixed }: { left: number; fixed: number }) => ({
  toReview: left,
  reviewSays: left === 0 && fixed > 0 ? "All fixed" : `${left} to review`,
});
const daysAgo = (n: number) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);
/** When homework is due, `from` days after the student's today (useToday): the weekday is
 *  stepped on the calendar, never from this browser's clock or by 24-hour steps. */
const dueWord = (from: number, today: Date) =>
  from === 0
    ? "today"
    : from === 1
      ? "tomorrow"
      : addDays(today, from).toLocaleDateString("en-US", { weekday: "long" });

export default function SkillPage({
  skill,
  drawn = false,
}: {
  skill: OpenSkill;
  /** The server drew it: it is on the screen already, so it does not come in again. */
  drawn?: boolean;
}) {
  const page = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const level = clampLevel72(skill.level);
  const data = usePortalData();
  const real = data !== null;
  const {
    waiting,
    failed,
    last: LAST,
    lastWhen: LAST_WHEN,
    due: DUE,
    toReview: TO_REVIEW,
    reviewSays,
  } = useSkillFacts(skill.name);
  const pays = setPaysUpTo(level, usePortalData()?.rewards?.multiplier?.now ?? 1);
  const skillId = SKILLS72.find((s) => s.name === skill.name)?.id ?? null;
  const inClass = useClassPractice(skillId);
  const { layer, play } = usePlay(undefined, (finished) => finished && lookAgain());
  // one main button on the page: the lesson, until it is done or the skill has moved
  const lessons = useLessons().all;
  const learned =
    !!inClass || level > 0 || !!skill.tried || !skillId || lessons[skillId]?.done === true;
  // a skill's film comes first, and the lesson under it (founder, 2026-12-25). Until it is seen, playing it
  // is the main thing to do; a plan without films keeps the lesson as that
  const film = useSkillFilm(skillId);
  const [seen, setSeen] = useState<string | null>(null);
  // (Free has none: known before the server's answer, so the main button never moves)
  const shut = film?.open ? film.open.watch === null : data?.planId === "free";
  const filmLeads = !learned && !!film && !shut && seen !== skillId;
  const go = useSetWord()(skill.name);
  // the set this page is for is ready before Start
  useWarm(
    real && skillId && !inClass && !go.out ? [{ kind: "set", skillId, skill: skill.name }] : null
  );
  const start = (from: Element | null) =>
    go.out && !inClass
      ? askForSets()
      : inClass
        ? play({ kind: "review", classWork: inClass.id, skillId: inClass.skillId }, from)
        : real && skillId
          ? play({ kind: "set", skillId, skill: skill.name }, from)
          : play({ kind: "demo", title: skill.name, questions: CIRCLES }, from);
  const other = (icon: "endless" | "trial" | "review", from: Element) => {
    if (icon !== "review")
      return play(requestOf(icon, { kind: "skill", name: skill.name }, real), from);
    if (real && skillId) return play({ kind: "review", skillId }, from);
    play({ kind: "demo", title: `${skill.name}: review`, questions: CIRCLES.slice(0, 3) }, from);
  };
  // the right side comes in piece by piece: the stops along the trail one after
  // another, the last set's dots, then Start
  useLayoutEffect(() => {
    const el = page.current;
    if (!el || drawn || prefersStill()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-rise]",
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.5,
          ease: "power3.out",
          stagger: 0.06,
        }
      );
      gsap.fromTo(
        "[data-stop]",
        { y: 6, scale: 0.96, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.22,
          ease: "back.out(2.2)",
          stagger: 0.09,
          delay: 0.2,
        }
      );
      gsap.fromTo(
        "[data-dot]",
        { scale: 0.96, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.22,
          ease: "back.out(3)",
          stagger: 0.04,
          delay: 0.55,
        }
      );
    }, el);
    return () => ctx.revert();
    // once for each skill: `drawn` ends the moment the page is alive, and nothing rises then
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skill.name]);

  return (
    <div
      ref={page}
      className={`${lib.library} ${styles.page}`}
      data-film={!!film || undefined}
      data-practice={!!inClass || undefined}
    >
      {/* where the student stands, and the one thing to do */}
      <section className={`${lib.glass} ${styles.level}`}>
        {inClass ? (
          <PracticeClock ends={inClass.ends} className={`${styles.due} ${styles.clock}`} />
        ) : (
          DUE && (
            <p className={styles.due} data-rise>
              <Icon name="clock" size={14} />
              Due {DUE}
            </p>
          )
        )}

        <div className={styles.stand}>
          <Trail skill={{ ...skill, level }} />
          <p>
            {level === 0 && `${standingOf({ level, tried: skill.tried })}. `}
            {skill.atRisk && level > 1 && <b>At risk. </b>}
            {nextMetal(level, skill.atRisk)}
          </p>
        </div>

        <div className={styles.facts} data-rise>
          <div className={styles.last}>
            <small>Last set</small>
            {waiting ? (
              <b aria-busy="true">
                <i className={skeleton.bar} style={{ width: 96, height: 16 }} />
              </b>
            ) : failed ? (
              <b>Didn&rsquo;t load</b>
            ) : LAST.length === 0 ? (
              <b>None yet</b>
            ) : (
              <>
                <span
                  className={styles.dots}
                  role="img"
                  aria-label={`${LAST.filter(Boolean).length} of ${LAST.length}`}
                >
                  {LAST.map((right, i) => (
                    <i key={i} data-dot data-right={right === 1 || undefined} />
                  ))}
                </span>
                <b>
                  {LAST.filter(Boolean).length} of {LAST.length} <span>{LAST_WHEN}</span>
                </b>
              </>
            )}
          </div>
          <div className={styles.coins}>
            <small>Up to</small>
            <b>
              <Coin size={22} />
              {pays}
              <span className="sr-only"> coins</span>
            </b>
          </div>
        </div>

        <button
          type="button"
          className={`${learned ? `${kit.go} ${kit.start}` : kit.quiet} ${styles.start}`}
          data-rise
          ref={startRef}
          disabled={inClass?.done}
          onClick={() => start(startRef.current)}
        >
          <span>
            {inClass
              ? inClass.done
                ? "Done"
                : "Start"
              : go.word === "Start"
                ? "Start skill set"
                : go.word}
          </span>
          {!inClass?.done && <Icon name="go" size={20} />}
        </button>
      </section>

      {/* the lesson, with the strategy quiz at its end */}
      <section
        className={`${lib.glass} ${styles.lesson}`}
        data-lead={!learned || !!film || undefined}
      >
        {film && (
          <LessonFilm
            key={skillId}
            film={film}
            name={skill.name}
            main={filmLeads}
            onSeen={() => setSeen(skillId)}
          />
        )}
        {skillId && (
          <SkillLesson
            id={skillId}
            name={skill.name}
            lead={!learned && !filmLeads}
            underFilm={!!film}
            practicing={!!inClass}
          />
        )}
      </section>

      {/* other ways to practice this one skill */}
      {!inClass && (
        <section className={`${lib.glass} ${styles.more}`}>
          {(
            [
              ["endless", "Endless mode", null],
              ["trial", "Time trial", null],
              ["review", "Review mistakes", reviewSays],
            ] as const
          ).map(([icon, name, note]) => (
            <button
              key={name}
              type="button"
              className={`${practice.mode} ${styles.row}`}
              disabled={icon === "review" && real && TO_REVIEW === 0}
              onClick={(e) => other(icon, e.currentTarget)}
            >
              {icon === "review" ? (
                <span className={`${practice.tile} ${styles.reviewTile}`}>
                  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                    <path d="M6 6.500v4h4" />
                    <path d="M6.400 10.500A7 7 0 1 1 6 14" />
                    <path d="M12 8.500V12l2.500 1.500" />
                  </svg>
                </span>
              ) : (
                <Tile name={icon} />
              )}
              <b>
                {name}
                {note && (
                  <small>
                    {waiting && icon === "review" ? (
                      <span className={skeleton.bar} style={{ width: 64, height: 12 }} />
                    ) : (
                      note
                    )}
                  </small>
                )}
              </b>
              <svg
                className={styles.chev}
                viewBox="0 0 24 24"
                width="20"
                height="20"
                aria-hidden="true"
              >
                <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
              </svg>
            </button>
          ))}
        </section>
      )}
      {layer}
    </div>
  );
}

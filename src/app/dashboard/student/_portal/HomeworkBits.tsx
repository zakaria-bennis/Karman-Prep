"use client";

// The small drawn pieces of Homework: the picture that says what sort of work a piece is, the
// picture of a Math domain, the sign of a piece's state, a piece of work itself, and the exam's
// banner. Everything is drawn here in code and moved with GSAP (homeworkMotion.ts).
import kit from "@/components/portal-kit/kit.module.css";
import type { ExamOpens } from "@/lib/portal/exam-hold";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import { ACCESSORIES, Dressed, type Outfit } from "./accessories";
import { useEquipped } from "./equipped";
import { KINDS, SORTS, type Work } from "./homeworkData";
import { calm, stir, useClock } from "./homeworkMotion";
import { SCENES, sceneOf, type ExamSceneEntry } from "./exam-scenes/scenes";
import { BIG, LeadStart, TIME } from "./LeadStart";
import { DAILY_MINUTES } from "@/lib/study-plan/minutes";
import { Clock, SceneBanner } from "./SceneBanner";
import banner from "./sceneBanner.module.css";
import { StartArrow } from "./StartArrow";
import { SortIcon } from "./SortIcon";
import { begunWords } from "./todayWords";
import { ExamDue, ExamOpens as OpensOn, ExamRuns } from "./TodayParts";
import styles from "./homework.module.css";
import { askUpgrade } from "./upgradeStore";
import { usePortalData } from "./portalData";
import type { Begun } from "@/lib/portal/begun";
import type { RealWork } from "@/lib/portal/homework";
import { openTrialOffer } from "./trial/offerStore";
import { FULL_LENGTH_TESTS } from "@/lib/student/quiz-routes";
import { examPath, formOfShown } from "@/lib/exams/placement";
import { about } from "@/lib/study-plan/summary";
import { useStill } from "@/lib/painting/useStill";
import { useOwnClock } from "@/components/portal/FirstDraw";
import { useLockedWord } from "./lockedWord";

/** A piece of work: tinted glass on the pane, the sort's picture, its name and how much, and a
 *  Start button. Started and left, it stays where it was and says how far they got. It leaves the list
 *  only once it is done (Homework.tsx, `settle`). The week's small pieces have no button. */
export function Item({
  work,
  small = false,
  quiet = false,
  out = false,
  begun,
  midway = false,
  onStart,
}: {
  work: Work;
  small?: boolean;
  /** Something else comes first today: its Start is the plain button. */
  quiet?: boolean;
  /** It asks questions and Free's are used up: Upgrade in place of Start. */
  out?: boolean;
  /** Started and left: how far they got. */
  begun?: Begun;
  /** Started and left, with nothing to count (a lesson). */
  midway?: boolean;
  onStart?: (id: string) => void;
}) {
  // a signed-in student's piece with nowhere to go yet (scheduled by the tutor, not unlocked) waits:
  // no Start, so it can never be played through as if it were done (PR 309 review)
  const portal = usePortalData();
  const real = portal !== null;
  // one in a school's class is sold nothing, so the button says what it is (lockedWord.ts)
  const inSchool = portal?.inSchool === true;
  const task = work.task;
  // a day still to come on the study plan is a forecast: nothing to press yet
  const planned = task && !onStart;
  const here =
    work.review ||
    work.mistakes ||
    work.classWork ||
    work.opens ||
    (work as Partial<RealWork>).href;
  const waits = real && !here && (!task || planned);
  const open = (work.state === "todo" || work.state === "missing") && !waits;
  const done = work.state === "done";
  // what could not be opened was not missed: no mark of blame
  const sign = waits && work.state === "missing" ? "todo" : work.state;
  const state = { todo: "", done: "Done", missing: "Missing", closed: "Closed" }[sign];
  return (
    <li data-in>
      <div
        className={styles.work}
        data-kind={work.kind}
        data-state={sign}
        data-small={small || undefined}
        data-work={work.id}
        onPointerEnter={(e) => e.pointerType === "mouse" && stir(e.currentTarget)}
      >
        <SortIcon sort={work.sort} />
        <span>
          <b>{work.name}</b>
          {!small && <small>{begun ? begunWords(work.much, begun) : work.much}</small>}
          <span className={styles.said}>
            {SORTS[work.sort]}, {KINDS[work.kind]}
            {state && `, ${state}`}
          </span>
        </span>
        {/* its state is a sign, not a word: a check for done, a mark for missed, a lock for closed.
            A piece still to do carries a check that is drawn when it is finished. */}
        <svg
          className={styles.sign}
          fill="none"
          stroke="currentColor"
          data-sign={sign}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          {/* in the day's list a finished piece says Review and needs no check beside it; in the
              week's small pieces, which have no button, the check is how it says it is done */}
          {(sign === "todo" || (sign === "done" && small)) && (
            <path
              d="M5.500 12.500l4.200 4.200L18.500 8"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={sign === "todo" ? 1 : 0}
              data-check
            />
          )}
          {sign === "missing" && (
            <>
              <circle cx="12" cy="12" r="10" data-disc />
              <path d="M12 6.500v7M12 17.200v.300" />
            </>
          )}
          {work.state === "closed" && (
            <>
              <rect x="6" y="11" width="12" height="9" rx="2.500" />
              <path d="M8.500 11V8.500a3.500 3.500 0 0 1 7 0V11" />
            </>
          )}
        </svg>
        {/* a lock alone did not say why: a plan's task moved on to the next day, a class's ran out of time */}
        {work.state === "closed" && !small && (
          <span className={styles.waits}>{task ? "Carried over" : "Closed"}</span>
        )}
        {waits && !small && work.state !== "done" && work.state !== "closed" && (
          <span className={styles.waits}>{planned ? "Coming up" : "Not open yet"}</span>
        )}
        {/* on Free, after the plan's first days: the trial opens the rest, and a school's student reads why */}
        {open && !small && task?.locked && (
          <button
            type="button"
            className={`${kit.quiet} ${styles.begin}`}
            aria-label={inSchool ? `${work.name} is locked` : `Unlock ${work.name}`}
            onClick={() => openTrialOffer("lock")}
          >
            {inSchool ? "Locked" : "Unlock"}
          </button>
        )}
        {open && !small && out && !task?.locked && <OutOfQuestions name={work.name} />}
        {open && !small && onStart && !out && !task?.locked && (
          <button
            type="button"
            className={quiet ? kit.quiet : `${kit.go} ${kit.start}`}
            aria-label={`${begun || midway ? "Keep going with" : "Start"} ${work.name}`}
            onClick={(e) => {
              const piece = e.currentTarget.closest("[data-kind]");
              if (piece) stir(piece);
              onStart(work.id);
            }}
          >
            {begun || midway ? "Keep going" : "Start"}
            {!quiet && <StartArrow />}
          </button>
        )}
        {/* a finished piece can be gone over again: its mistakes are looked at from here */}
        {done && !small && work.href && (
          <button
            type="button"
            className={`${kit.quiet} ${styles.begin}`}
            aria-label={`Review ${work.name}`}
            onClick={() => {
              if (work.href) window.location.assign(work.href);
            }}
          >
            Review
          </button>
        )}
      </div>
    </li>
  );
}

/** Free's questions are used up: the same sheet the Library opens (practice.tsx). */
function OutOfQuestions({ name }: { name: string }) {
  const word = useLockedWord();
  return (
    <button
      type="button"
      className={`${kit.quiet} ${styles.begin}`}
      aria-label={`${word} for ${name}`}
      onClick={() => askUpgrade("questions")}
    >
      {word}
    </button>
  );
}

/** Today's Daily 10, when it is not yet done: a card of its own at the head of the day, glowing
 *  orange like hot metal, with embers rising through it (his reference: the Nuclear Fallout finish
 *  in Call of Duty: Mobile), ten dots that light in a wave, and Start on it. Left half way, the dots
 *  already answered stay lit and it says how many. */
export function DailyTen({
  onStart,
  begun,
  out = false,
  big = false,
}: {
  onStart: () => void;
  /** Free's questions are used up: it rests, with Upgrade in place of Start. */
  out?: boolean;
  begun?: Begun;
  /** It is the first thing left today: the big card, with the one bright Start (LeadStart.tsx). */
  big?: boolean;
}) {
  const still = useStill();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || out || still) return;
    // ten dots light in a wave, one after another, once, and rest
    const wave = gsap.to(ref.current.querySelectorAll("[data-dot]:not([data-lit])"), {
      keyframes: [
        { y: -6, scale: 1.25, opacity: 1, duration: 0.3, ease: "power2.out" },
        { y: 0, scale: 1, opacity: 0.55, duration: 0.5, ease: "bounce.out" },
      ],
      stagger: { each: 0.09 },
    });
    // embers drift up through the card and wink out, each on a path of its own. The browser moves them by itself:
    // moved from here on every picture, they had it restyle the page each time (2026-12-28)
    const rises = [...ref.current.querySelectorAll<HTMLElement>("[data-ember]")].map((el, n) => {
      const x = gsap.utils.random(-26, 26);
      const y = gsap.utils.random(-70, -40);
      const at = (k: number, scale: number) => `translate(${x * k}px, ${y * k}px) scale(${scale})`;
      return el.animate?.(
        [
          { transform: at(0, 0.6), opacity: 0 },
          { transform: at(0.37, 1), opacity: 1, offset: 0.24 },
          { transform: at(0.83, 0.68), opacity: 0.45, offset: 0.65 },
          { transform: at(1, 0.4), opacity: 0 },
        ],
        { duration: 2100, delay: n * 370, iterations: Infinity }
      );
    });
    return () => {
      wave.kill();
      rises.forEach((r) => r?.cancel());
    };
  }, [out, still]);
  const begin = begun ? "Keep going with the Daily 10" : "Start the Daily 10";
  return (
    <div ref={ref} className={`${styles.daily} ${big ? BIG : ""}`} data-work="daily" data-in>
      {/* molten light that flows, and embers that rise through it */}
      <span className={styles.molten} aria-hidden="true" />
      {Array.from({ length: 9 }, (_, n) => (
        <i
          key={n}
          className={styles.ember}
          style={{ left: `${8 + n * 10.5}%`, top: `${58 + ((n * 37) % 34)}%` }}
          data-ember
          aria-hidden="true"
        />
      ))}
      <p>
        <b>
          Daily 10{" "}
          {(begun || big) && (
            <small className={big ? TIME : undefined}>
              {begun ? `${begun.answered} of ${begun.total}` : `${about(DAILY_MINUTES)} min`}
            </small>
          )}
        </b>
        <span className={styles.dots} aria-hidden="true">
          {Array.from({ length: begun?.total ?? 10 }, (_, i) => (
            <i key={i} data-dot data-lit={(begun && i < begun.answered) || undefined} />
          ))}
        </span>
      </p>
      {out ? (
        <OutOfQuestions name="the Daily 10" />
      ) : big ? (
        <LeadStart label={begin} onStart={onStart}>
          {begun ? "Keep going" : "Start"}
        </LeadStart>
      ) : (
        <button type="button" className={kit.quiet} aria-label={begin} onClick={onStart}>
          {begun ? "Keep going" : "Start"}
        </button>
      )}
    </div>
  );
}

/** The week's full-length exam: a banner of its own. The student's character stands on it in a cap only
 *  where the page has no other (`character`): never two of one on a screen (founder, 2026-12-23). It
 *  can be started on any day of its week but the day of a class or session (founder, 2026-12-19):
 *  then a clock counts down to the day it opens, as it does to a week still ahead. Otherwise a
 *  Start exam button shows. `open` shows that state now, to look at it. */
export function ExamBanner({
  opens,
  closes,
  name: [name, short],
  open: forced,
  due,
  number,
  scene = sceneOf(number, SCENES),
  hold,
  character,
  running = false,
}: {
  character: boolean;
  /** Started and not handed in: its clock runs, and the one thing to do is to go back to it, straight in. */
  running?: boolean;
  /** On a study plan: the day it is due. It can be started before then too. */
  due?: Date;
  /** The week's three exams are used: when the next one opens, whatever else says it may start. */
  hold?: ExamOpens | null;
  /** When the exam may be started: the start of its week, or of the day after a class or session
   *  today. */
  opens: number;
  /** The end of the exam's week. */
  closes: number;
  /** Which exam it is, from 1: it picks the scene behind the card. */
  number: number;
  /** Another scene than its own, to look at one (/dev/exam-scenes). */
  scene?: ExamSceneEntry;
  /** Which exam it is: its name, and its name where there is little room. */
  name: readonly [string, string];
  open: boolean;
}) {
  const now = useClock();
  const clock = useOwnClock();
  const { face, outfit } = useEquipped();
  const real = usePortalData() !== null;
  const early = !running && due !== undefined && now < clock.moment(due);
  const holdAt = hold ? Date.parse(hold.at) : 0;
  const held = !running && !forced && now < holdAt && opens <= holdAt;
  const open = !early && !held && (forced || running || (now >= opens && now < closes));
  const over = !running && !forced && now >= closes;
  const start = useRef<HTMLButtonElement>(null);
  // the button pops up when the exam opens
  useEffect(() => {
    if (!open || !start.current || calm()) return;
    gsap.fromTo(
      start.current,
      { scale: 0.96, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.22, ease: "expo.out", clearProps: "transform,opacity" }
    );
  }, [open]);
  return (
    // each exam has its own scene (exam-scenes/), which grows as its day comes near
    <SceneBanner
      className={styles.exam}
      data-open={open || undefined}
      label="Full-length exam"
      scene={scene}
      left={(due ? clock.moment(due) : opens) - now}
      before={
        character && (
          <span className={banner.fox} aria-hidden="true">
            <Dressed
              face={face}
              outfit={{ ...outfit, head: wearing("Graduation cap").head }}
              size={84}
            />
          </span>
        )
      }
      words={
        <>
          {/* a phone has room for the short name only */}
          <h2>
            <span className={banner.long}>{name}</span>
            <span className={banner.short}>{short}</span>
          </h2>
          {running && <ExamRuns />}
          {early && <ExamDue due={due} now={now} />}
          {!early && !held && !over && !open && <OpensOn at={opens} now={now} />}
        </>
      }
    >
      {early || (held && !over) ? (
        // an exam on the plan is never locked before its day, but it waits when the week's three are used:
        // the Exams page says the same
        <button
          type="button"
          className={`${kit.quiet} ${banner.early}${held ? ` ${banner.opens}` : ""}`}
          onClick={() => {
            if (real) window.location.assign(FULL_LENGTH_TESTS.path);
          }}
        >
          {held && hold ? `Opens ${hold.say}` : "Start anyway"}
        </button>
      ) : over ? (
        <p className={banner.over}>Done</p>
      ) : open ? (
        <div className={banner.go}>
          <button
            ref={start}
            type="button"
            className={kit.go}
            onClick={() => {
              if (real)
                window.location.assign(
                  running ? examPath(formOfShown(number)) : FULL_LENGTH_TESTS.path
                );
            }}
          >
            {running ? "Back to the exam" : "Start exam"}
          </button>
        </div>
      ) : (
        <Clock ms={opens - now} />
      )}
    </SceneBanner>
  );
}

/** What a character has on, by the names of the things (one that is not found is left off). */
export function wearing(...names: string[]): Outfit {
  return Object.fromEntries(
    names
      .map((name) => ACCESSORIES.find((a) => a.name === name))
      .filter((a) => a !== undefined)
      .map((a) => [a.slot, a.id])
  );
}

/** The arrow to the day before or after. */
export const Chevron = ({ back = false }: { back?: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path d={back ? "M14.500 6.500L9 12l5.500 5.500" : "M9.500 6.500L15 12l-5.500 5.500"} />
  </svg>
);

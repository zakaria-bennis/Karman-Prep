"use client";

// The small drawn pieces of Homework: the picture that says what sort of work a piece is, the
// picture of a Math domain, the sign of a piece's state, a piece of work itself, and the exam's
// banner. Everything is drawn here in code and moved with GSAP (homeworkMotion.ts).
import kit from "@/components/portal-kit/kit.module.css";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { ACCESSORIES, Dressed, type Outfit } from "./accessories";
import { useEquipped } from "./equipped";
import { KINDS, SORTS, type Work } from "./homeworkData";
import { calm, cut, stir, two } from "./homeworkMotion";
import { Shore } from "./HomeworkShore";
import { BIG, LeadStart, TIME } from "./LeadStart";
import { DAILY_MINUTES } from "./nextTask";
import { StartArrow } from "./StartArrow";
import { SortIcon } from "./SortIcon";
import { ExamDue } from "./TodayParts";
import styles from "./homework.module.css";
import { usePortalData } from "./portalData";
import type { Begun } from "@/lib/portal/begun";
import type { RealWork } from "@/lib/portal/homework";
import { openTrialOffer } from "./trial/offerStore";
import { fullLengthTest } from "@/lib/student/quiz-routes";
import { about } from "@/lib/study-plan/summary";

/** A piece of work: tinted glass on the pane, the sort's picture, its name and how much, and a
 *  Start button. Started and left, it stays where it was and says how far they got. It leaves the list
 *  only once it is done (Homework.tsx, `settle`). The week's small pieces have no button. */
export function Item({
  work,
  small = false,
  quiet = false,
  begun,
  midway = false,
  onStart,
}: {
  work: Work;
  small?: boolean;
  /** Something else comes first today: its Start is the plain button. */
  quiet?: boolean;
  /** Started and left: how far they got. */
  begun?: Begun;
  /** Started and left, with nothing to count (a lesson). */
  midway?: boolean;
  onStart?: (id: string) => void;
}) {
  const state = { todo: "", done: "Done", missing: "Missing", closed: "Closed" }[work.state];
  // a signed-in student's piece with nowhere to go yet (scheduled by the tutor, not unlocked) waits:
  // no Start, so it can never be played through as if it were done (PR 309 review)
  const real = usePortalData() !== null;
  const task = work.task;
  // a day still to come on the study plan is a forecast: nothing to press yet
  const planned = task && !onStart;
  const waits = real && !work.review && !(work as Partial<RealWork>).href && (!task || planned);
  const open = (work.state === "todo" || work.state === "missing") && !waits;
  const done = work.state === "done";
  return (
    <li data-in>
      <div
        className={styles.work}
        data-kind={work.kind}
        data-state={work.state}
        data-small={small || undefined}
        data-work={work.id}
        onPointerEnter={(e) => e.pointerType === "mouse" && stir(e.currentTarget)}
      >
        <SortIcon sort={work.sort} />
        <span>
          <b>{work.name}</b>
          {!small && <small>{begun ? `${begun.answered} of ${begun.total}` : work.much}</small>}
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
          data-sign={work.state}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          {/* in the day's list a finished piece says Review and needs no check beside it; in the
              week's small pieces, which have no button, the check is how it says it is done */}
          {(work.state === "todo" || (work.state === "done" && small)) && (
            <path
              d="M5.500 12.500l4.200 4.200L18.500 8"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={work.state === "todo" ? 1 : 0}
              data-check
            />
          )}
          {work.state === "missing" && (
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
        {waits && !small && work.state !== "done" && work.state !== "closed" && (
          <span className={styles.waits}>{planned ? "Coming up" : "Not open yet"}</span>
        )}
        {/* on Free, after the plan's first days: the trial opens the rest */}
        {open && !small && task?.locked && (
          <button
            type="button"
            className={`${kit.quiet} ${styles.begin}`}
            aria-label={`Unlock ${work.name}`}
            onClick={() => openTrialOffer("lock")}
          >
            Unlock
          </button>
        )}
        {open && !small && onStart && !task?.locked && (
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

/** Today's Daily 10, when it is not yet done: a card of its own at the head of the day, glowing
 *  orange like hot metal, with embers rising through it (his reference: the Nuclear Fallout finish
 *  in Call of Duty: Mobile), ten dots that light in a wave, and Start on it. Left half way, the dots
 *  already answered stay lit and it says how many. */
export function DailyTen({
  onStart,
  begun,
  big = false,
}: {
  onStart: () => void;
  begun?: Begun;
  /** It is the first thing left today: the big card, with the one bright Start (LeadStart.tsx). */
  big?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || calm()) return;
    // ten dots light in a wave, one after another, once, and rest
    const wave = gsap.to(ref.current.querySelectorAll("[data-dot]:not([data-lit])"), {
      keyframes: [
        { y: -6, scale: 1.25, opacity: 1, duration: 0.3, ease: "power2.out" },
        { y: 0, scale: 1, opacity: 0.55, duration: 0.5, ease: "bounce.out" },
      ],
      stagger: { each: 0.09 },
    });
    // embers drift up through the card and wink out, each on a path of its own
    const embers = gsap.utils.toArray<HTMLElement>(ref.current.querySelectorAll("[data-ember]"));
    const rises = embers.map((el, n) =>
      gsap.fromTo(
        el,
        { x: 0, y: 0, opacity: 0, scale: 0.6 },
        {
          keyframes: [
            { opacity: 1, scale: 1, duration: 0.5 },
            { opacity: 0, scale: 0.4, duration: 1.6 },
          ],
          x: () => gsap.utils.random(-26, 26),
          y: () => gsap.utils.random(-70, -40),
          duration: 2.1,
          ease: "sine.out",
          repeat: -1,
          repeatRefresh: true,
          delay: n * 0.37,
        }
      )
    );
    return () => {
      wave.kill();
      rises.forEach((r) => r.kill());
    };
  }, []);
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
      {big ? (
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

function Clock({ ms }: { ms: number }) {
  const t = cut(ms);
  const cells: [number, string][] = [
    [t.days, "days"],
    [t.hours, "hours"],
    [t.minutes, "min"],
    [t.seconds, "sec"],
  ];
  return (
    <span className={styles.clock} role="timer" aria-live="off">
      {cells.map(([n, word]) => (
        <span key={word}>
          {/* the server and the browser read the time a moment apart */}
          <b suppressHydrationWarning>{two(n)}</b>
          {word}
        </span>
      ))}
    </span>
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
  now,
  number,
  open: forced,
  due,
  character,
}: {
  character: boolean;
  /** On a study plan: the day it is due. It can be started before then too. */
  due?: Date;
  /** When the exam may be started: the start of its week, or of the day after a class or session
   *  today. */
  opens: number;
  /** The end of the exam's week. */
  closes: number;
  /** Which of the nine weekly exams it is. */
  number: number;
  now: number;
  open: boolean;
}) {
  const { face, outfit } = useEquipped();
  const real = usePortalData() !== null;
  const early = due !== undefined && now < due.getTime();
  const open = !early && (forced || (now >= opens && now < closes));
  const over = !forced && now >= closes;
  const start = useRef<HTMLButtonElement>(null);
  // which film: the page's own light or dark
  const [mode, setMode] = useState<"day" | "night">("night");
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setMode(root.getAttribute("data-kp-mode") === "light" ? "day" : "night");
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["data-kp-mode"] });
    return () => watch.disconnect();
  }, []);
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
    <section className={styles.exam} data-open={open || undefined} aria-label="Full-length exam">
      {/* the scene: a beach, drawn and moved in code (HomeworkShore.tsx) */}
      <Shore day={mode === "day"} />
      {character && (
        <span className={styles.examFox} aria-hidden="true">
          <Dressed
            face={face}
            outfit={{ ...outfit, head: wearing("Graduation cap").head }}
            size={84}
          />
        </span>
      )}
      {/* a phone has room for the short name only */}
      <div className={styles.examWords}>
        <h2>
          <span className={styles.long}>Full-length exam</span>
          <span className={styles.short}>Exam</span> {number}
        </h2>
        {early && <ExamDue due={due} now={now} />}
      </div>
      {early ? (
        // an exam on the plan is never locked: it can be started before its day
        <button
          type="button"
          className={`${kit.quiet} ${styles.early}`}
          onClick={() => {
            if (real) window.location.assign(fullLengthTest(number).path);
          }}
        >
          Start anyway
        </button>
      ) : over ? (
        <p className={styles.over}>Done</p>
      ) : open ? (
        <div className={styles.go}>
          <button
            ref={start}
            type="button"
            className={kit.go}
            onClick={() => {
              // a real student goes to the week's form; the four forms take turns
              if (real) window.location.assign(fullLengthTest(((number - 1) % 4) + 1).path);
            }}
          >
            Start exam
          </button>
        </div>
      ) : (
        <Clock ms={opens - now} />
      )}
    </section>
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

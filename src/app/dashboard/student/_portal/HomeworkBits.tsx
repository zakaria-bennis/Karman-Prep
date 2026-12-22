"use client";

// The small drawn pieces of Homework: the picture that says what sort of work a piece is, the
// picture of a Math domain, the sign of a piece's state, a piece of work itself, and the exam's
// banner. Everything is drawn here in code and moved with GSAP (homeworkMotion.ts).
import kit from "@/components/portal-kit/kit.module.css";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { ACCESSORIES, Dressed, type Outfit } from "./accessories";
import { useEquipped } from "./equipped";
import { KINDS, SORTS, type Sort, type Work } from "./homeworkData";
import { calm, cut, finish, stir, two } from "./homeworkMotion";
import { Shore } from "./HomeworkShore";
import { ExamDue } from "./TodayParts";
import styles from "./homework.module.css";
import { usePortalData } from "./portalData";
import type { RealWork } from "@/lib/portal/homework";
import { fullLengthTest } from "@/lib/student/quiz-routes";

/** A small picture for each sort of work, so its name need not be written. */
export function SortIcon({ sort }: { sort: Sort }) {
  return (
    <svg
      className={styles.sort}
      fill="none"
      stroke="currentColor"
      data-move={sort}
      viewBox="0 0 28 28"
      width="28"
      height="28"
      aria-hidden="true"
    >
      {sort === "skill" && (
        // the four squares of a skill's level
        <>
          <rect x="4" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="4" y="15.500" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="15.500" width="8.500" height="8.500" rx="2.500" />
        </>
      )}
      {sort === "cards" && (
        // two cards, the front one whole and the back one only where it shows
        <>
          <path d="M9.500 6.500V6A2.500 2.500 0 0 1 12 3.500h10.500A2.500 2.500 0 0 1 25 6v9a2.500 2.500 0 0 1-2.500 2.500H22" />
          <g data-part="card">
            <rect x="3" y="10" width="16" height="13.500" rx="2.500" data-fill />
            <path d="M7 14.800h8M7 18.700h4.500" />
          </g>
        </>
      )}
      {sort === "trial" && (
        <>
          <circle cx="14" cy="16" r="9" />
          <path d="M11 3.500h6M14 3.500V7" />
          <path d="M14 16V10.500" data-part="hand" />
        </>
      )}
      {sort === "lesson" && (
        // an open book
        <path d="M14 8C11 5.500 7.500 5 4 5.500V21c3.500-.5 7 0 10 2.500C17 21 20.500 20.500 24 21V5.500C20.500 5 17 5.500 14 8ZM14 8v15.500" />
      )}
      {sort === "review" && (
        // an arrow that goes round and comes back
        <path d="M6 9.500A10 10 0 1 1 4 14M5.500 4v5.500H11" />
      )}
      {sort === "strategy" && (
        <>
          {/* a compass, for a strategy quiz: marks round its edge for the eight directions (the four
              main ones longer) */}
          <circle cx="14" cy="14" r="11" />
          <path d="M14 3v3M14 22v3M3 14h3M22 14h3" />
          <path
            d="M6.200 6.200l1.300 1.300M21.800 6.200l-1.300 1.300M6.200 21.800l1.300-1.300M21.800 21.800l-1.300-1.300"
            strokeWidth="1.200"
          />
          {/* the needle: two arrowheads joined at the middle, red toward north, blue toward south */}
          <g data-part="needle">
            <g transform="rotate(28 14 14)" stroke="none">
              <path d="M14 5.500L16.800 14H11.200Z" fill="#ff5a4f" />
              <path d="M14 22.500L11.200 14H16.800Z" fill="#4f9dff" />
            </g>
          </g>
        </>
      )}
    </svg>
  );
}

/** Where the plan's locked tasks lead: the plans, where a first Pro plan starts with its free trial. */
const TRIAL = "/dashboard/student?page=account&folder=plan";

/** A piece of work: tinted glass on the pane, the sort's picture, its name and how much, and a
 *  Start button. Until each activity has a screen of its own, Start finishes the piece, so the
 *  finishing can be looked at. The week's small pieces have no button. */
export function Item({
  work,
  small = false,
  quiet = false,
  onFinish,
}: {
  work: Work;
  small?: boolean;
  /** Something else comes first today: its Start is the plain button. */
  quiet?: boolean;
  onFinish?: (id: string) => void;
}) {
  const state = { todo: "", done: "Done", missing: "Missing", closed: "Closed" }[work.state];
  // a signed-in student's piece with nowhere to go yet (scheduled by the tutor, not unlocked) waits:
  // no Start, so it can never be played through as if it were done (PR 309 review)
  const real = usePortalData() !== null;
  const task = work.task;
  // a day still to come on the study plan is a forecast: nothing to press yet
  const planned = task && !onFinish;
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
        onPointerEnter={(e) => e.pointerType === "mouse" && stir(e.currentTarget)}
      >
        <SortIcon sort={work.sort} />
        <span>
          <b>{work.name}</b>
          {!small && <small>{work.much}</small>}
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
          <a
            className={`${kit.quiet} ${styles.begin}`}
            href={TRIAL}
            aria-label={`Unlock ${work.name}`}
          >
            Unlock
          </a>
        )}
        {open && !small && onFinish && !task?.locked && (
          <button
            type="button"
            className={quiet ? kit.quiet : kit.go}
            aria-label={`Start ${work.name}`}
            onClick={(e) => {
              const piece = e.currentTarget.closest<HTMLElement>("[data-kind]");
              if (!piece) return;
              stir(piece);
              e.currentTarget.disabled = true;
              e.currentTarget.setAttribute("aria-busy", "true");
              finish(piece, () => onFinish(work.id));
            }}
          >
            Start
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
 *  in Call of Duty: Mobile), ten dots that light in a wave, and Start on it. */
export function DailyTen({ onStart }: { onStart: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || calm()) return;
    // ten dots light in a wave, one after another, once, and rest
    const wave = gsap.to(ref.current.querySelectorAll("[data-dot]"), {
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
  return (
    <div ref={ref} className={styles.daily} data-in>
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
        <b>Daily 10</b>
        <span className={styles.dots} aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} data-dot />
          ))}
        </span>
      </p>
      <button
        type="button"
        className={kit.go}
        aria-label="Start the Daily 10"
        onClick={(e) => {
          e.currentTarget.disabled = true;
          if (ref.current) finish(ref.current, onStart);
          else onStart();
        }}
      >
        Start
      </button>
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

/** The week's full-length exam: a banner of its own, with the student's character in a cap. It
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
}: {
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
      <span className={styles.examFox} aria-hidden="true">
        <Dressed
          face={face}
          outfit={{ ...outfit, head: wearing("Graduation cap").head }}
          size={84}
        />
      </span>
      {/* a phone has room for the short name only */}
      <h2>
        <span className={styles.long}>Full-length exam</span>
        <span className={styles.short}>Exam</span> {number}
      </h2>
      {early ? (
        <ExamDue
          due={due}
          now={now}
          onStart={() => {
            if (real) window.location.assign(fullLengthTest(number).path);
          }}
        />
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

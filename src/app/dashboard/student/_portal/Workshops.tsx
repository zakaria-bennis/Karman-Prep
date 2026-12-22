"use client";

// Workshops in the Library (founder, 2026-11-16). They are live, opt-in sessions that come with Pro,
// so Cohort and Private students have them too.
//   WorkshopBanner     for Cohort and Private students, in each side of the Library, where Free,
//                      Practice and Pro students have the Daily 10 and the challenge question (those
//                      two are on Homework for a taught student). It shows that side's next
//                      workshop, says when it covers a skill the student is working on, and has the
//                      button to sign up.
//   UpcomingWorkshops  for Pro students: a button at the top right of "More ways to practice" that
//                      opens the workshops coming up, each with its own sign-up.
// A signed-in student sees the workshops on the calendar (live_events) and signs up through the
// calendar's own action; the design page shows stand-ins.
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import type { Section } from "./skills72";
import { Say } from "./settingsControls";
import styles from "./workshops.module.css";
import { usePortalData } from "./portalData";
import { actionSetEventSpot } from "@/components/student-portal/calendar/actions";
import { joinOpen } from "@/lib/student/calendar";
import { useStill } from "@/lib/painting/useStill";

type Workshop = {
  id: string;
  section: Section;
  topic: string;
  day: string;
  date: number;
  time: string;
  /** It covers a skill this student is still working on. */
  fits: boolean;
  /** A real workshop: whether a spot is saved, and the sign-up goes to the calendar. */
  saved?: boolean;
  real?: boolean;
  kind?: "workshop" | "office_hours";
  start?: string;
  end?: string;
  joinUrl?: string | null;
};
const WORKSHOPS: Workshop[] = [
  {
    id: "w1",
    section: "Math",
    topic: "Quadratics, from graph to equation",
    day: "Wed",
    date: 18,
    time: "6:00 PM",
    fits: true,
  },
  {
    id: "w2",
    section: "Reading and Writing",
    topic: "Transitions that fit",
    day: "Thu",
    date: 19,
    time: "6:00 PM",
    fits: true,
  },
  {
    id: "w3",
    section: "Math",
    topic: "Ratios, rates and units",
    day: "Wed",
    date: 25,
    time: "6:00 PM",
    fits: false,
  },
  {
    id: "w4",
    section: "Reading and Writing",
    topic: "Reading graphs in passages",
    day: "Thu",
    date: 26,
    time: "6:00 PM",
    fits: false,
  },
];

/** A workshop's spot: whether it is saved, the link once it can be joined, and the press that saves it
 *  or lets it go. */
export function useSpot(workshop: Workshop) {
  const [inIt, setIn] = useState(workshop.saved ?? false);
  const [busy, setBusy] = useState(false);
  /* what went wrong, beside the row it happened on (DESIGN.md 12: never a pop-up) */
  const [said, setSaid] = useState<string | null>(null);
  const drop = workshop.kind === "office_hours";
  // a saved workshop, or office hours, can be joined from half an hour before until it ends
  const join =
    workshop.joinUrl &&
    workshop.start &&
    workshop.end &&
    (inIt || drop) &&
    joinOpen(workshop.start, workshop.end, Date.now())
      ? workshop.joinUrl
      : null;
  const press = () => {
    // one press at a time: a second press while the first is saving would race it
    if (busy) return;
    setIn(!inIt);
    setSaid(null);
    if (!workshop.real) return;
    setBusy(true);
    void actionSetEventSpot({ eventId: workshop.id, save: !inIt })
      .then((r) => {
        if (r.ok) return setIn(r.saved);
        setIn(inIt);
        setSaid(r.message);
      })
      .finally(() => setBusy(false));
  };
  return { inIt, busy, said, drop, join, press };
}

function Row({ workshop, big = false }: { workshop: Workshop; big?: boolean }) {
  const { inIt, busy, said, drop, join, press } = useSpot(workshop);
  // the row stays on one line as it always has; a sign-up that did not save says so underneath it
  return (
    <div className={styles.entry}>
      <div className={styles.row} data-big={big || undefined} data-in={inIt || undefined}>
        {/* the day, as a page from a calendar */}
        <span className={styles.date} aria-hidden="true">
          <small>{workshop.day}</small>
          <b>{workshop.date}</b>
        </span>
        <p>
          <b>{workshop.topic}</b>
          <span>
            {workshop.day}, {workshop.time}
          </span>
          {workshop.fits && <em>A skill you&rsquo;re working on</em>}
        </p>
        {join ? (
          <a className={styles.join} href={join} target="_blank" rel="noopener noreferrer">
            Join
          </a>
        ) : drop ? (
          <span className={styles.drop}>Drop in</span>
        ) : (
          <button
            type="button"
            className={styles.join}
            aria-pressed={inIt}
            aria-busy={busy || undefined}
            onClick={press}
          >
            {inIt ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path d="M5.500 12.500l4.200 4.200L18.500 8" />
                </svg>
                You&apos;re in
              </>
            ) : (
              "Sign up"
            )}
          </button>
        )}
      </div>
      {said && <Say tone="problem">{said}</Say>}
    </div>
  );
}

/** The workshops shown: the real ones for a signed-in student, otherwise the stand-ins. */
export function useWorkshops(): Workshop[] {
  const real = usePortalData();
  if (!real) return WORKSHOPS;
  return real.workshops.flatMap((w) =>
    w.sections.map((section) => ({ ...w, id: w.id, section, real: true }))
  );
}

export function WorkshopBanner({ section }: { section: Section }) {
  const next = useWorkshops().find((w) => w.section === section);
  return (
    <section className={styles.banner} aria-label="Workshop">
      <span className={styles.lights} aria-hidden="true" />
      <h2>Workshop</h2>
      {next ? <Row workshop={next} big /> : <p className={styles.none}>None this week.</p>}
    </section>
  );
}

export function UpcomingWorkshops() {
  const all = useWorkshops();
  const still = useStill();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.upcoming}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        See upcoming workshops
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M6.500 9.500L12 15l5.500-5.500" />
        </svg>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            className={styles.list}
            initial={still ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={still ? undefined : { height: 0, opacity: 0 }}
            transition={still ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 38 }}
          >
            {all.length === 0 && (
              <li>
                <p className={styles.none}>None coming up.</p>
              </li>
            )}
            {all.map((w) => (
              <li key={`${w.id}-${w.section}`}>
                <Row workshop={w} />
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </>
  );
}

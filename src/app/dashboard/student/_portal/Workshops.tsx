"use client";

// Workshops: live sessions a student may sign up for, one or so a week. They come with Pro, the Cohort and
// Private. Each says what it is about, when it is, and who teaches it (founder, 2026-12-27).
//   WorkshopBanner     for Cohort and Private students, in each side of the Library, where Pro students
//                      have the Daily 10 and the challenge question (those two are on Homework for a
//                      taught student): that side's next workshop.
//   UpcomingWorkshops  for Pro students: a button at the top right of "More practice" that opens the next
//                      five, each with its own sign-up.
// Today shows the next one of all (TodayParts.tsx). A signed-in student sees the real ones and signs up
// through the calendar's own action; the design page shows stand-ins.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import type { Section } from "./skills72";
import { Say } from "./settingsControls";
import styles from "./workshops.module.css";
import { UNREAD_WORDS } from "./DidntLoad";
import { usePortalData } from "./portalData";
import { actionSetEventSpot } from "@/components/student-portal/calendar/actions";
import {
  DEFAULT_TIME_ZONE,
  WORKSHOPS_SHOWN,
  joinOpen,
  safeTimeZone,
  whenOf,
  type Teacher,
} from "@/lib/student/calendar";
import { useStill } from "@/lib/painting/useStill";
import { joinOnce, openMeeting } from "./openMeeting";
import { useFreshPage } from "./useFreshPage";

export type Workshop = {
  id: string;
  /** The sides of the Library it belongs to: both, when its topic is neither's alone. */
  sections: Section[];
  topic: string;
  start: string;
  end: string;
  teacher: Teacher | null;
  /** The account's time zone, or null: what the server draws by. The device's own takes over (useWhen). */
  zone: string | null;
  /** It covers a skill this student is still working on. */
  fits: boolean;
  /** Whether their spot is kept; null when that could not be read. */
  saved: boolean | null;
  joinUrl: string | null;
  /** A real workshop: the sign-up is kept. */
  real?: boolean;
};
const standIn = (
  id: string,
  sections: Section[],
  topic: string,
  day: string,
  teacher: [string, string]
): Workshop => ({
  id,
  sections,
  topic,
  start: `${day}T23:00:00Z`,
  end: `${day}T23:59:00Z`,
  teacher: { name: teacher[0], photo: `/site/tutors/people/${teacher[1]}.webp` },
  zone: DEFAULT_TIME_ZONE,
  fits: id === "w1" || id === "w2",
  saved: false,
  joinUrl: null,
});
const ZAKARIA: [string, string] = ["Zakaria", "zakaria-b"];
const ZAYNAB: [string, string] = ["Zaynab", "zaynab-b"];
const WORKSHOPS: Workshop[] = [
  standIn("w1", ["Math"], "Quadratics, from graph to equation", "2027-01-10", ZAKARIA),
  standIn("w2", ["Reading and Writing"], "Transitions that fit", "2027-01-17", ZAYNAB),
  standIn("w3", ["Math"], "Ratios, rates and units", "2027-01-24", ZAKARIA),
  standIn("w4", ["Reading and Writing"], "Reading graphs in passages", "2027-01-31", ZAYNAB),
];

const never = () => () => {};
const deviceZone = () => safeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** When it is, where the student is now: by their device, as their classes are. The zone of the account stands only
 *  until the page is awake: a student away from home read a class in one zone and a workshop in the other. */
export function useWhen(workshop: Workshop) {
  const zone = useSyncExternalStore(never, deviceZone, () => workshop.zone ?? DEFAULT_TIME_ZONE);
  return whenOf(workshop.start, zone);
}

/** Who teaches it: the tutor's photo, when the site has one, and first name. */
export function TaughtBy({ teacher }: { teacher: Teacher | null }) {
  if (!teacher) return null;
  return (
    <span className={styles.teacher}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small file of our own, shown at one size */}
      {teacher.photo && <img src={teacher.photo} alt="" width={24} height={24} />}
      Taught by {teacher.name}
    </span>
  );
}

/** How often a page left open looks whether a workshop can be joined yet. */
const LOOK_MS = 30_000;

/** A workshop's spot: whether it is saved (null when that did not load: SpotUnread), the link once it can be
 *  joined, and the press that saves it or lets it go. */
export function useSpot(workshop: Workshop) {
  const [pressed, setIn] = useState<boolean | null>(null);
  const inIt = pressed ?? workshop.saved;
  // the link comes with a saved spot: on the page, or in the answer to the press that saved it
  const [given, setGiven] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), LOOK_MS);
    return () => window.clearInterval(timer);
  }, []);
  const [busy, setBusy] = useState(false);
  /* what went wrong, beside the row it happened on (DESIGN.md 12: never a pop-up) */
  const [said, setSaid] = useState<string | null>(null);
  // a saved workshop can be joined from half an hour before until it ends
  const linkAt = (ms: number) =>
    inIt && joinOpen(workshop.start, workshop.end, ms) ? (workshop.joinUrl ?? given) : null;
  const join = linkAt(now);
  const press = () => {
    // one press at a time: a second press while the first is saving would race it
    if (busy) return;
    // it opened a moment ago: the press joins, and never gives up the spot
    const link = linkAt(Date.now());
    if (link) {
      setNow(Date.now());
      openMeeting(link);
      return;
    }
    setIn(!inIt);
    setSaid(null);
    if (!workshop.real) return;
    setBusy(true);
    void actionSetEventSpot({ eventId: workshop.id, save: !inIt })
      .then((r) => {
        if (r.ok) {
          setGiven(r.joinUrl);
          return setIn(r.saved);
        }
        setIn(inIt);
        setSaid(r.message);
      })
      // the request itself never arrived (offline): nothing was saved
      .catch(() => {
        setIn(inIt);
        setSaid("That didn't save. Try again.");
      })
      .finally(() => setBusy(false));
  };
  return { inIt, busy, said, join, press };
}

/** In place of the sign-up when it did not load whether the spot is saved. */
export function SpotUnread({ className }: { className: string }) {
  const freshPage = useFreshPage();
  const [busy, start] = useTransition();
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={() => start(freshPage)}
    >
      Try again
    </button>
  );
}

function Row({ workshop, big = false }: { workshop: Workshop; big?: boolean }) {
  const { inIt, busy, said, join, press } = useSpot(workshop);
  const when = useWhen(workshop);
  // the row stays on one line as it always has; a sign-up that did not save says so underneath it
  return (
    <div className={styles.entry}>
      <div className={styles.row} data-big={big || undefined} data-in={inIt || undefined}>
        {/* the day, as a page from a calendar */}
        <span className={styles.date}>
          <small>{when.month}</small>
          <b>{when.date}</b>
        </span>
        <p>
          <b>{workshop.topic}</b>
          <span>{when.at}</span>
          <TaughtBy teacher={workshop.teacher} />
          {workshop.fits && <em>A skill you&rsquo;re working on</em>}
        </p>
        {inIt === null ? (
          <SpotUnread className={styles.join} />
        ) : join ? (
          <a
            className={styles.join}
            href={join}
            onClick={joinOnce}
            target="_blank"
            rel="noopener noreferrer"
          >
            Join
          </a>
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
      {(said || inIt === null) && <Say tone="problem">{said ?? UNREAD_WORDS}</Say>}
    </div>
  );
}

/** The workshops shown, the next ones first: the real ones for a signed-in student, otherwise the
 *  stand-ins. */
export function useWorkshops(): Workshop[] {
  const real = usePortalData();
  return real
    ? real.workshops.slice(0, WORKSHOPS_SHOWN).map((w) => ({ ...w, real: true }))
    : WORKSHOPS;
}

export function WorkshopBanner({ section }: { section: Section }) {
  const next = useWorkshops().find((w) => w.sections.includes(section));
  return (
    <section className={styles.banner} aria-label="Workshop">
      <span className={styles.lights} aria-hidden="true" />
      <h2>Workshop</h2>
      {next ? (
        <Row key={next.id} workshop={next} big />
      ) : (
        <p className={styles.none}>None planned yet.</p>
      )}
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
                <p className={styles.none}>None planned yet.</p>
              </li>
            )}
            {all.map((w) => (
              <li key={w.id}>
                <Row workshop={w} />
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </>
  );
}

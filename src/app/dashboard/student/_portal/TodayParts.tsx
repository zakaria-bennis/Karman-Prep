"use client";
// What Today has that a class's Homework does not (founder, 2026-12-22): the next workshop, with its
// Register button, when the exam is due, and the way back to a level check
// left half way.
import { joinOnce } from "./openMeeting";
import kit from "@/components/portal-kit/kit.module.css";
import lib from "./library.module.css";
import styles from "./todayParts.module.css";
import type { Begun } from "@/lib/portal/begun";
import { isLocked } from "@/lib/portal/locks";
import { useOwnClock } from "@/components/portal/FirstDraw";
import { addDays } from "@/lib/dates/calendar-days";
import { waitingLines } from "@/lib/portal/placement-pending";
import { LEVEL_CHECK } from "@/lib/student/quiz-routes";
import { cut } from "./homeworkMotion";
import { LeadStart } from "./LeadStart";
import { useLessKnown } from "./lessKnown";
import { UNREAD_WORDS } from "./DidntLoad";
import { usePortalData } from "./portalData";
import { Say } from "./settingsControls";
import type { Section } from "./skills72";
import { SpotUnread, TaughtBy, useSpot, useWhen, useWorkshops, type Workshop } from "./Workshops";

/** Paid for the Cohort, and no class yet: when it starts, who tells them, and what to do until then. */
export function ClassWaits() {
  const data = usePortalData();
  if (!data?.placementPending || data.planId !== "cohort") return null;
  return (
    <p className={styles.waiting}>
      {waitingLines(data.classStarts).map((line) => (
        <span key={line}>{line}</span>
      ))}
    </p>
  );
}

/** The next workshop: its topic, its day and time, who teaches it, and the way in. Drawn twice, once for each screen
 *  size, because on a phone it sits below the day's tasks; CSS shows one. A plan without workshops is sent none, so
 *  nothing is shown there: "None planned yet" would be untrue. */
export function NextWorkshop({ where }: { where: "side" | "foot" }) {
  const next = useWorkshops()[0];
  const real = usePortalData();
  if (real && isLocked("workshops", real.planId, real.access)) return null;
  return (
    <section
      className={where === "foot" ? `${lib.glass} ${styles.workshop}` : styles.workshop}
      data-where={where}
      aria-label="Next workshop"
    >
      <small>Next workshop</small>
      {next ? <Spot key={next.id} workshop={next} /> : <b>None planned yet</b>}
    </section>
  );
}

function Spot({ workshop }: { workshop: Workshop }) {
  const { inIt, busy, said, join, press } = useSpot(workshop);
  const when = useWhen(workshop);
  return (
    <>
      <b>{workshop.topic}</b>
      <span>{when.full}</span>
      <TaughtBy teacher={workshop.teacher} />
      {inIt === null ? (
        <SpotUnread className={kit.quiet} />
      ) : join ? (
        <a
          className={kit.go}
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
          className={kit.quiet}
          aria-pressed={inIt}
          aria-busy={busy || undefined}
          onClick={press}
        >
          {inIt ? "You're in" : "Register"}
        </button>
      )}
      {(said || inIt === null) && <Say tone="problem">{said ?? UNREAD_WORDS}</Say>}
    </>
  );
}

/** A level check left half way, or ready and not begun: it leads the page, because the plan is worked out from it. It opens on
 *  the first question with no answer yet (RunPlayer.tsx). */
export function LevelCheckLeft({ answered, total }: Begun) {
  return (
    <section className={`${lib.glass} ${styles.check}`} aria-label="Level check">
      <p>
        <b>{answered ? "Finish your level check" : "Your level check is ready"}</b>
        <span>{answered ? `${answered} of ${total}` : `${total} questions`}</span>
      </p>
      {answered > 0 && (
        <i aria-hidden="true">
          <i style={{ width: `${Math.round((answered / total) * 100)}%` }} />
        </i>
      )}
      <a className={kit.go} href={LEVEL_CHECK.path}>
        {answered ? "Keep going" : "Start"}
      </a>
    </section>
  );
}

/** The day is done: Endless mode for a student who wants more, in the subject with more left to learn (founder,
 *  2026-12-23: one Start, not a choice of two). Never counted as work left. */
export function MoreEndless({
  quiet,
  onPlay,
}: {
  /** Tomorrow's first task is offered above it, with the one bright Start. */
  quiet: boolean;
  onPlay: (section: Section) => void;
}) {
  const section = useLessKnown();
  return (
    <section className={`${lib.glass} ${styles.more}`} aria-label="Want more?" data-more>
      <p>
        <b>Want more?</b>
        <span>Endless {section}, until three misses</span>
      </p>
      {quiet ? (
        <button
          type="button"
          className={kit.quiet}
          aria-label={`Start Endless ${section}`}
          onClick={() => onPlay(section)}
        >
          Start
        </button>
      ) : (
        <LeadStart label={`Start Endless ${section}`} onStart={() => onPlay(section)} />
      )}
    </section>
  );
}

/** "Opens Sunday", under the exam's name while its clock runs: the clock alone did not say what it counts to. */
export function ExamOpens({ at, now }: { at: number; now: number }) {
  const day = useOwnClock().at(at);
  return (
    <p className={styles.due}>
      <span>
        Opens{" "}
        {day.toLocaleDateString(
          "en-US",
          at - now >= 6 * 86_400_000 ? { month: "short", day: "numeric" } : { weekday: "long" }
        )}
      </span>
    </p>
  );
}

/** Under the name of an exam that is started and not handed in. */
export const ExamRuns = () => (
  <p className={styles.due}>
    <span>Its clock is running</span>
  </p>
);

/** "Due Saturday 4d 13h", under the exam's name: the time left runs to the end of that day, since an exam taken
 *  on the day it is due is on time. */
export function ExamDue({ due, now }: { due: Date; now: number }) {
  const t = cut(useOwnClock().moment(addDays(due, 1)) - now);
  return (
    <p className={styles.due}>
      <span>
        Due{" "}
        {t.days >= 7
          ? due.toLocaleDateString("en-US", { month: "short", day: "numeric" })
          : due.toLocaleDateString("en-US", { weekday: "long" })}
      </span>{" "}
      {/* the server and the browser read the time a moment apart */}
      <b suppressHydrationWarning>
        {t.days ? `${t.days}d ${t.hours}h` : `${t.hours}h ${t.minutes}m`}
      </b>
    </p>
  );
}

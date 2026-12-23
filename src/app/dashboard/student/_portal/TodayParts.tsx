"use client";
// What Today has that a class's Homework does not (founder, 2026-12-22): the next workshop, with its
// Register button, the exam banner's "due" with a small Start anyway, and the way back to a level check
// left half way.
import kit from "@/components/portal-kit/kit.module.css";
import lib from "./library.module.css";
import styles from "./todayParts.module.css";
import type { Begun } from "@/lib/portal/begun";
import { LEVEL_CHECK } from "@/lib/student/quiz-routes";
import { cut } from "./homeworkMotion";
import { Say } from "./settingsControls";
import { useSpot, useWorkshops } from "./Workshops";

/** The next workshop: its name, its day and time, and the way in. Drawn twice, once for each screen
 *  size, because on a phone it sits below the day's tasks; CSS shows one. */
export function NextWorkshop({ where }: { where: "side" | "foot" }) {
  const next = useWorkshops().find((w) => w.kind !== "office_hours");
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

function Spot({ workshop }: { workshop: ReturnType<typeof useWorkshops>[number] }) {
  const { inIt, busy, said, join, press } = useSpot(workshop);
  return (
    <>
      <b>{workshop.topic}</b>
      <span>
        {workshop.day}, {workshop.time}
      </span>
      {join ? (
        <a className={kit.go} href={join} target="_blank" rel="noopener noreferrer">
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
      {said && <Say tone="problem">{said}</Say>}
    </>
  );
}

/** The three or four skills the plan is about this week (founder, 2026-12-22: shown to the student). */
export function FocusLine({ skills }: { skills?: readonly string[] }) {
  if (!skills?.length) return null;
  return (
    <p className={styles.focus}>
      <b>This week</b>
      {skills.map((name) => (
        <span key={name}>{name}</span>
      ))}
    </p>
  );
}

/** A level check left half way: it leads the page, because the plan is worked out from it. It opens on
 *  the question they left. */
export function LevelCheckLeft({ answered, total }: Begun) {
  return (
    <section className={`${lib.glass} ${styles.check}`} aria-label="Level check">
      <p>
        <b>Finish your level check</b>
        <span>
          {answered} of {total}
        </span>
      </p>
      <i aria-hidden="true">
        <i style={{ width: `${Math.round((answered / total) * 100)}%` }} />
      </i>
      <a className={kit.go} href={LEVEL_CHECK.path}>
        Keep going
      </a>
    </section>
  );
}

/** The day is done: Endless mode for a student who wants more. Never counted as work left. */
export function MoreEndless({
  onPlay,
}: {
  onPlay: (section: "Reading and Writing" | "Math") => void;
}) {
  return (
    <section className={`${lib.glass} ${styles.more}`} aria-label="Want more?">
      <p>
        <b>Want more?</b> Play Endless mode until three misses.
      </p>
      {(["Reading and Writing", "Math"] as const).map((section) => (
        <button key={section} type="button" className={kit.quiet} onClick={() => onPlay(section)}>
          {section}
        </button>
      ))}
    </section>
  );
}

/** "Due Saturday, 4d 13h", and a way to start it early: an exam on the plan is never locked. */
export function ExamDue({ due, now, onStart }: { due: Date; now: number; onStart: () => void }) {
  const t = cut(due.getTime() - now);
  return (
    <div className={styles.due}>
      <p>
        <small>
          Due{" "}
          {t.days >= 6
            ? due.toLocaleDateString("en-US", { month: "short", day: "numeric" })
            : due.toLocaleDateString("en-US", { weekday: "long" })}
        </small>
        {/* the server and the browser read the time a moment apart */}
        <b suppressHydrationWarning>
          {t.days ? `${t.days}d ${t.hours}h` : `${t.hours}h ${t.minutes}m`}
        </b>
      </p>
      <button type="button" onClick={onStart}>
        Start anyway
      </button>
    </div>
  );
}

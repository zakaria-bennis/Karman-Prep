"use client";
// What Today has that a class's Homework does not (founder, 2026-12-22): the next workshop, with its
// Register button, when the exam is due, and the way back to a level check
// left half way.
import kit from "@/components/portal-kit/kit.module.css";
import lib from "./library.module.css";
import styles from "./todayParts.module.css";
import type { Begun } from "@/lib/portal/begun";
import { isLocked } from "@/lib/portal/locks";
import { MATCHING_WORDS, waitingLines } from "@/lib/portal/placement-pending";
import { LEVEL_CHECK } from "@/lib/student/quiz-routes";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { Ticker } from "./HomeworkBuddy";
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

/** The words under the character. A Private student without a tutor reads his words, when the call is, or the way
 *  to pick one (founder, 2026-12-30); anyone else, `lines` in turn. */
export function TodayWords({ lines, today }: { lines: string[]; today: boolean }) {
  const data = usePortalData();
  const wait = data?.tutorWait;
  const W = PRIVATE_ORDER.wait;
  // a Cohort student not in a class yet reads it first, before what there is to do meanwhile
  const first =
    data?.placementPending && today && ![MATCHING_WORDS, UNREAD_WORDS].includes(lines[0]);
  if (!wait || !today) return <Ticker lines={first ? [MATCHING_WORDS, ...lines] : lines} />;
  return (
    <div className={styles.tutorWait}>
      <b>{W.title}</b>
      {wait.line && <p>{wait.line}</p>}
      {wait.pick ? (
        <a className={kit.go} href="/call?paid=1">
          {W.pick}
        </a>
      ) : (
        wait.mine && <a href="/call?c=mine">{W.change}</a>
      )}
    </div>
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
      {(said || inIt === null) && <Say tone="problem">{said ?? UNREAD_WORDS}</Say>}
    </>
  );
}

/** A level check left half way: it leads the page, because the plan is worked out from it. It opens on
 *  the first question with no answer yet (RunPlayer.tsx). */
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

/** "Due Saturday 4d 13h", under the exam's name. */
export function ExamDue({ due, now }: { due: Date; now: number }) {
  const t = cut(due.getTime() - now);
  return (
    <p className={styles.due}>
      <span>
        Due{" "}
        {t.days >= 6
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

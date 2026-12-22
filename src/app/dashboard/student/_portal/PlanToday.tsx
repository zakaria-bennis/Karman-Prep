"use client";
// The study plan's next day (founder, 2026-12-21: the home page shows the plan and a student can
// start following it). It is drawn twice: as a card on the Library's home, under the Challenge card
// (`home`), and at the top of Today inside a side. Each piece of work is a row like Today's own: a
// skill with its level gem, the full-length exam, or the review after it, with how long it takes
// and Start.
// A Free student follows it until their free questions are used; then Start opens the offer
// (upgradeStore, the same sheet as everywhere). Which day and which skills: plan-today.ts.
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { EXAM_MINUTES, dayTitle, minutesText } from "@/components/quiz-flows/level-check-plan";
import { isLocked } from "@/lib/portal/locks";
import { readStudyChoice } from "@/lib/portal/study-choice";
import { GoButton } from "./GoButton";
import lib from "./library.module.css";
import { LevelGem } from "./LevelGem";
import { nextPlanDay } from "./plan-today";
import { usePortalData } from "./portalData";
import styles from "./practice.module.css";
import { askUpgrade } from "./upgradeStore";

const skillHref = (id: string) => `/dashboard/student?page=library&skill=${encodeURIComponent(id)}`;

export function PlanToday({ examTile, home = false }: { examTile: ReactNode; home?: boolean }) {
  const real = usePortalData();
  const router = useRouter();
  const next = useMemo(
    () =>
      real
        ? nextPlanDay({
            choice: readStudyChoice(real.prefs),
            facts: real.skills,
            testDate: real.testDate,
            now: new Date(),
          })
        : null,
    [real]
  );
  if (!real || !next) return null;
  const { day } = next;
  const out = isLocked("questions", real.planId, real.access);
  /** Opens the work, or the offer once Free's questions are used. */
  const go = (href: string) => () => {
    if (out) {
      askUpgrade("questions");
      return false;
    }
    router.push(href);
  };
  const each = Math.max(5, Math.round(day.minutes / Math.max(1, day.skills.length) / 5) * 5);
  const rows =
    day.kind === "practice"
      ? day.skills.map((k) => ({
          key: k.id,
          tile: <LevelGem level={real.skills[k.name]?.level ?? 0} size={40} />,
          name: k.name,
          minutes: each,
          href: skillHref(k.id),
        }))
      : [
          {
            key: day.kind,
            tile: examTile,
            name: dayTitle(day),
            minutes: day.kind === "exam" ? EXAM_MINUTES : day.minutes,
            href: day.kind === "exam" ? "/learn/tests" : "/dashboard/student?page=mistakes",
          },
        ];
  const mine = next.today ? "Today's plan" : `${next.when}'s plan`;
  const list = (
    <ul aria-label={next.today ? "Your plan today" : `Your plan, ${next.when}`}>
      {rows.map((row) => (
        <li key={row.key} className={styles.task}>
          <span className={styles.planTile}>{row.tile}</span>
          <span className={styles.taskWords}>
            <b>{row.name}</b>
            <span>
              {/* a phone's card has no room for its heading: the line says whose work this is */}
              {home && <i className={styles.planPhone}>{mine}, </i>}
              {minutesText(row.minutes)}
            </span>
          </span>
          <GoButton label={`Start ${row.name}`} onDone={go(row.href)}>
            Start
          </GoButton>
        </li>
      ))}
    </ul>
  );
  if (home)
    return (
      <section
        className={`${lib.glass} ${styles.planCard}`}
        aria-label="Your study plan"
        data-plan-card
      >
        <h2>
          Your plan <small>{next.when}</small>
        </h2>
        {list}
      </section>
    );
  return (
    <>
      {!next.today && <p className={styles.planWhen}>Next in your plan: {next.when}</p>}
      {list}
    </>
  );
}

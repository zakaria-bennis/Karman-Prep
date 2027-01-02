"use client";

// The next session, across the top of Today: the same painted place its student sees on their Schedule for
// this session (pictureFor, seeded by its start), when it is, and the skills to teach (not on a phone). Join
// Meeting is one button; a press anywhere else opens the student's page. The two lie side by side in the page,
// not one inside the other, so each is reached by keyboard and read out by its own name.
import type { ReactNode } from "react";
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { pictureFor } from "@/app/dashboard/student/_portal/scenes/photos";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { skyOf } from "@/app/dashboard/student/_portal/scheduleData";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { useWhen } from "./useWhen";
import s from "./today.module.css";

export interface Lesson {
  name: string;
  section: string;
}

export function NextBanner({
  next,
  now,
  lessons,
  open,
  children,
}: {
  next: TutorSession | null;
  now: number;
  /** What to teach at it. Null: still being read, and its place is kept. */
  lessons: Lesson[] | null;
  /** Where a press on the card goes; null when the student is no longer on the roster. */
  open: { label: string; go: () => void } | null;
  /** Join Meeting. */
  children?: ReactNode;
}) {
  const at = next ? Date.parse(next.start) : now;
  const { known, clock, dayWord } = useWhen();
  // the sky of that hour where the tutor is, which the browser alone can say
  const mounted = useMounted();
  const sky = mounted ? skyOf(at) : null;
  const begun = !!next && at <= now;
  return (
    <section className={s.next} aria-label={next ? `Next: ${next.who}` : "Next session"}>
      {sky && (
        <PhotoScene photo={pictureFor(at, sky)} night={sky === "night"} className={s.scene} />
      )}
      {open && (
        <button type="button" className={s.whole} aria-label={open.label} onClick={open.go} />
      )}
      <div className={s.nextWords}>
        <h2>{next ? next.who : "Nothing booked"}</h2>
        {next && (
          <p data-wait={!known || undefined}>
            {begun
              ? Date.parse(next.end) <= now
                ? `${clock(next.start)} to ${clock(next.end)}`
                : `Now, until ${clock(next.end)}`
              : `${dayWord(next.start, now)}, ${clock(next.start)}`}
          </p>
        )}
        {next && (lessons === null || lessons.length > 0) && (
          <ul className={s.lessons} aria-label="Next lesson">
            {(lessons ?? []).map((l) => (
              <li key={l.name} data-kind={l.section === "Math" ? "math" : "rw"}>
                {l.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {next && <div className={s.nextGo}>{children}</div>}
    </section>
  );
}

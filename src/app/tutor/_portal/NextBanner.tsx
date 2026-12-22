"use client";

// The next session, across the top of Today where the student's Homework has the exam: the same
// painted place its student sees on their Schedule for this session (pictureFor, seeded by its start),
// a clock counting down to it, the skills to teach, and one button. Ten minutes before, the button
// starts the meeting.
import type { ReactNode } from "react";
import hw from "@/app/dashboard/student/_portal/homework.module.css";
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { pictureFor } from "@/app/dashboard/student/_portal/scenes/photos";
import { skyOf } from "@/app/dashboard/student/_portal/scheduleData";
import { cut, two } from "@/app/dashboard/student/_portal/homeworkMotion";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { clock, dayWord } from "./tutorData";
import s from "./today.module.css";

export interface Lesson {
  name: string;
  section: string;
}

export function NextBanner({
  next,
  now,
  lessons,
  children,
}: {
  next: TutorSession | null;
  now: number;
  /** What to teach at it. Null: still being read, and its place is kept. */
  lessons: Lesson[] | null;
  children?: ReactNode;
}) {
  const at = next ? Date.parse(next.start) : now;
  const sky = skyOf(at);
  const left = cut(at - now);
  const begun = !!next && at <= now;
  const tiles: [string, string][] = left.days
    ? [
        [String(left.days), left.days === 1 ? "day" : "days"],
        [two(left.hours), "hours"],
        [two(left.minutes), "min"],
      ]
    : [
        [two(left.hours), "hours"],
        [two(left.minutes), "min"],
        [two(left.seconds), "sec"],
      ];
  return (
    <section
      className={`${hw.exam} ${s.next}`}
      aria-label={next ? `Next: ${next.who}` : "Next session"}
    >
      <PhotoScene photo={pictureFor(at, sky)} night={sky === "night"} className={s.scene} />
      <div className={s.nextWords}>
        <h2>{next ? next.who : "Nothing booked"}</h2>
        {next && (
          <p>
            {dayWord(next.start, now)}, {clock(next.start)} to {clock(next.end)}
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
      {next && (
        <div className={s.nextEnd}>
          {begun ? (
            <b className={s.nowOn}>On now</b>
          ) : (
            <div
              className={hw.clock}
              role="timer"
              aria-label={`Starts in ${tiles.map((t) => t.join(" ")).join(" ")}`}
            >
              {tiles.map(([n, word]) => (
                <span key={word}>
                  <b>{n}</b>
                  {word}
                </span>
              ))}
            </div>
          )}
          <div className={s.nextGo}>{children}</div>
        </div>
      )}
    </section>
  );
}

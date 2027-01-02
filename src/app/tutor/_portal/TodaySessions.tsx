"use client";

// The rest of today's sessions, under the one on the banner (NextBanner.tsx), each with its hour, who it is with,
// the first skill to teach and Join at its right.
import type { TutorSession } from "@/lib/tutor-portal/types";
import type { Go } from "./go";
import { Join } from "./Join";
import { daysFrom, useStudentById } from "./tutorData";
import { useWhen } from "./useWhen";
import s from "./today.module.css";

/** Today's that are not over, without the one on the banner: when that one ends, the next takes its place there
 *  and leaves this list. */
export function restOfToday(
  all: readonly TutorSession[],
  next: TutorSession | null,
  now: number,
  /** Past their end and still being held. */
  held: readonly string[] = [],
  /** The tutor's own clock (useWhen.ts). */
  day: (iso: string, now: number) => number = daysFrom
): TutorSession[] {
  return all.filter(
    (x) =>
      x !== next &&
      x.status === "scheduled" &&
      (Date.parse(x.end) > now || held.includes(x.id)) &&
      day(x.start, now) <= 0
  );
}

export function SessionRow({ of, onGo, skill }: { of: TutorSession; onGo: Go; skill?: string }) {
  const { clock } = useWhen();
  const clerk = useStudentById()(of.studentId)?.clerkId;
  // a session of a student no longer on the roster has nowhere to go: it reads, but does not press
  const to =
    of.kind === "class" && of.cohortId ? { class: of.cohortId } : clerk ? { student: clerk } : null;
  return (
    <li className={s.session}>
      <button type="button" className={s.who} disabled={!to} onClick={() => to && onGo(to)}>
        <time dateTime={of.start}>{clock(of.start)}</time>
        <span>
          <b>{of.who}</b>
          {skill && <small>{skill}</small>}
        </span>
      </button>
      <Join of={of} onGo={onGo} />
    </li>
  );
}

export function TodaySessions({
  rest,
  anyToday,
  onGo,
  skillOf,
}: {
  rest: readonly TutorSession[];
  /** One is on the banner, or is over: there are no more after it. */
  anyToday: boolean;
  onGo: Go;
  skillOf: (x: TutorSession) => string | undefined;
}) {
  if (rest.length === 0)
    return (
      <p className={s.noMore}>{anyToday ? "No more sessions today." : "No sessions today."}</p>
    );
  return (
    <ul>
      {rest.map((x) => (
        <SessionRow key={x.id} of={x} onGo={onGo} skill={skillOf(x)} />
      ))}
    </ul>
  );
}

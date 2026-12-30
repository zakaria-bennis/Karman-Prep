"use client";

// Today's sessions, each with its hour, who it is with, the first skill to teach and Join at its right. A day
// with few is filled with the next ones of the week, each under its day.
import type { TutorSession } from "@/lib/tutor-portal/types";
import { Empty } from "./Bits";
import type { Go } from "./go";
import { Join } from "./Join";
import { clock, dayWord, daysFrom, useStudentById } from "./tutorData";
import s from "./today.module.css";

/** The sessions shown when today has fewer. */
export const FILL = 6;

/** Those not over: all of today's, then the week's until there are six. */
export function sessionsShown(all: readonly TutorSession[], now: number): TutorSession[] {
  const ahead = all.filter(
    (x) =>
      x.status === "scheduled" &&
      Date.parse(x.end) > now &&
      Date.parse(x.start) < now + 7 * 86_400_000
  );
  const today = ahead.filter((x) => daysFrom(x.start, now) <= 0).length;
  return ahead.slice(0, Math.max(today, FILL));
}

export function SessionRow({
  of,
  onGo,
  now,
  skill,
}: {
  of: TutorSession;
  onGo: Go;
  now: number;
  skill?: string;
}) {
  const clerk = useStudentById()(of.studentId)?.clerkId;
  // a session of a student no longer on the roster has nowhere to go: it reads, but does not press
  const to =
    of.kind === "class" && of.cohortId ? { class: of.cohortId } : clerk ? { student: clerk } : null;
  const day = dayWord(of.start, now);
  return (
    <li className={s.session}>
      <button type="button" className={s.who} disabled={!to} onClick={() => to && onGo(to)}>
        <time dateTime={of.start}>
          {clock(of.start)}
          {day !== "Today" && <small>{day}</small>}
        </time>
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
  shown,
  now,
  onGo,
  skillOf,
}: {
  shown: readonly TutorSession[];
  now: number;
  onGo: Go;
  skillOf: (x: TutorSession) => string | undefined;
}) {
  if (shown.length === 0)
    return <Empty title="No sessions this week" line="They show here with a button to join." />;
  return (
    <ul>
      {shown.map((x) => (
        <SessionRow key={x.id} of={x} onGo={onGo} now={now} skill={skillOf(x)} />
      ))}
    </ul>
  );
}

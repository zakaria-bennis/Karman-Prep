"use client";
// On Homework, for a student whose school class meets on Zoom: the class, when it meets next on their own
// clock, and Join (founder, 2026-12-30). A class with no link shows nothing. The button is the bright one
// while the class is on, from ten minutes before; at other times it is there, and quiet.
import { useEffect, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { meetingWords, nextMeeting } from "@/lib/school/meeting-times";
import lib from "./library.module.css";
import { usePortalData } from "./portalData";
import { NameForClass } from "./SchoolClass";
import { PlanEnded } from "./PlanEnded";
import { SchoolEnding } from "./SchoolEnding";
import styles from "./classMeetings.module.css";

const TICK_MS = 20_000;

function ClassMeetings() {
  const meetings = usePortalData()?.meetings ?? [];
  // the time is said on the student's own clock, which only their browser knows
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  if (!meetings.length) return null;
  const soonest = [...meetings]
    .map((m) => ({ ...m, next: nextMeeting(m.meeting, now ?? Date.now()) }))
    .sort((a, b) => a.next.start - b.next.start);
  return (
    <ul className={styles.meetings} aria-label="Live classes">
      {soonest.map(({ classId, name, teacher, meeting, next }) => (
        <li key={classId} className={lib.glass}>
          <span>
            <b>{name}</b>
            <small>
              {now === null ? "\u00a0" : next.on ? "On now" : meetingWords(next.start, now)}
              {teacher && now !== null && `, with ${teacher}`}
            </small>
          </span>
          <a
            className={next.on ? kit.go : kit.quiet}
            href={meeting.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Join ${name} on Zoom`}
          >
            Join on Zoom
          </a>
        </li>
      ))}
    </ul>
  );
}

/** What a school class puts at the top of Homework: that its time is ending (or a plan of their own has ended), its live classes, and a name for its teacher. */
export const FromClass = () => (
  <div className={styles.fromClass} data-from-class>
    <PlanEnded />
    <SchoolEnding />
    <ClassMeetings />
    <NameForClass />
  </div>
);

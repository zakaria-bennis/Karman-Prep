"use client";
// The teacher's own way into a class on Zoom, the link their students Join with. On the class's page it is always
// there; on Today only from half an hour before the class until it ends.
import { useEffect, useState } from "react";
import { meetingWords, nextMeeting, type Meeting } from "@/lib/school/meeting-times";
import { ON_SKY } from "./btn";

const TICK_MS = 20_000;
const BEFORE_MS = 30 * 60_000;

export function OpenZoom({
  classes,
  soon = false,
}: {
  classes: readonly { id: string; name: string; meeting: Meeting | null }[];
  /** Only a class that is on or about to be, said by its name. */
  soon?: boolean;
}) {
  // the hour is the teacher's own, which only their browser knows
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return classes.map(({ id, name, meeting }) => {
    if (!meeting) return null;
    const next = now === null ? null : nextMeeting(meeting, now);
    if (soon && (!next || next.start - now! > BEFORE_MS)) return null;
    return (
      <a
        key={id}
        className={ON_SKY}
        href={meeting.url}
        target="_blank"
        rel="noreferrer"
        title={next ? (next.on ? "On now" : meetingWords(next.start, now!)) : undefined}
        aria-label={`Open ${name} on Zoom`}
      >
        {soon ? `Open ${name} on Zoom` : "Open Zoom"}
      </a>
    );
  });
}

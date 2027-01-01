"use client";

// The parent's page left open is read again when it is looked at again, and each minute while a session is on: one the
// tutor ended early said "Now" until a reload (2027-01-01).
import { useEffect, useRef } from "react";

const MINUTE = 60_000;

/** `data`: what the page shows, new after each read. `sessions`: those not over when it was read. */
export function useFresh(
  data: unknown,
  sessions: readonly { startsAt: string; endsAt: string }[],
  refresh: () => void
) {
  const read = useRef(0);
  const ahead = useRef(sessions);
  useEffect(() => {
    read.current = Date.now();
    ahead.current = sessions;
  }, [data, sessions]);
  useEffect(() => {
    const look = () => {
      if (document.hidden || Date.now() - read.current < MINUTE) return;
      // counted from the asking, so a slow answer is not asked for twice
      read.current = Date.now();
      refresh();
    };
    const on = () =>
      ahead.current.some(
        (s) => Date.parse(s.startsAt) <= Date.now() && Date.now() <= Date.parse(s.endsAt) + MINUTE
      );
    const each = window.setInterval(() => on() && look(), MINUTE);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(each);
      document.removeEventListener("visibilitychange", look);
    };
  }, [refresh]);
}

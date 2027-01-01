"use client";

// The parent's page left open is read again when it is looked at again, and each minute while a session is on: one the
// tutor ended early said "Now" until a reload (2027-01-01). So is Chat while it is open: an answer came only with a
// reload (2027-01-01).
import { useEffect, useRef } from "react";

const MINUTE = 60_000;
/** The least time between two reads in a chat, and after an answer that came late in the minute. */
const SOON = 15_000;

/** `data`: what the page shows, new after each read. `sessions`: those not over when it was read. */
export function useFresh(
  data: unknown,
  sessions: readonly { startsAt: string; endsAt: string }[],
  refresh: () => void,
  /** Chat is the page shown. */
  chatting = false
) {
  const read = useRef(0);
  const ahead = useRef(sessions);
  useEffect(() => {
    read.current = Date.now();
    ahead.current = sessions;
  }, [data, sessions]);
  useEffect(() => {
    const look = (least: number) => {
      if (document.hidden || Date.now() - read.current < least) return;
      // counted from the asking, so a slow answer is not asked for twice
      read.current = Date.now();
      refresh();
    };
    const on = () =>
      ahead.current.some(
        (s) => Date.parse(s.startsAt) <= Date.now() && Date.now() <= Date.parse(s.endsAt) + MINUTE
      );
    const back = () => look(chatting ? SOON : MINUTE);
    const each = window.setInterval(() => (chatting || on()) && look(SOON), MINUTE);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      window.clearInterval(each);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [refresh, chatting]);
}

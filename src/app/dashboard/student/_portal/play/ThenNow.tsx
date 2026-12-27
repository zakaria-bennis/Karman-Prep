"use client";
// A question the student missed the last time, on an ending's row (founder, 2026-12-25: "instead of saying it, show
// it"): that day's miss, joined to how it went today. Only for one that was missed then, whether it is right today or
// missed again; one that was right before, or is new, keeps its plain mark. As the row lights up, the old miss comes in,
// the line runs across to today, and today's mark lands.
import t from "./thenNow.module.css";

const CHECK = "M5 12.5l4.5 4.5L19 7.5";
const CROSS = "M7 7l10 10M17 7L7 17";

/** The day it was missed, on the student's own clock: "Dec 9", or "Earlier" for one missed today. */
export function dayOf(at: string, now = new Date()): string {
  const day = new Date(at);
  return day.toDateString() === now.toDateString()
    ? "Earlier"
    : day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function Mark({ path }: { path: string }) {
  return (
    <i>
      <svg viewBox="0 0 24 24">
        <path d={path} />
      </svg>
    </i>
  );
}

export function ThenNow({ missedAt, ok }: { missedAt: string; ok: boolean }) {
  return (
    <span className={t.path} data-then-now aria-hidden="true">
      <span className={t.then}>
        <Mark path={CROSS} />
        <small>{dayOf(missedAt)}</small>
      </span>
      <span className={t.line} />
      <span className={t.now}>
        <Mark path={ok ? CHECK : CROSS} />
        <small>Today</small>
      </span>
    </span>
  );
}

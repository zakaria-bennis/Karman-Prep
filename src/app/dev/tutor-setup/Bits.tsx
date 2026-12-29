"use client";

// What every design is drawn with: the four services' own icons, the mark for a state, and the two pictures of
// what connecting brings.
import {
  AppleCalendarLogo,
  GoogleCalendarLogo,
} from "@/app/dashboard/student/_portal/ScheduleLogos";
import type { CheckState, Link, Service } from "./model";
import s from "./shared.module.css";

/** Zoom's and Outlook's icons are from the open svgl.app library, as Google Calendar's is. */
export function Logo({ of, size = 32 }: { of: Service; size?: number }) {
  return (
    <span
      className={s.logo}
      data-of={of}
      style={{ width: size, height: size, borderRadius: size * 0.23 }}
      aria-hidden="true"
    >
      {of === "google" ? (
        <GoogleCalendarLogo size={size} />
      ) : of === "apple" ? (
        <AppleCalendarLogo size={size} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/brand/connections/${of === "zoom" ? "zoom" : "outlook"}.svg`}
          width={size}
          height={size}
          alt=""
        />
      )}
    </span>
  );
}

/** On, off, being looked at, or not yet. */
export function Mark({ state, size = 22 }: { state: CheckState; size?: number }) {
  return (
    <svg
      className={s.mark}
      data-state={state}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <circle cx={12} cy={12} r={10} />
      {state === "on" && <path d="M7.5 12.4l3 3 6-6.6" />}
      {state === "off" && <path d="M12 7v6M12 16.6v.1" />}
      {state === "looking" && <path className={s.turn} d="M12 2a10 10 0 0 1 10 10" />}
    </svg>
  );
}

export const STATE_WORD: Record<Link["health"], string> = {
  off: "Not connected",
  waiting: "Waiting",
  ok: "Connected",
  unsure: "Couldn't check just now",
  fix: "Needs you",
  checking: "Checking",
};
const MARK: Record<Link["health"], CheckState> = {
  off: "later",
  waiting: "later",
  ok: "on",
  unsure: "later",
  fix: "off",
  checking: "looking",
};

export function State({ of }: { of: Link["health"] }) {
  return (
    <span className={s.state} data-health={of} role="status">
      <Mark state={MARK[of]} size={20} />
      {STATE_WORD[of]}
    </span>
  );
}

const SAID = [
  ["Priya", "How do you know it has one solution?"],
  ["Ethan", "The line only touches the curve once."],
  ["Priya", "Right. So what does k have to be?"],
  ["Ethan", "Nine, because then the two sides match."],
  ["Priya", "Perfect. Try the next one without me."],
];

/** A session's transcript, as it reaches Karman. */
export function TranscriptPicture() {
  return (
    <div className={s.picture} aria-hidden="true">
      <p className={s.pictureHead}>
        <b>SAT with Ethan</b>
        <span>Tuesday, 4:00 PM</span>
      </p>
      {SAID.map(([who, words], i) => (
        <p key={words} className={s.said} style={{ animationDelay: `${0.12 + i * 0.14}s` }}>
          <b>{who}</b>
          {words}
        </p>
      ))}
    </div>
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const EVENTS = [
  { day: 1, at: 1, long: 2, name: "Ethan" },
  { day: 2, at: 3, long: 2, name: "Maya" },
  { day: 3, at: 1, long: 2, name: "Ethan" },
  { day: 4, at: 2, long: 3, name: "Leo" },
];

/** A week of the tutor's own calendar with Karman's sessions in it. */
export function WeekPicture({ empty = false }: { empty?: boolean }) {
  return (
    <div className={`${s.picture} ${s.week}`} data-empty={empty || undefined} aria-hidden="true">
      {WEEK.map((d, i) => (
        <b key={d} style={{ gridColumn: i + 1, gridRow: 1 }}>
          {d}
        </b>
      ))}
      {WEEK.map((d, i) => (
        <i key={d} style={{ gridColumn: i + 1, gridRow: "2 / 8" }} />
      ))}
      {!empty &&
        EVENTS.map((e, i) => (
          <span
            key={`${e.day} ${e.name}`}
            style={{
              gridColumn: e.day + 1,
              gridRow: `${e.at + 1} / span ${e.long}`,
              animationDelay: `${0.1 + i * 0.08}s`,
            }}
          >
            SAT
            <em>{e.name}</em>
          </span>
        ))}
    </div>
  );
}

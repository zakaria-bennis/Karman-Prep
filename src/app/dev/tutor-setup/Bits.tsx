"use client";

// What the setup and every Connections design are drawn with: the services' own icons and the mark for a state.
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

// What Connections and the setup are drawn with: the services' own icons and the mark for a state.
import {
  AppleCalendarLogo,
  GoogleCalendarLogo,
} from "@/app/dashboard/student/_portal/ScheduleLogos";
import type { Service } from "@/lib/tutor-connections/health";
import s from "./marks.module.css";

/** Zoom's and Outlook's icons are from the open svgl.app library, as Google Calendar's is. */
export function Logo({ of, size = 36 }: { of: Service; size?: number }) {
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

/** Done, wrong, being looked at, or not known yet. */
export type MarkState = "on" | "off" | "looking" | "later";

export function Mark({ state, size = 22 }: { state: MarkState; size?: number }) {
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

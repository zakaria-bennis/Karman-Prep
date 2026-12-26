// The admin menu's pictures, drawn in the student portal's sticker hand (stickers.tsx): a soft wash,
// a 1.6 stroke, one color of their own, and a piece that stirs when the row is pointed at
// (data-move, animated by the student shell's CSS). The student's own Settings and More stickers are
// reused as they are.
import type { ReactNode } from "react";
import { Sticker } from "@/app/dashboard/student/_portal/stickers";
import type { AdminPlace } from "./nav";

const WASH = { fill: "currentColor", fillOpacity: 0.13 } as const;
const GREEN = "#2f9e6f";
const GOLD = "#e3a21a";
const BLUE = "#4f7fc4";
const RED = "#c8553d";
const PURPLE = "#7a5cc4";
const ORANGE = "#d9772b";
const TEAL = "#2a9d9a";

const ART: Partial<Record<AdminPlace, ReactNode>> = {
  // a sun coming up over a line: the day
  today: (
    <>
      <circle cx="12" cy="14" r="5" {...WASH} stroke="none" />
      <path d="M7 14a5 5 0 0 1 10 0" stroke={GOLD} strokeWidth="1.9" />
      <path d="M3.5 17.5h17" />
      <g data-move="pop">
        <path d="M12 4.5v2.2M5.6 7.6l1.5 1.5M18.4 7.6l-1.5 1.5" stroke={GOLD} />
      </g>
    </>
  ),
  // two heads, one in front of the other
  people: (
    <>
      <circle cx="15.5" cy="8.5" r="2.8" {...WASH} />
      <path d="M11.5 19a4 4 0 0 1 8 0" {...WASH} />
      <circle data-move="pop" cx="9" cy="9.5" r="3.2" fill={BLUE} fillOpacity="0.3" stroke={BLUE} />
      <path d="M3.8 20a5.2 5.2 0 0 1 10.4 0" stroke={BLUE} />
    </>
  ),
  // bars rising, the last one green
  money: (
    <>
      <rect x="4" y="12" width="3.6" height="7.5" rx="1" {...WASH} />
      <rect x="10.2" y="8.5" width="3.6" height="11" rx="1" {...WASH} />
      <rect
        data-move="pop"
        x="16.4"
        y="4.5"
        width="3.6"
        height="15"
        rx="1"
        fill={GREEN}
        fillOpacity="0.35"
        stroke={GREEN}
      />
    </>
  ),
  // a small group around a table
  classes: (
    <>
      <rect x="6" y="12" width="12" height="6.5" rx="2" {...WASH} />
      <circle cx="7" cy="7.5" r="2" />
      <circle
        data-move="pop"
        cx="12"
        cy="6.5"
        r="2"
        fill={PURPLE}
        fillOpacity="0.3"
        stroke={PURPLE}
      />
      <circle cx="17" cy="7.5" r="2" />
    </>
  ),
  // a lesson on a screen, with someone in it teaching
  workshops: (
    <>
      <rect x="3.5" y="4.500" width="17" height="12" rx="2.4" {...WASH} />
      <path d="M8.500 20h7M12 16.500V20" />
      <g data-move="pop">
        <circle cx="12" cy="8.900" r="1.900" fill={ORANGE} fillOpacity="0.3" stroke={ORANGE} />
        <path d="M8.600 14.200a3.400 3.400 0 0 1 6.800 0" stroke={ORANGE} />
      </g>
    </>
  ),
  // one chair facing one chair: 1:1
  private: (
    <>
      <circle cx="12" cy="12" r="8" {...WASH} stroke="none" />
      <circle cx="8.5" cy="10" r="2.2" />
      <circle
        data-move="pop"
        cx="15.5"
        cy="10"
        r="2.2"
        fill={TEAL}
        fillOpacity="0.3"
        stroke={TEAL}
      />
      <path d="M5.5 17a3 3 0 0 1 6 0M12.5 17a3 3 0 0 1 6 0" />
    </>
  ),
  // a schoolhouse with a flag
  schools: (
    <>
      <path d="M4.5 11 12 6l7.5 5v8.5h-15Z" {...WASH} />
      <rect x="10" y="14" width="4" height="5.5" rx="0.8" />
      <path d="M12 6V2.8" />
      <path data-move="flag" d="M12 2.8h4l-1 1.2 1 1.2h-4" fill={RED} stroke={RED} />
    </>
  ),
  // a question card with a tick
  questions: (
    <>
      <rect x="4.5" y="3.5" width="15" height="17" rx="2.6" {...WASH} />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.5" />
      <circle cx="12" cy="16.5" r="0.4" fill="currentColor" />
      <path data-move="pop" d="m14.5 18 1.6 1.6 3.4-3.6" stroke={GREEN} strokeWidth="1.9" />
    </>
  ),
  // a shield: the guarantee
  claims: (
    <>
      <path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6Z" {...WASH} />
      <path data-move="pop" d="m8.8 12 2.2 2.2 4.2-4.4" stroke={GOLD} strokeWidth="1.9" />
    </>
  ),
  // an envelope with a dot: someone wrote in
  leads: (
    <>
      <rect x="3.5" y="6" width="17" height="12.5" rx="2.6" {...WASH} />
      <path d="m4 7.5 8 6 8-6" />
      <circle data-move="pop" cx="19" cy="6" r="2.6" fill={RED} stroke="none" />
    </>
  ),
  // the tutor's answer, with the switch that turns it on
  ai: (
    <>
      <path
        d="M6 4h12a2.500 2.500 0 0 1 2.500 2.500v8A2.500 2.500 0 0 1 18 17h-6l-4 3.500V17H6a2.500 2.500 0 0 1-2.500-2.500v-8A2.500 2.500 0 0 1 6 4Z"
        {...WASH}
      />
      <rect x="7.500" y="7.900" width="9" height="5.200" rx="2.600" stroke={TEAL} />
      <circle data-move="pop" cx="13.900" cy="10.500" r="1.300" fill={TEAL} stroke={TEAL} />
    </>
  ),
  // a paper plane on its way
  emails: (
    <>
      <path d="M3.500 11.500 20.500 4 15 20l-3.800-6.700Z" {...WASH} />
      <path data-move="pop" d="M11.200 13.300 20.500 4" stroke={BLUE} strokeWidth="1.900" />
    </>
  ),
};

export function AdminIcon({ place, size = 26 }: { place: AdminPlace | "more"; size?: number }) {
  if (place === "settings" || place === "more") return <Sticker name={place} size={size} />;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ART[place]}
    </svg>
  );
}

// The tutor portal's menu icons, drawn in the student portal's family (stickers.tsx): a 24 grid, one
// line weight (1.6) with round ends, a faint wash inside each main shape and one color of its own.
// Chat, Schedule and Homework are the student portal's own pictures, so the two portals share them.
import type { ReactNode } from "react";
import { Sticker } from "@/app/dashboard/student/_portal/stickers";

export type TutorPage =
  | "today"
  | "students"
  | "schedule"
  | "homework"
  | "statuses"
  | "chat"
  | "pay"
  | "code"
  | "account";

const WASH = { fill: "currentColor", fillOpacity: 0.13 } as const;
const SUN = "#f2a93b";
const VIOLET = "#7d6bd8";
const GOLD = "#e3a21a";
const ROSE = "#e8588a";

const ART: Partial<Record<TutorPage, ReactNode>> = {
  // the sun coming up over the day's first line: Today. Hovered, it rises a little.
  today: (
    <>
      <path d="M3 17.500h18" />
      <g data-move="pop">
        <path d="M7 17.500a5 5 0 0 1 10 0Z" fill={SUN} fillOpacity="0.85" stroke={SUN} />
        <path d="M12 7.200v1.800M5.600 10l1.300 1.200M18.400 10l-1.300 1.200" stroke={SUN} />
      </g>
      <path d="M6 20.500h12" strokeOpacity="0.6" />
    </>
  ),
  // two people: the one in front whole, the one behind only where they show, so no line crosses another.
  // The For tutors page gives them a color of their own (--mark)
  students: (
    <>
      <path d="M15.300 4.900a3.300 3.300 0 0 1 0 6.400" />
      <path d="M17.200 14.300c2.400.7 3.900 2.700 4.200 5.700" />
      <circle
        data-move="pop"
        cx="9"
        cy="8.100"
        r="3.600"
        fill="var(--mark, #2f9e6f)"
        fillOpacity="0.45"
      />
      <path
        d="M2.600 20c.5-3.900 2.900-6 6.400-6s5.900 2.100 6.400 6Z"
        fill="var(--mark, #2f9e6f)"
        fillOpacity="0.45"
      />
    </>
  ),
  // two coins stacked and one leaning on them: pay
  pay: (
    <>
      <ellipse cx="9" cy="17.500" rx="5.500" ry="2.200" {...WASH} />
      <path d="M3.500 17.500v-2.400M14.500 17.500v-2.400" />
      <ellipse cx="9" cy="15.100" rx="5.500" ry="2.200" fill={GOLD} fillOpacity="0.35" />
      <g data-move="pop">
        <circle cx="16.500" cy="9" r="4.500" fill={GOLD} fillOpacity="0.35" />
        <path d="M16.500 6.800v4.400M15 8.200h2.400" />
      </g>
    </>
  ),
  // a letter half out of its envelope: the statuses to the parents. Hovered, it rises a little.
  statuses: (
    <>
      <path
        d="M3.500 10.500v8A1.500 1.500 0 0 0 5 20h14a1.500 1.500 0 0 0 1.500-1.500v-8"
        {...WASH}
      />
      <g data-move="pop">
        <path
          d="M6.500 13V5A1.500 1.500 0 0 1 8 3.500h8A1.500 1.500 0 0 1 17.500 5v8"
          fill={ROSE}
          fillOpacity="0.4"
        />
        <path d="M9.500 7h5M9.500 10h3" />
      </g>
      <path d="M3.500 10.500l8.500 5.500 8.500-5.500" />
    </>
  ),
  // a ticket with its notch: the code students type
  code: (
    <>
      <path
        d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4Z"
        fill={VIOLET}
        fillOpacity="0.25"
        stroke="currentColor"
      />
      <path data-move="pop" d="M9 10.500h6M9 13.500h4" />
    </>
  ),
};

export function Mark({ name, size = 26 }: { name: TutorPage; size?: number }) {
  if (name === "chat" || name === "schedule" || name === "homework")
    return <Sticker name={name} size={size} />;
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
      {ART[name]}
    </svg>
  );
}

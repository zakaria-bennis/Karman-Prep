// The tutor portal's menu icons, drawn in the student portal's family (stickers.tsx): a 24 grid, one
// line weight (1.6) with round ends, a faint wash inside each main shape and one color of its own.
// Chat and Schedule are the student portal's own pictures, so the two portals share them.
import type { ReactNode } from "react";
import { Sticker } from "@/app/dashboard/student/_portal/stickers";

export type TutorPage = "today" | "students" | "schedule" | "chat" | "pay" | "code" | "account";

const WASH = { fill: "currentColor", fillOpacity: 0.13 } as const;
const SUN = "#f2a93b";
const GREEN = "#2f9e6f";
const VIOLET = "#7d6bd8";
const GOLD = "#e3a21a";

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
  // two people, one in front: the students
  students: (
    <>
      <circle cx="15.800" cy="8" r="2.700" {...WASH} />
      <path d="M11.600 19.500c.4-3.300 2-5 4.200-5s3.800 1.700 4.200 5" {...WASH} />
      <circle data-move="pop" cx="8.600" cy="9.300" r="3.100" fill={GREEN} fillOpacity="0.3" />
      <path
        d="M3.600 20.500c.5-3.800 2.400-5.900 5-5.900s4.500 2.100 5 5.900Z"
        fill={GREEN}
        fillOpacity="0.3"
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
  if (name === "chat" || name === "schedule") return <Sticker name={name} size={size} />;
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

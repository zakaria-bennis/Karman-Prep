"use client";
// The school portal's menu pictures, in the family of the student portal's stickers
// (src/app/dashboard/student/_portal/stickers.tsx): a 24 grid, one 1.6 line with round ends, a faint
// wash of the text color inside each main shape, and one color of its own. Homework is the student's
// own Homework sticker, so a teacher and their students see the same picture for the same thing.
// A part marked data-move stirs when its row is hovered (shell.module.css).
import type { ReactNode } from "react";
import { Sticker } from "@/app/dashboard/student/_portal/stickers";

export type SchoolIconName = "today" | "classes" | "homework" | "school" | "teachers" | "billing";

const WASH = { fill: "currentColor", fillOpacity: 0.13 } as const;
const GOLD = "#e3a21a";
const RED = "#c8553d";
const BLUE = "#4f7fc4";
const GREEN = "#2f9e6f";
const LEAF = "#3f9b4f";

const ART: Record<Exclude<SchoolIconName, "homework">, ReactNode> = {
  // the sun just up over the hills: today
  today: (
    <>
      <path
        d="M6.500 16.500a5.500 5.500 0 0 1 11 0Z"
        fill={GOLD}
        fillOpacity="0.85"
        stroke="none"
      />
      <path d="M6.500 16.500a5.500 5.500 0 0 1 11 0" />
      <g data-move="pop">
        <path d="M12 5.200v2M5.400 8.600l1.400 1.400M18.600 8.600l-1.400 1.400M3.400 13.600h1.800M18.800 13.600h1.800" />
      </g>
      <path d="M3 19.500h18" />
    </>
  ),
  // three students side by side, the one in front in blue
  classes: (
    <>
      <circle cx="6.200" cy="9" r="2.200" {...WASH} />
      <circle cx="17.800" cy="9" r="2.200" {...WASH} />
      <path d="M2.600 17.600a3.700 3.700 0 0 1 6-2.900M21.400 17.600a3.700 3.700 0 0 0-6-2.900" />
      <circle cx="6.200" cy="9" r="2.200" />
      <circle cx="17.800" cy="9" r="2.200" />
      <g data-move="pop">
        <circle cx="12" cy="10.200" r="2.700" fill={BLUE} fillOpacity="0.8" />
        <path d="M7 20a5 5 0 0 1 10 0" fill={BLUE} fillOpacity="0.35" />
      </g>
    </>
  ),
  // the schoolhouse, its flag waving
  school: (
    <>
      <path d="M4.500 11v9h15v-9" {...WASH} />
      <path d="M3 11.500 12 5l9 6.500" stroke={RED} strokeWidth="1.900" />
      <path d="M4.500 11v9h15v-9" />
      <path d="M10 20v-4.500h4V20" />
      <circle cx="12" cy="10.800" r="1.500" />
      <path d="M12 5V2.200" />
      <path
        data-move="flag"
        d="M12 2.200h3.600l-1 1.100 1 1.100H12"
        fill={GREEN}
        fillOpacity="0.85"
      />
    </>
  ),
  // an apple for the teacher
  teachers: (
    <>
      <path
        d="M12 8.200c-1.400-1.200-5.800-1.600-6.600 2.600-.6 3.200 1.300 7.800 3.700 8.800 1 .4 1.900.1 2.900-.3 1 .4 1.900.7 2.900.3 2.400-1 4.300-5.600 3.700-8.800-.8-4.200-5.200-3.800-6.600-2.600Z"
        fill={RED}
        fillOpacity="0.8"
      />
      <path d="M12 8.200c0-2 .6-3.500 2-4.700" />
      <path
        data-move="flap"
        d="M12.600 6c1.200-1.800 3.400-2.100 4.600-1.500-.6 1.500-2.600 2.400-4.600 1.500Z"
        fill={LEAF}
      />
    </>
  ),
  // the yearly bill: a card and a gold coin on it
  billing: (
    <>
      <rect x="3" y="6" width="15" height="11" rx="2.400" {...WASH} />
      <rect x="3" y="6" width="15" height="11" rx="2.400" />
      <path d="M3 9.800h15M6 13.800h4" />
      <g data-move="pop">
        <circle cx="17.200" cy="16.200" r="4" fill={GOLD} fillOpacity="0.9" />
        <path d="M17.200 14.300v3.800" strokeWidth="1.400" />
      </g>
    </>
  ),
};

export function SchoolIcon({ name, size = 26 }: { name: SchoolIconName; size?: number }) {
  if (name === "homework") return <Sticker name="homework" size={size} />;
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

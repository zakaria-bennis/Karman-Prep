// The symbols of the first two points on the For tutors page, drawn for it alone, in the family of the portals'
// menu icons (stickers.tsx, marks.tsx): a 24 grid, one line weight (1.6) with round ends, a faint wash inside
// each main shape and one color of its own.
import type { ReactNode } from "react";

const WASH = { fill: "currentColor", fillOpacity: 0.13 } as const;
const CALM = "#a08c74";
const ORANGE = "#e2772e";

const ART = {
  // a signpost: one arm in color, pointing the way to go, and a plain one under it for later
  next: (
    <>
      <path d="M11 3v1.300M11 10.300v1.900M11 17.200v3.300" />
      <path d="M4.500 4.300h12.200l3.300 3-3.300 3H4.500Z" fill={CALM} fillOpacity="0.62" />
      <path d="M17 12.200H7.600l-2.600 2.500 2.600 2.500H17Z" {...WASH} />
      <path d="M7 20.500h8" />
    </>
  ),
  // questions fanned like cards, gathered in one hand: the one in front was missed
  mistakes: (
    <>
      <path d="M5.700 16.600 3.300 7.700a1.700 1.700 0 0 1 1.200-2.100l4.600-1.200" {...WASH} />
      <path d="M18.300 16.600l2.400-8.900a1.700 1.700 0 0 0-1.200-2.100l-4.600-1.200" {...WASH} />
      <rect x="7" y="5.500" width="10" height="15" rx="1.900" fill={ORANGE} fillOpacity="0.45" />
      <path d="M10 9l4 4M14 9l-4 4" strokeWidth="1.900" />
      <path d="M10 16.800h4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export function PointMark({ name, size = 44 }: { name: keyof typeof ART; size?: number }) {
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

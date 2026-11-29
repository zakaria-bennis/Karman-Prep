// The parent portal's own two menu icons, drawn in the student portal's one line family
// (src/app/dashboard/student/_portal/stickers.tsx): a 24 grid, a 1.6 line with round ends, a faint
// wash of the text colour inside the main shape, and one small accent. The others (Progress, Chat,
// Schedule, Settings) are the student portal's own stickers, imported.
import { Sticker, type StickerName } from "@/app/dashboard/student/_portal/stickers";

const WASH = { fill: "currentColor", fillOpacity: 0.13 } as const;
const GOLD = "#e3a21a";
const GREEN = "#2f9e6f";

export type ParentIcon = "home" | "guarantee" | StickerName;

const ART: Partial<Record<ParentIcon, React.ReactNode>> = {
  // a small house with a warm lit window: the child's week, at home
  home: (
    <>
      <path
        d="M4.500 10.800L12 4.500l7.500 6.300V19a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 19z"
        {...WASH}
      />
      <path d="M3 12.200L12 4.500l9 7.700" />
      <rect
        data-move="pop"
        x="9.600"
        y="12.400"
        width="4.800"
        height="4.400"
        rx="1"
        fill={GOLD}
        stroke={GOLD}
        strokeWidth="0.800"
      />
    </>
  ),
  // a shield with a green tick: the promise, kept
  guarantee: (
    <>
      <path d="M12 3.200l7 2.600v5.400c0 4.600-3 8-7 9.600-4-1.600-7-5-7-9.600V5.800z" {...WASH} />
      <path
        data-move="pop"
        d="M8.700 12.200l2.300 2.300 4.400-4.700"
        stroke={GREEN}
        strokeWidth="2"
      />
    </>
  ),
};

export function Icon({ name, size = 26 }: { name: ParentIcon; size?: number }) {
  const own = ART[name];
  if (!own) return <Sticker name={name as StickerName} size={size} />;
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
      {own}
    </svg>
  );
}

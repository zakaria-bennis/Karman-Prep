// The panel's small pictures, in the portal's own line (stickers.tsx): a 24 grid, a 1.7 line, and a faint
// wash of the ink in the filled parts.
import type { Check } from "./content";

const PATHS: Record<Check, { wash?: string; line: string[] }> = {
  // a loop knot: the rope comes in, passes under itself, goes round and leaves
  Knots: {
    wash: "M12 14.400c1.900-1.300 3.700-3 3.700-5.300a3.700 3.700 0 0 0-7.400 0c0 2.300 1.800 4 3.700 5.300Z",
    line: [
      "M2 18.500c3 0 5.700-.8 8-2.300M14 13c1.200-1.100 1.900-2.400 1.900-3.900a3.900 3.900 0 0 0-7.800 0c0 5.600 6.600 9.400 13.900 9.400",
    ],
  },
  // a life vest: two sides, the neck between them, a belt with its buckle
  Vests: {
    wash: "M8 3.500c0 3-3 3.500-3 7V19a1.500 1.500 0 0 0 1.500 1.500H11V10.500C11 8 9.500 6.500 9.500 3.500ZM16 3.500c0 3 3 3.500 3 7V19a1.500 1.500 0 0 1-1.500 1.500H13V10.500c0-2.500 1.500-4 1.500-7Z",
    line: [
      "M8 3.500c0 3-3 3.500-3 7V19a1.500 1.500 0 0 0 1.500 1.500H11V10.500C11 8 9.500 6.500 9.500 3.500ZM16 3.500c0 3 3 3.500 3 7V19a1.500 1.500 0 0 1-1.500 1.500H13V10.500c0-2.500 1.500-4 1.500-7Z",
      "M5 14.500h4.200M14.800 14.500H19M9.200 12.800h5.600v3.400H9.200Z",
    ],
  },
  // the weather: the sun behind a cloud
  Forecast: {
    wash: "M8 19.500h9a3.600 3.600 0 0 0 .5-7.200A5.200 5.200 0 0 0 7.600 13 3.300 3.300 0 0 0 8 19.500Z",
    line: [
      "M8 19.500h9a3.600 3.600 0 0 0 .5-7.200A5.200 5.200 0 0 0 7.600 13 3.300 3.300 0 0 0 8 19.500Z",
      "M5.200 11.200A3.800 3.800 0 0 1 10.600 6M8 2.500v1.300M2.700 7.600l1.200.6M12.700 4.200l-.9.9",
    ],
  },
};

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function CheckIcon({ of, size = 28 }: { of: Check; size?: number }) {
  const { wash, line: lines } = PATHS[of];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {wash && <path d={wash} fill="currentColor" fillOpacity={0.2} />}
      {lines.map((d) => (
        <path key={d} d={d} {...line} />
      ))}
    </svg>
  );
}

export function TaskIcon({ of }: { of: "reading" | "math" | "again" }) {
  return (
    <svg viewBox="0 0 24 24" width={28} height={28} aria-hidden="true" {...line}>
      {of === "reading" && (
        <>
          <path d="M4 5.500h14M4 10h6M4 14.500h5" />
          <circle cx="15" cy="14" r="4.300" fill="currentColor" fillOpacity={0.2} />
          <path d="m18.200 17.200 3 3" />
        </>
      )}
      {of === "math" && (
        <>
          <path d="M12 4v15.500h8.500Z" fill="currentColor" fillOpacity={0.2} />
          <path d="M12 4 3.500 19.500h17ZM12 4v15.500M12 16.800h2.700v2.700" />
        </>
      )}
      {of === "again" && (
        <>
          <rect
            x="3.500"
            y="7.500"
            width="12"
            height="13"
            rx="2.500"
            fill="currentColor"
            fillOpacity={0.2}
          />
          <path d="M8 4.500h9.500a3 3 0 0 1 3 3V17M7 12h5M7 16h3" />
        </>
      )}
    </svg>
  );
}

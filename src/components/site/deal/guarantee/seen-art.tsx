// The three small drawings under "In your parent portal", "Updates sent by email" and "No surprises" on the
// guarantee page (founder, 2026-12-27: three cards with little infographics underneath). The first is the parent
// portal's own Requirements list, the second the same numbers in a letter, the third a message from us. The numbers
// a student needs come from offer.ts. Styles: guarantee.css (.gs-*).
import { GUARANTEE as G, MARCH_PROGRAM as MP } from "@/lib/marketing/offer";
import { Fox } from "@/components/portal/Fox";

/** Where a made-up student stands six weeks in. */
const DONE = [
  { name: "Live classes", value: `12 of ${MP.totalClasses}`, share: 12 / MP.totalClasses },
  { name: "Practice tests", value: `6 of ${MP.fullLengthTests}`, share: 6 / MP.fullLengthTests },
  { name: "Weekly practice", value: "94%", share: 0.94 },
];

export function PortalArt({ on }: { on: string }) {
  return (
    <ul className="gs-list" aria-hidden="true">
      {DONE.map((d, i) => (
        <li key={d.name} style={{ "--share": d.share, "--i": i } as React.CSSProperties}>
          <svg viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="14" />
            <circle cx="18" cy="18" r="14" pathLength={1} transform="rotate(-90 18 18)" />
          </svg>
          <span>
            {d.name}
            <small>{d.value}</small>
          </span>
          <em>{on}</em>
        </li>
      ))}
    </ul>
  );
}

export function EmailArt() {
  return (
    <svg className="gs-mail" viewBox="0 0 280 168" aria-hidden="true">
      <defs>
        <linearGradient id="gsBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f6fd8" />
          <stop offset="1" stopColor="#274ea9" />
        </linearGradient>
        <linearGradient id="gsFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fa6f5" />
          <stop offset="1" stopColor="#4a7ae0" />
        </linearGradient>
        <linearGradient id="gsLetter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffdf7" />
          <stop offset="1" stopColor="#eee3cf" />
        </linearGradient>
      </defs>
      <ellipse cx="140" cy="163" rx="104" ry="4.500" fill="#14122a" opacity="0.25" />
      <path d="M36 78l104-58 104 58v76a8 8 0 0 1-8 8H44a8 8 0 0 1-8-8z" fill="url(#gsBack)" />
      <g className="gs-letter">
        <rect x="58" y="14" width="164" height="124" rx="7" fill="url(#gsLetter)" />
        {DONE.map((d, i) => (
          <g key={d.name} transform={`translate(74 ${40 + i * 27})`}>
            <text fontSize="12.500" fill="#4c5672">
              {d.name}
            </text>
            <text x="132" textAnchor="end" fontSize="13.500" fill="#1d2a55">
              {d.value}
            </text>
            {i < 2 && <path d="M0 9.500h132" stroke="#d9ccb2" strokeWidth="1.400" />}
          </g>
        ))}
      </g>
      <path d="M36 80l104 56L244 80v74a8 8 0 0 1-8 8H44a8 8 0 0 1-8-8z" fill="url(#gsFront)" />
      <path
        d="M38.500 159l84-33M241.500 159l-84-33"
        stroke="#2f5cc0"
        strokeWidth="2.200"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M36 80l104 56 104-56"
        fill="none"
        stroke="#c4d7ff"
        strokeWidth="2.400"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The message a parent gets from us, as it lands on their phone, and their answer. */
export function MessageArt({ from, back }: { from: string; back: string }) {
  return (
    <div className="gs-chat" aria-hidden="true">
      <span className="gs-face">
        <Fox />
      </span>
      <p className="gs-in">{from}</p>
      <p className="gs-out">{back}</p>
    </div>
  );
}

/** What a cohort student does for the guarantee, as the class board in the walk shows it. */
export const BOARD = [
  {
    name: "Live classes",
    value: `${G.minClassesAttended} of ${MP.totalClasses}`,
    share: G.minClassesAttended / MP.totalClasses,
  },
  { name: "Practice tests", value: `${MP.fullLengthTests} of ${MP.fullLengthTests}`, share: 1 },
  { name: "Weekly practice", value: `${G.practicePct}%`, share: G.practicePct / 100 },
];

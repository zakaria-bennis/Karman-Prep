// The four pictures on the study plan's tiles (founder, 2026-12-21: real pictures that mean
// something, not plain shapes). All drawn here in code; nothing is generated.
//   - DayLeaves: the week as seven small calendar leaves, the SAT leaf's little sisters. A study
//     day is stamped with the fox's paw print; a press stamps or lifts it.
//   - WatchArt: a watch whose ring fills to the day's study time, which its face reads out.
//   - ExamsArt: one answer booklet an exam, dealt out one after another; a pencil marks the last.
//   - FoxMosaic: 72 tiles, one a skill. Each skill the plan reaches turns its tile over, and
//     together they show the fox. The whole fox is all 72.
// Motion waits until the tiles are on screen (the parent sets data-seen) and stops for reduced motion.
import { HEAD } from "@/components/portal/Fox";
import a from "./plan-art.module.css";

const LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

function Paw() {
  return (
    <svg viewBox="0 0 24 24" className={a.paw} aria-hidden="true">
      <path d="M12 11.6c-3.100 0-5.700 2.700-5.700 5.400 0 1.900 1.500 3 3.100 3 1.100 0 1.700-.6 2.600-.6s1.500.6 2.600.6c1.600 0 3.100-1.100 3.100-3 0-2.700-2.600-5.400-5.700-5.400z" />
      <ellipse cx="5.6" cy="10.400" rx="1.900" ry="2.500" transform="rotate(-18 5.600 10.400)" />
      <ellipse cx="9.500" cy="6.200" rx="1.900" ry="2.600" transform="rotate(-6 9.500 6.200)" />
      <ellipse cx="14.500" cy="6.200" rx="1.900" ry="2.600" transform="rotate(6 14.500 6.200)" />
      <ellipse cx="18.400" cy="10.400" rx="1.900" ry="2.500" transform="rotate(18 18.400 10.400)" />
    </svg>
  );
}

export function DayLeaves({ days, onToggle }: { days: number[]; onToggle: (day: number) => void }) {
  return (
    <div className={a.leaves} role="group" aria-label="The days you study">
      {LETTER.map((letter, day) => (
        <button
          key={day}
          type="button"
          aria-pressed={days.includes(day)}
          aria-label={NAME[day]}
          style={i(day)}
          onClick={() => onToggle(day)}
        >
          <span>{letter}</span>
          <Paw />
        </button>
      ))}
    </div>
  );
}

export function WatchArt({ minutes }: { minutes: number }) {
  const share = Math.max(6, Math.min(100, (minutes / 120) * 100));
  const face = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
  return (
    <svg viewBox="0 0 200 112" className={a.art} aria-hidden="true">
      <rect x="29" y="-12" width="46" height="136" rx="12" className={a.strap} />
      <path d="M29 20h46M29 92h46" className={a.stitch} />
      <rect x="96" y="44" width="8" height="18" rx="5" className={a.crown} />
      <rect x="6" y="10" width="92" height="92" rx="27" className={a.case} />
      <rect x="18" y="22" width="68" height="68" rx="19" pathLength={100} className={a.track} />
      <rect
        x="18"
        y="22"
        width="68"
        height="68"
        rx="19"
        pathLength={100}
        className={a.ring}
        style={{ "--share": share } as React.CSSProperties}
        strokeDasharray={`${share} 100`}
      />
      <text x="52" y="63" textAnchor="middle" className={a.face}>
        {face}
      </text>
      {/* the minutes ticking off beside it */}
      {[0, 1, 2, 3, 4].map((n) => (
        <rect
          key={n}
          x={122 + n * 15}
          y={74 - n * 11}
          width="10"
          height={18 + n * 11}
          rx="5"
          className={a.tick}
          style={i(n)}
        />
      ))}
    </svg>
  );
}

const MARKS = [
  [1, 3, 0],
  [2, 0, 3],
  [0, 2, 1],
];
export function ExamsArt({ exams }: { exams: number }) {
  const n = Math.max(0, Math.min(8, exams));
  const step = n > 1 ? Math.min(30, 136 / (n - 1)) : 0;
  return (
    <svg viewBox="0 0 200 112" className={a.art} aria-hidden="true">
      {Array.from({ length: n }, (_, k) => (
        <g
          key={k}
          transform={`translate(${6 + k * step} 16) rotate(${[-5, 3, -2, 4, -3, 2, -4, 3][k]} 29 40)`}
        >
          <g className={a.sheet} style={i(k)}>
            <rect width="58" height="80" rx="9" className={a.paper} />
            <rect x="9" y="10" width="26" height="6" rx="3" className={a.title} />
            {MARKS[k % 3].map((mark, row) =>
              [0, 1, 2, 3].map((col) => (
                <rect
                  key={`${row}-${col}`}
                  x={9 + col * 11}
                  y={26 + row * 15}
                  width="8"
                  height="8"
                  rx="2.500"
                  className={col === mark ? a.marked : a.blank}
                  style={i(k * 3 + row)}
                />
              ))
            )}
          </g>
        </g>
      ))}
      {n ? (
        <g transform={`translate(${6 + (n - 1) * step + 40} 52)`}>
          <g className={a.pencil} style={i(n)}>
            <g transform="rotate(38)">
              <rect x="-4" y="-44" width="8" height="8" rx="2" fill="#F28B7E" />
              <rect x="-4" y="-37" width="8" height="4" fill="#B9B4C7" />
              <rect x="-4" y="-33" width="8" height="26" fill="#F6B652" />
              <path d="M-4 -7h8l-4 9z" fill="#FFF0DA" />
              <path d="M-1.500 -0.500h3l-1.500 3.500z" fill="#24180F" />
            </g>
          </g>
        </g>
      ) : null}
    </svg>
  );
}

const COLS = 9;
const ROWS = 8;
const TILE = 22;
const GAP = 2;
/** The tiles in the order they turn: the fox's face first and the edges last, a little shuffled, so
 *  a plan that reaches most skills shows most of the fox. Always the same order. */
const ORDER = Array.from({ length: COLS * ROWS }, (_, cell) => {
  const dx = (cell % COLS) - (COLS - 1) / 2;
  const dy = Math.floor(cell / COLS) - (ROWS - 1) / 2 - 0.5;
  return { cell, key: Math.hypot(dx, dy) + (((cell * 37 + 11) % 72) / 72) * 2.6 };
})
  .sort((x, y) => x.key - y.key)
  .map((x) => x.cell);

export function FoxMosaic({ covered, toCover }: { covered: number; toCover: number }) {
  const all = COLS * ROWS;
  const lit = Math.max(0, Math.min(all, all - (toCover - covered)));
  const turn = new Map(ORDER.map((cell, n) => [cell, n]));
  const cells = Array.from({ length: all }, (_, cell) => ({
    x: (cell % COLS) * (TILE + GAP),
    y: Math.floor(cell / COLS) * (TILE + GAP),
    n: turn.get(cell)!,
  }));
  return (
    <svg
      viewBox={`0 0 ${COLS * (TILE + GAP) - GAP} ${ROWS * (TILE + GAP) - GAP}`}
      className={a.mosaic}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="kp-mosaic">
          {cells.map((c) => (
            <rect key={c.n} x={c.x} y={c.y} width={TILE} height={TILE} rx="5" />
          ))}
        </clipPath>
        <linearGradient id="kp-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A2C78" />
          <stop offset="0.550" stopColor="#C4507A" />
          <stop offset="1" stopColor="#F6A04A" />
        </linearGradient>
      </defs>
      <g clipPath="url(#kp-mosaic)">
        <rect width="100%" height="100%" fill="url(#kp-dusk)" />
        <circle cx="107" cy="112" r="84" fill="#FFD98A" opacity="0.300" />
        <g transform="translate(107 164) scale(1.420)" dangerouslySetInnerHTML={{ __html: HEAD }} />
      </g>
      {cells.map((c) => (
        <rect
          key={c.n}
          x={c.x}
          y={c.y}
          width={TILE}
          height={TILE}
          rx="5"
          className={c.n < lit ? a.turned : a.unturned}
          style={i(c.n)}
        />
      ))}
    </svg>
  );
}

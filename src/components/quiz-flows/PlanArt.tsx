// The four pictures on the study plan's tiles (founder, 2026-12-21: real pictures that mean
// something, not plain shapes). All drawn here in code; nothing is generated.
//   - DaySquares: the week as seven rounded squares, as on the calendar; a press makes a day a
//     study day or a rest day. No picture on them (founder, 2026-12-21: no paw prints, no leaves).
//   - DaySky: the day as a strip of sky from morning to night, with the study time lit in it.
//   - ExamScreen: a full-length exam as it is sat now, a test on a screen.
//   - FoxMosaic: 72 tiles, one a skill. Each skill the plan reaches turns its tile over, and
//     together they show the fox. The whole fox is all 72.
// Motion waits until the tiles are on screen (the parent sets data-seen) and stops for reduced motion.
import { HEAD } from "@/components/portal/Fox";
import a from "./plan-art.module.css";

const LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

export function DaySquares({
  days,
  onToggle,
}: {
  days: number[];
  onToggle: (day: number) => void;
}) {
  return (
    <div className={a.days} role="group" aria-label="The days you study">
      {LETTER.map((letter, day) => (
        <button
          key={day}
          type="button"
          aria-pressed={days.includes(day)}
          aria-label={NAME[day]}
          style={i(day)}
          onClick={() => onToggle(day)}
        >
          {letter}
        </button>
      ))}
    </div>
  );
}

/** The day as a strip of sky, morning to night, with the study time lit: a small slice of it. */
const DAY_START = 7;
const DAY_HOURS = 16;
const STUDY_AT = 17;
export function DaySky({ minutes, says }: { minutes: number; says: string }) {
  const x = ((STUDY_AT - DAY_START) / DAY_HOURS) * 200;
  const w = Math.max(9, (minutes / (DAY_HOURS * 60)) * 200);
  return (
    <svg viewBox="0 0 200 78" className={a.art} aria-hidden="true">
      <defs>
        <linearGradient id="kp-day" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#F6A04A" />
          <stop offset="0.180" stopColor="#8CCBF0" />
          <stop offset="0.550" stopColor="#5FA9E8" />
          <stop offset="0.740" stopColor="#E0708A" />
          <stop offset="0.880" stopColor="#4A2F86" />
          <stop offset="1" stopColor="#1A1440" />
        </linearGradient>
        <clipPath id="kp-day-clip">
          <rect x="0" y="24" width="200" height="34" rx="11" />
        </clipPath>
      </defs>
      <g clipPath="url(#kp-day-clip)">
        <rect x="0" y="24" width="200" height="34" fill="url(#kp-day)" />
        <circle cx="20" cy="46" r="8" fill="#FFE9A8" />
        <path d="M186 34a8 8 0 1 0 6 13 7 7 0 0 1-6-13z" fill="#FFF4D6" />
        <circle cx="168" cy="32" r="1" fill="#fff" />
        <circle cx="176" cy="50" r="0.800" fill="#fff" />
        <circle cx="158" cy="44" r="0.800" fill="#fff" />
        <rect x="0" y="24" width={x} height="34" className={a.dim} />
        <rect x={x + w} y="24" width={200 - x - w} height="34" className={a.dim} />
      </g>
      <g transform={`translate(${x + w / 2} 0)`}>
        <g className={a.flag}>
          <rect x="-21" y="0" width="42" height="17" rx="6" fill="var(--gold)" />
          <path d="M-4 16h8l-4 5z" fill="var(--gold)" />
          <text y="12.500" textAnchor="middle" className={a.flagText}>
            {says}
          </text>
        </g>
      </g>
      <text x="0" y="73" className={a.hour}>
        7 AM
      </text>
      <text x={x + w / 2} y="73" textAnchor="middle" className={a.hour}>
        5 PM
      </text>
      <text x="200" y="73" textAnchor="end" className={a.hour}>
        11 PM
      </text>
    </svg>
  );
}

/** A full-length exam as students sit it now: a test on a screen, with its clock, a passage, the
 *  answer choices and the strip of questions filling as the exam goes on. Invented, no real test. */
const LINES = [52, 46, 54, 40, 50, 34];
export function ExamScreen() {
  return (
    <svg viewBox="0 0 200 116" className={a.art} aria-hidden="true">
      <rect x="26" y="2" width="148" height="96" rx="10" fill="#0d0b16" />
      <rect x="33" y="9" width="134" height="82" rx="5" fill="#fff8ea" />
      <path d="M33 14a5 5 0 0 1 5-5h124a5 5 0 0 1 5 5v9H33z" fill="#24180f" />
      <rect x="39" y="14" width="22" height="4" rx="2" fill="#fff" opacity="0.450" />
      <rect x="86" y="11.500" width="28" height="9" rx="4.500" className={a.clockChip} />
      <text x="100" y="18.600" textAnchor="middle" className={a.clockText}>
        2:14:00
      </text>
      {LINES.map((width, n) => (
        <rect key={n} x="40" y={30 + n * 7} width={width} height="3" rx="1.500" fill="#cfc3ab" />
      ))}
      <path d="M100 28v44" stroke="#e6dcc8" strokeWidth="1" />
      <rect x="106" y="30" width="52" height="3" rx="1.500" fill="#8f8573" />
      <rect x="106" y="36" width="34" height="3" rx="1.500" fill="#8f8573" />
      {[0, 1, 2, 3].map((n) => (
        <g key={n}>
          <rect
            x="106"
            y={45 + n * 7.5}
            width="54"
            height="6"
            rx="2"
            className={n === 2 ? a.picked : a.choice}
          />
          <rect x="108" y={46.5 + n * 7.5} width="3" height="3" rx="1" fill="#8f8573" />
          <rect
            x="114"
            y={47 + n * 7.5}
            width={[30, 38, 26, 34][n]}
            height="2"
            rx="1"
            fill="#8f8573"
          />
        </g>
      ))}
      {Array.from({ length: 14 }, (_, n) => (
        <rect
          key={n}
          x={40 + n * 8.7}
          y="80"
          width="6.500"
          height="6.500"
          rx="2"
          className={n < 9 ? a.done : a.todo}
          style={i(n)}
        />
      ))}
      <path d="M12 98h176l-6 9a6 6 0 0 1-5 3H23a6 6 0 0 1-5-3z" fill="#3a3650" />
      <rect x="84" y="98" width="32" height="3.500" rx="1.700" fill="#24213a" />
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

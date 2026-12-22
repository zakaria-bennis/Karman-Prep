// The four pictures on the study plan's tiles (founder, 2026-12-21: real pictures that mean
// something, not plain shapes). All drawn here in code; nothing is generated.
//   - DaySquares: the week as seven rounded squares, as on the calendar; a press makes a day a
//     study day or a rest day. No picture on them (founder, 2026-12-21: no paw prints, no leaves).
//   - SandClock: a sand clock, its sand falling slowly, for the study time a day.
// The exams tile uses a picture of the real quiz screen with a made-up question, and the skills
// tile is SkillWindows.tsx.
// Motion waits until the tiles are on screen (the parent sets data-seen) and stops for reduced motion.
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

/** A sand clock, its sand falling slowly: the study time a day. */
const GLASS =
  "M22 15H78C78 38 54 46 54 56C54 66 78 74 78 97H22C22 74 46 66 46 56C46 46 22 38 22 15Z";
export function SandClock() {
  return (
    <svg viewBox="0 0 100 112" className={a.sandClock} aria-hidden="true">
      <defs>
        <clipPath id="kp-glass">
          <path d={GLASS} />
        </clipPath>
        <clipPath id="kp-glass-top">
          <rect x="20" y="15" width="60" height="41" />
        </clipPath>
        <clipPath id="kp-glass-low">
          <rect x="20" y="56" width="60" height="41" />
        </clipPath>
      </defs>
      <path d={GLASS} className={a.glass} />
      <g clipPath="url(#kp-glass)">
        <g clipPath="url(#kp-glass-top)">
          <rect x="20" y="20" width="60" height="40" className={a.sandTop} />
        </g>
        <path d="M50 56V96" className={a.stream} />
        <g clipPath="url(#kp-glass-low)">
          <g className={a.sandLow}>
            <ellipse cx="50" cy="98" rx="24" ry="7" />
            <rect x="20" y="98" width="60" height="40" />
          </g>
        </g>
      </g>
      <rect x="14" y="6" width="72" height="9" rx="4.500" className={a.cap} />
      <rect x="14" y="97" width="72" height="9" rx="4.500" className={a.cap} />
    </svg>
  );
}

// The four pictures on the study plan's tiles (founder, 2026-12-21: real pictures that mean
// something, not plain shapes). All drawn here in code; nothing is generated.
//   - DaySquares: the week as seven rounded squares, as on the calendar; a press makes a day a
//     study day or a rest day. No picture on them (founder, 2026-12-21: no paw prints, no leaves).
//   - HourSquares, ClockArt, WeekBars: three pictures of the study time a day; the founder is
//     choosing one (the others go when he has).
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

/** A day's 24 hours as rounded squares, the study time lit: how little of a day it takes. */
export function HourSquares({ minutes }: { minutes: number }) {
  const hours = minutes / 60;
  return (
    <svg viewBox="0 0 200 92" className={a.art} aria-hidden="true">
      {Array.from({ length: 24 }, (_, n) => {
        const x = (n % 8) * 25.4;
        const y = Math.floor(n / 8) * 25.4;
        const share = Math.max(0, Math.min(1, hours - n));
        return (
          <g key={n}>
            <rect x={x} y={y} width="22" height="22" rx="6" className={a.hourOff} />
            {share > 0 ? (
              <rect
                x={x}
                y={y}
                width={22 * share}
                height="22"
                rx="6"
                className={a.hourOn}
                style={i(n)}
              />
            ) : null}
          </g>
        );
      })}
      <text x="0" y="89" className={a.hour}>
        The 24 hours in your day
      </text>
    </svg>
  );
}

/** A clock with the study hour lit on its face: one hour, after school. */
export function ClockArt({ minutes }: { minutes: number }) {
  const from = (5 / 12) * 360;
  const sweep = Math.min(359, (minutes / 60 / 12) * 360);
  const at = (deg: number, r: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${(60 + r * Math.cos(rad)).toFixed(2)} ${(56 + r * Math.sin(rad)).toFixed(2)}`;
  };
  return (
    <svg viewBox="0 0 200 112" className={a.art} aria-hidden="true">
      <circle cx="60" cy="56" r="52" className={a.dial} />
      <path
        d={`M60 56 L${at(from, 46)} A46 46 0 ${sweep > 180 ? 1 : 0} 1 ${at(from + sweep, 46)} Z`}
        className={a.wedge}
      />
      {Array.from({ length: 12 }, (_, n) => (
        <path key={n} d={`M${at(n * 30, 46)} L${at(n * 30, n % 3 ? 42 : 39)}`} className={a.mark} />
      ))}
      <path d={`M60 56 L${at(from, 26)}`} className={a.hand} />
      <path d={`M60 56 L${at(0, 38)}`} className={a.hand} />
      <circle cx="60" cy="56" r="3.500" fill="#fff" />
      <text x="126" y="50" className={a.clockBig}>
        5 to 6
      </text>
      <text x="126" y="66" className={a.hour}>
        after school
      </text>
    </svg>
  );
}

/** One week of the plan, day by day: how long each study day is. */
export function WeekBars({ days }: { days: { letter: string; minutes: number; exam: boolean }[] }) {
  const most = Math.max(60, ...days.map((d) => d.minutes));
  return (
    <svg viewBox="0 0 200 104" className={a.art} aria-hidden="true">
      {days.map((d, n) => {
        const h = d.minutes ? Math.max(10, (d.minutes / most) * 62) : 5;
        const x = n * 29;
        return (
          <g key={n}>
            <rect
              x={x}
              y={82 - h}
              width="22"
              height={h}
              rx="6"
              className={!d.minutes ? a.hourOff : d.exam ? a.barExam : a.hourOn}
              style={i(n)}
            />
            {d.minutes ? (
              <text x={x + 11} y={77 - h} textAnchor="middle" className={a.hour}>
                {d.minutes}
              </text>
            ) : null}
            <text x={x + 11} y="98" textAnchor="middle" className={a.hour}>
              {d.letter}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

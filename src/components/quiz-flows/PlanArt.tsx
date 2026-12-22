// One of the four pictures on the study plan's tiles (founder, 2026-12-21: real pictures that mean
// something, not plain shapes). All drawn here in code; nothing is generated.
//   - DaySquares: the week as seven rounded squares, as on the calendar; a press makes a day a
//     study day or a rest day. No picture on them (founder, 2026-12-21: no paw prints, no leaves).
// The time tile is SandClock.tsx, the exams tile uses a picture of the real quiz screen with a
// made-up question, and the skills tile is SkillWindows.tsx.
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

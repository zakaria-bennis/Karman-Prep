// Which way a skill went, drawn as a racing game's speed pad (founder, 2026-12-23: the plain arrow was lazy):
// arrows stream up the right of the pill, each growing and brightening as it climbs, and the last three
// stay, brightest at the front, with a light running up them twice. Down, the same pad runs the other way,
// slower. With less motion asked for, the three that stay are simply there.
import a from "./wayArrow.module.css";

const PASSING = [0, 1, 2, 3, 4];
/** Back to front, so the brightest is painted last. */
const STAYING = [2, 1, 0];

const Chevron = () => (
  <svg viewBox="0 0 52 26">
    <path d="M5 21 26 6l21 15" />
  </svg>
);

export function WayArrow({ way }: { way: "up" | "down" }) {
  return (
    <span className={a.pad} data-way={way} aria-hidden="true">
      {PASSING.map((i) => (
        <span key={i} className={a.pass} style={{ "--i": i } as React.CSSProperties}>
          <Chevron />
        </span>
      ))}
      {STAYING.map((i) => (
        <span key={i} className={a.stay} data-at={i} style={{ "--i": i } as React.CSSProperties}>
          <Chevron />
        </span>
      ))}
    </span>
  );
}

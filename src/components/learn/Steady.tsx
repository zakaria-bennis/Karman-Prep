// A number that climbs, falls or ticks, in the room of its widest value from the first moment, its digits at the
// right of that room. Digits of one width are not enough: from 990 to 1000 every digit jumped one place to the side,
// and so did whatever stood beside or was centered on it (founder, 2027-01-02: "so things don't act so jittery").
// At rest it is the number alone, as wide as ever.
import type { CSSProperties, ReactNode } from "react";

const ROOM: CSSProperties = { display: "inline-grid", justifyItems: "end" };
const ONE: CSSProperties = { gridArea: "1 / 1" };
const HELD: CSSProperties = { ...ONE, visibility: "hidden" };

export function Steady({
  widest,
  children,
}: {
  /** The longest text it will show: "1280", "100%", "+90". */
  widest: string | number;
  children: ReactNode;
}) {
  return (
    <span style={ROOM}>
      <span style={HELD} aria-hidden="true">
        {String(widest).replace(/\d/g, "0")}
      </span>
      <span style={ONE}>{children}</span>
    </span>
  );
}

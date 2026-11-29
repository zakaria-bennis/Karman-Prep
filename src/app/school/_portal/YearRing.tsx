// The free year as a ring that empties as it runs out, the days left inside. It fills on arrival.
import c from "./ring.module.css";

export function YearRing({ days, share }: { days: number; share: number }) {
  const r = 52;
  const len = 2 * Math.PI * r;
  return (
    <div
      className={c.ring}
      role="img"
      aria-label={days ? `${days} days of the free year left` : "The free year has ended"}
    >
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className={c.track} />
        <circle
          cx="60"
          cy="60"
          r={r}
          className={c.fill}
          strokeDasharray={len}
          style={{ "--to": `${len * (1 - share)}`, "--from": `${len}` } as React.CSSProperties}
        />
      </svg>
      <span>
        <b>{days}</b>
        <small>{days === 1 ? "day left" : "days left"}</small>
      </span>
    </div>
  );
}

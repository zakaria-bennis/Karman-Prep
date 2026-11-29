// One big figure: "3 of 4" inside a ring that fills on arrival, green when most practiced, amber
// when about half, red when few.
import c from "./ring.module.css";

export function BigRing({ value, of, label }: { value: number; of: number; label: string }) {
  const r = 52;
  const len = 2 * Math.PI * r;
  const share = of ? value / of : 0;
  const tone = share >= 0.7 ? "good" : share >= 0.4 ? "warn" : "bad";
  return (
    <div className={c.big} role="img" aria-label={`${value} of ${of} ${label}`}>
      <div className={c.ring} data-tone={tone}>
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
          <b>{value}</b>
          <small>of {of}</small>
        </span>
      </div>
      <p>{label}</p>
    </div>
  );
}

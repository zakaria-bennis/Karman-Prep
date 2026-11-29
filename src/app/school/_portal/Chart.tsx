// Smooth bars on glass, readable at a glance: one bar a week (or a month), its value above it, its date
// under it, the latest one in full ink. Drawn on the server; the bars rise on arrival.
import c from "./chart.module.css";

export function Bars({
  points,
  label,
  unit,
}: {
  points: { key: string; label: string; value: number }[];
  label: string;
  unit?: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <figure className={c.chart} aria-label={label} role="img">
      <div className={c.bars}>
        {points.map((p, i) => (
          <div key={p.key} className={c.col} data-last={i === points.length - 1 || undefined}>
            <span className={c.value}>
              {p.value.toLocaleString("en-US")}
              {unit ?? ""}
            </span>
            <span className={c.track}>
              <i
                style={{
                  height: `${Math.max(p.value ? 4 : 0, (p.value / max) * 100)}%`,
                  animationDelay: `${i * 40}ms`,
                }}
              />
            </span>
            <span className={c.date}>{p.label}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

// The admin portal's building blocks. Server-safe (no hooks): panes of glass, glanceable figures, rows,
// chips, the smooth band, empty states and two charts drawn on the glass with ink, no plaque
// (founder, 2026-11-23). One main action per screen (Button kind="main").
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import ui from "./admin.module.css";

export { ui };

export type Tone = "good" | "bad" | "warn" | "gold" | undefined;

export function Pane({
  title,
  more,
  tone,
  children,
  id,
  label,
}: {
  title?: string;
  /** A link at the right of the heading: [href, words]. */
  more?: [string, string];
  tone?: Tone;
  children: ReactNode;
  id?: string;
  label?: string;
}) {
  return (
    <section className={ui.glass} data-tone={tone} id={id} aria-label={label ?? title}>
      {(title || more) && (
        <div className={ui.head}>
          {title && <h2>{title}</h2>}
          {more && <Link href={more[0]}>{more[1]}</Link>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Figures({ children, n = 4 }: { children: ReactNode; n?: number }) {
  return (
    <div className={ui.figures} style={{ "--n": n } as CSSProperties}>
      {children}
    </div>
  );
}

/** One number he reads at a glance; with `href`, its list is one tap away. */
export function Figure({
  label,
  value,
  note,
  href,
  tone,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  tone?: Tone;
}) {
  const inner = (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
      {note !== undefined && <small>{note}</small>}
      {href && <Arrow />}
    </>
  );
  return href ? (
    <Link className={ui.figure} href={href} data-tone={tone}>
      {inner}
    </Link>
  ) : (
    <div className={ui.figure} data-tone={tone}>
      {inner}
    </div>
  );
}

function Arrow() {
  return (
    <svg
      className={ui.arrow}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

export function Rows({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className={ui.rows} aria-label={label}>
      {children}
    </ul>
  );
}

export function Row({
  href,
  title,
  detail,
  end,
  lead,
  tone,
}: {
  href?: string;
  title: ReactNode;
  detail?: ReactNode;
  end?: ReactNode;
  lead?: ReactNode;
  tone?: Tone;
}) {
  const inner = (
    <>
      {lead}
      <span className={ui.rowMain}>
        <b>{title}</b>
        {detail && <small>{detail}</small>}
      </span>
      {end !== undefined && <span className={ui.rowEnd}>{end}</span>}
    </>
  );
  return (
    <li>
      {href ? (
        <Link className={ui.row} href={href} data-tone={tone}>
          {inner}
        </Link>
      ) : (
        <div className={ui.row} data-tone={tone}>
          {inner}
        </div>
      )}
    </li>
  );
}

export function Avatar({ name, role }: { name: string; role?: string | null }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={ui.avatar} data-role={role ?? undefined} aria-hidden="true">
      {letters || "?"}
    </span>
  );
}

export function Chip({ children, tone }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={ui.chip} data-tone={tone}>
      {children}
    </span>
  );
}

/** A rate: a band out of 100% (founder, 2026-11-16: a rate is a band beside its percent). */
export function Band({
  parts,
  label,
}: {
  /** Shares of the whole, 0 to 1, with an optional tone each. */
  parts: Array<{ share: number; tone?: "good" | "bad" | "warn" | "soft" }>;
  label: string;
}) {
  return (
    <div className={ui.band} role="img" aria-label={label}>
      {parts.map((p, i) => (
        <i
          key={i}
          data-tone={p.tone}
          style={{ width: `${Math.max(0, Math.min(1, p.share)) * 100}%` }}
        />
      ))}
    </div>
  );
}

/** Says what will appear here, with a small drawing (never a bare "No data"). */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={ui.empty}>
      <svg
        viewBox="0 0 64 40"
        width="72"
        height="45"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M4 34c8-6 14-8 22-5s14 2 20-4 10-6 14-5" opacity="0.5" />
        <circle cx="46" cy="10" r="5" fill="currentColor" fillOpacity="0.12" />
        <path d="M10 34h44" opacity="0.35" />
      </svg>
      <b>{title}</b>
      {children && <span>{children}</span>}
    </div>
  );
}

export function Head({ title, more }: { title: string; more?: [string, string] }) {
  return (
    <div className={ui.head}>
      <h2>{title}</h2>
      {more && <Link href={more[0]}>{more[1]}</Link>}
    </div>
  );
}

/* ---------------- charts ---------------- */

const W = 640;

export function ticks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  // the top line always sits at or above the largest value, so nothing is drawn past the chart
  const out: number[] = [0];
  while (out[out.length - 1] < max - step * 1e-6) out.push(out[out.length - 1] + step);
  return out;
}

/** A line with its soft fill, for a value over time. Labels every few points. */
export function LineChart({
  points,
  label,
  format = (n) => String(Math.round(n)),
  height = 180,
}: {
  points: Array<{ label: string; value: number }>;
  label: string;
  format?: (n: number) => string;
  height?: number;
}) {
  const H = height;
  const pad = { l: 72, r: 8, t: 14, b: 30 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const t = ticks(max);
  const top = t[t.length - 1] || 1;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, points.length - 1);
  const y = (v: number) => pad.t + (1 - Math.min(1, Math.max(0, v / top))) * (H - pad.t - pad.b);
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");
  const area = points.length ? `${d} L${x(points.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z` : "";
  const every = Math.max(1, Math.ceil(points.length / 5));
  return (
    <svg className={ui.chart} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {t.map((v) => (
        <g key={v}>
          <line className={ui.grid} x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
          <text x={pad.l - 10} y={y(v)} dominantBaseline="middle" textAnchor="end">
            {format(v)}
          </text>
        </g>
      ))}
      {points.length > 1 && <path className={ui.area} d={area} />}
      {points.length > 1 && <path className={ui.line} d={d} />}
      {points.length > 0 && (
        <circle className={ui.dot} cx={x(points.length - 1)} cy={y(points.at(-1)!.value)} r="4.5" />
      )}
      {points.map((p, i) =>
        (points.length - 1 - i) % every === 0 ? (
          <text
            key={i}
            x={x(i)}
            y={H - 6}
            textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
          >
            {p.label}
          </text>
        ) : null
      )}
    </svg>
  );
}

/** Smooth bars, one per period (never segmented). */
export function BarChart({
  bars,
  label,
  format = (n) => String(Math.round(n)),
  height = 180,
}: {
  bars: Array<{ label: string; value: number }>;
  label: string;
  format?: (n: number) => string;
  height?: number;
}) {
  const H = height;
  const pad = { l: 72, r: 8, t: 14, b: 30 };
  const max = Math.max(1, ...bars.map((b) => b.value));
  const t = ticks(max);
  const top = t[t.length - 1] || 1;
  const slot = (W - pad.l - pad.r) / Math.max(1, bars.length);
  const bw = Math.max(3, Math.min(28, slot * 0.62));
  const y = (v: number) => pad.t + (1 - Math.min(1, Math.max(0, v / top))) * (H - pad.t - pad.b);
  const every = Math.max(1, Math.ceil(bars.length / 5));
  return (
    <svg className={ui.chart} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {t.map((v) => (
        <g key={v}>
          <line className={ui.grid} x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
          <text x={pad.l - 10} y={y(v)} dominantBaseline="middle" textAnchor="end">
            {format(v)}
          </text>
        </g>
      ))}
      {bars.map((b, i) => {
        const cx = pad.l + slot * i + slot / 2;
        const h = Math.max(0, y(0) - y(b.value));
        return (
          <g key={i}>
            {b.value > 0 && (
              <rect
                className={ui.bar}
                x={cx - bw / 2}
                y={y(b.value)}
                width={bw}
                height={h}
                rx={Math.min(5, bw / 2)}
              >
                <title>{`${b.label}: ${format(b.value)}`}</title>
              </rect>
            )}
            {(bars.length - 1 - i) % every === 0 && (
              <text x={cx} y={H - 6} textAnchor="middle">
                {b.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------- words ---------------- */

export const money = (dollars: number) =>
  dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const show = (n: number | null | undefined) =>
  n === null || n === undefined ? "–" : n.toLocaleString("en-US");

const TZ = "America/Chicago";

/** "Today 3:40 PM", "Yesterday", "Nov 24". Server-rendered in the founder's own time zone. */
export function when(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { timeZone: TZ });
  const time = new Date(t).toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  });
  if (day(t) === day(now)) return `Today ${time}`;
  if (day(t) === day(now - 86_400_000)) return `Yesterday ${time}`;
  if (t > now && day(t) === day(now + 86_400_000)) return `Tomorrow ${time}`;
  return new Date(t).toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" });
}

/** A date with its weekday: "Tue, Jan 5". */
export function day(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return d.toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

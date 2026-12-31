// The figures every portal shares, drawn once: the bar, the ring, bars by day, the big number, the
// pill, the panel and the empty state. No hooks and no scripts, so a server page can draw them too.
// Motion is in kit.module.css and stops under reduced motion.
import type { CSSProperties, ReactNode } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import kit from "./kit.module.css";

export { kit };
/** The class a page puts on its root: the student Library's tokens and marks, and the shared tones. */
export const kitRoot = `${lib.library} ${kit.kit}`;
/** A sheet of the student's glass. */
export const glass = lib.glass;

export type Tone = "good" | "warn" | "bad" | "calm";
const clamp = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** A panel of glass under a one or two word heading, with room for one action beside it. */
export function Panel({
  title,
  action,
  children,
  className = "",
  label,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <section
      className={`${lib.glass} ${kit.panel} ${className}`}
      aria-label={label ?? (typeof title === "string" ? title : undefined)}
    >
      {title || action ? (
        <header className={kit.panelHead}>
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** The bar. `value` and `goal` run from 0 to 1; `label` is what a screen reader hears. */
export function Meter({
  value,
  label,
  tone,
  goal,
}: {
  value: number;
  label: string;
  tone?: "late" | "warm" | "go";
  goal?: number;
}) {
  return (
    <span className={kit.meter} data-tone={tone} role="img" aria-label={label}>
      <i style={vars({ "--v": clamp(value) })} />
      {goal === undefined ? null : <u style={vars({ "--goal": clamp(goal) })} />}
    </span>
  );
}

export type Part = { name: string; value: number; say?: string };

/** A whole cut into up to four parts, fullest first, with its key underneath. */
export function Split({ parts, label }: { parts: Part[]; label: string }) {
  return (
    <>
      <span className={kit.split} role="img" aria-label={label}>
        {parts.map((p, i) =>
          p.value > 0 ? <i key={p.name} data-shade={i} style={{ flexGrow: p.value }} /> : null
        )}
      </span>
      <ul className={kit.legend}>
        {parts.map((p, i) => (
          <li key={p.name}>
            <i className={kit.swatch} data-shade={i} />
            {p.name}
            <b>{p.say ?? p.value}</b>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Right answers on missed ones, as one band. */
export function Marks({ right, of }: { right: number; of: number }) {
  return (
    <span className={kit.marks} role="img" aria-label={`${right} of ${of} right`}>
      <i style={vars({ "--v": of ? clamp(right / of) : 0 })} />
    </span>
  );
}

/** One value as a ring, with a number in the middle. */
export function Ring({
  value,
  label,
  tone,
  children,
}: {
  value: number;
  label: string;
  tone?: "late" | "warm";
  children: ReactNode;
}) {
  return (
    <div className={kit.ring} data-tone={tone} role="img" aria-label={label}>
      <svg viewBox="0 0 168 168" aria-hidden>
        <circle className={kit.ringTrack} cx="84" cy="84" r="74" />
        <circle
          className={kit.ringFill}
          cx="84"
          cy="84"
          r="74"
          pathLength={1}
          data-none={value > 0 ? undefined : ""}
          style={vars({ "--v": clamp(value) })}
        />
      </svg>
      <p>{children}</p>
    </div>
  );
}

export type DayBar = { name: string; value: number; say?: string };

/** Bars side by side (days, weeks, months): each as tall as its value, the tallest at full strength. */
export function DayBars({
  bars,
  label,
  tall,
  ahead = 0,
}: {
  bars: DayBar[];
  label: string;
  tall?: boolean;
  /** How many at the end are still to come: their names alone, with no stub. */
  ahead?: number;
}) {
  const top = Math.max(...bars.map((b) => b.value), 0);
  // the tallest is drawn at full strength, unless every bar that has a value is the same height
  const lead = bars.some((b) => b.value > 0 && b.value < top);
  return (
    <ul
      className={kit.bars}
      data-tall={tall || undefined}
      // with many bars, or names wider than a day's three letters ("Dec 2"), the end names hug the edges
      data-edge={bars.length > 10 || bars.some((b) => b.name.length > 3) || undefined}
      style={vars({ "--n": bars.length })}
      aria-label={label}
    >
      {bars.map((b, i) => (
        <li
          key={i}
          data-top={(lead && b.value === top) || undefined}
          data-ahead={i >= bars.length - ahead || undefined}
        >
          <b>{b.say ?? (b.value ? b.value : "")}</b>
          <i
            data-none={b.value ? undefined : ""}
            style={{ height: top ? `${Math.max(4, (b.value / top) * 100)}%` : undefined }}
          />
          <span>{b.name}</span>
        </li>
      ))}
    </ul>
  );
}

/** A big figure over what it counts. */
export function Stat({
  value,
  unit,
  label,
  tone,
  hero,
}: {
  value: ReactNode;
  unit?: string;
  /** What the number counts. Left out only when the panel's heading already says it. */
  label?: ReactNode;
  tone?: Exclude<Tone, "calm">;
  hero?: boolean;
}) {
  return (
    <div className={kit.stat} data-tone={tone} data-size={hero ? "hero" : undefined}>
      <b>
        {value}
        {unit ? <small>{unit}</small> : null}
      </b>
      {label ? <span>{label}</span> : null}
    </div>
  );
}

/** Up to four figures in a row. */
export function Stats({ children, n }: { children: ReactNode; n?: number }) {
  return (
    <div className={kit.stats} style={n ? vars({ "--n": n }) : undefined}>
      {children}
    </div>
  );
}

/** A word or two on a soft tint of its tone. */
export function Pill({ tone = "calm", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={kit.pill} data-tone={tone}>
      {children}
    </span>
  );
}

/** Nothing here yet: an optional drawing, a title, one line saying what will appear, and at most
 *  one button to start it. */
export function Empty({
  title,
  children,
  art,
  action,
}: {
  title?: string;
  children?: ReactNode;
  art?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={kit.none}>
      {art}
      {title ? <b>{title}</b> : null}
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

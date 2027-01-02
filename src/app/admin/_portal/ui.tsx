// The admin portal's building blocks. Server-safe. Every figure is the shared kit's
// (src/components/portal-kit): the pane is its Panel, a figure its Stat, a chip its Pill, a bar its
// Meter or Split, bars by day its DayBars, the empty state its Empty. What is the admin's own: rows,
// folds, quiet facts, and one line chart (the only figure outside the kit; see LineChart).
// One main action per screen (a button with data-kind="main").
import Link from "next/link";
import { Children, useId, type CSSProperties, type ReactNode } from "react";
import {
  DayBars,
  Empty as KitEmpty,
  Meter,
  Panel,
  Pill,
  Split,
  Stat,
  Stats,
  glass,
  kit,
} from "@/components/portal-kit/kit";
import { count, money as kitMoney, outOf, pct, signed } from "@/components/portal-kit/format";
import { yearOf } from "@/lib/admin/portal/year";
import ui from "./admin.module.css";
import gr from "./graph.module.css";
import { RowLink } from "./RowLink";
import wide from "./wide.module.css";

export { ui, Meter, Split, Pill, count, outOf, pct, signed };

export type Tone = "good" | "bad" | "warn" | undefined;

/** The kit's Panel: a one or two word heading, with one link or action beside it. */
export function Pane({
  title,
  more,
  action,
  children,
  id,
  label,
  wide: across,
  strip,
}: {
  title?: string;
  /** A link at the right of the heading: [href, words]. */
  more?: [string, string];
  /** Or one action there (a button, a pill, a choice). */
  action?: ReactNode;
  children: ReactNode;
  id?: string;
  label?: string;
  /** Runs across both columns of a two-column page. */
  wide?: boolean;
  /** The choices and the search of the list under it: on a wide screen one strip that stays in view. Its heading is
   *  then for a screen reader only. */
  strip?: boolean;
}) {
  const panel = (
    <Panel
      title={title}
      label={label}
      className={`${!id && across ? ui.wide : ""} ${strip ? wide.strip : ""}`}
      action={
        action ??
        (more ? (
          <Link className={ui.link} href={more[0]}>
            {more[1]}
          </Link>
        ) : undefined)
      }
    >
      {children}
    </Panel>
  );
  return id ? (
    <div id={id} className={`${ui.anchor} ${across ? ui.wide : ""}`}>
      {panel}
    </div>
  ) : (
    panel
  );
}

/** A list with its choices and its search (`tools`), one pane on a phone. On a wide screen the tools are a strip that
 *  stays in view, and the rows have the glass to themselves. */
export function ListPane({
  label,
  title,
  tools,
  children,
}: {
  label: string;
  /** A heading the phone shows; on a wide screen the page's own name says it. */
  title?: string;
  tools: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel label={label} className={wide.split}>
      <div className={wide.strip}>
        {title ? (
          <header className={kit.panelHead}>
            <h2>{title}</h2>
          </header>
        ) : null}
        {tools}
      </div>
      <div className={wide.held}>{children}</div>
    </Panel>
  );
}

/** Two stacks side by side where there is room, one after the other where there is not: what is read and what is done
 *  (`equal`: two halves). */
export function Two({
  first,
  then,
  equal,
}: {
  first: ReactNode;
  then: ReactNode;
  equal?: boolean;
}) {
  return (
    <div className={wide.pairOf} data-equal={equal || undefined}>
      <div className={wide.half}>
        <div className={ui.stack}>{first}</div>
      </div>
      <div className={wide.half}>
        <div className={ui.stack}>{then}</div>
      </div>
    </div>
  );
}

export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />
    </svg>
  );
}

/** A pane folded shut until asked for: its name, a short fact, a chevron. */
export function Fold({
  title,
  hint,
  children,
  wide,
  open,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  open?: boolean;
}) {
  return (
    <details className={`${glass} ${ui.fold} ${wide ? ui.wide : ""}`} open={open}>
      <summary>
        <span>{soft(title)}</span>
        {hint !== undefined && hint !== null ? (
          <small data-count={/^[\d,]+$/.test(String(hint)) || undefined}>{hint}</small>
        ) : null}
        <Chevron />
      </summary>
      <div className={ui.foldBody}>{children}</div>
    </details>
  );
}

/** A quiet fold inside a pane. `summary` is its line; with `domain`, a bar sits under the name. */
export function Sub({
  summary,
  end,
  children,
  domain,
}: {
  summary: ReactNode;
  end?: ReactNode;
  children: ReactNode;
  domain?: boolean;
}) {
  return (
    <details className={`${ui.sub} ${domain ? ui.domain : ""}`}>
      <summary>
        <span>{summary}</span>
        {end !== undefined ? <small>{end}</small> : null}
        <Chevron />
      </summary>
      {children}
    </details>
  );
}

/** The kit's Stats: up to four figures in a row (two on a phone). */
export function Figures({ children, n = 4 }: { children: ReactNode; n?: number }) {
  return (
    <div className={ui.figs}>
      <Stats n={n}>{children}</Stats>
    </div>
  );
}

/** The kit's Stat: one number read at a glance. A tone colors the number; with `href`, its list is
 *  one tap away. */
export function Figure({
  label,
  value,
  note,
  href,
  tone,
  hero,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  tone?: Tone;
  hero?: boolean;
}) {
  const stat = (
    <Stat
      value={value}
      tone={tone}
      hero={hero}
      label={
        note === undefined ? (
          label
        ) : (
          <>
            {label}
            <small className={ui.figNote}>{note}</small>
          </>
        )
      }
    />
  );
  return href ? (
    <Link className={ui.figLink} href={href}>
      {stat}
    </Link>
  ) : (
    stat
  );
}

/** Small facts in a quiet row: a name over its value, some of them links. */
export function Facts({
  items,
}: {
  /** `wide`: an email address, which a single column would cut in the middle of a word. */
  items: Array<{ label: string; value: ReactNode; href?: string; wide?: boolean }>;
}) {
  return (
    <dl className={ui.facts}>
      {items.map((f) => (
        <div key={f.label} data-wide={f.wide || undefined}>
          <dt>{f.label}</dt>
          <dd>
            {f.href ? (
              <Link className={ui.link} href={f.href}>
                {soft(f.value)}
              </Link>
            ) : (
              soft(f.value)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A list of rows. With `max`, the first few show and the rest open under "12 more". */
export function Rows({
  children,
  label,
  max,
  line,
  even,
}: {
  children: ReactNode;
  label?: string;
  max?: number;
  /** Where there is room, a row is one line: its name, its words, and what ends it, each in its column. "close": two
   *  short words, in half a page. */
  line?: boolean | "close";
  /** Rows that hold a bar: what ends them is this wide on every one, so the bars are as long as each other. */
  even?: number;
}) {
  const all = Children.toArray(children);
  const how = {
    className: [ui.rows, line && (line === "close" ? wide.close : wide.line), even && wide.even]
      .filter(Boolean)
      .join(" "),
    style: even ? ({ "--end": `${even}px` } as CSSProperties) : undefined,
  };
  if (!max || all.length <= max)
    return (
      <ul {...how} aria-label={label}>
        {children}
      </ul>
    );
  return (
    <>
      <ul {...how} aria-label={label}>
        {all.slice(0, max)}
      </ul>
      <Sub summary={`${count(all.length - max)} more`}>
        <ul {...how}>{all.slice(max)}</ul>
      </Sub>
    </>
  );
}

/** Words in which an email address may break after its @ or before a dot, and not in the middle of a word. */
export function soft(words: ReactNode): ReactNode {
  if (typeof words !== "string" || !words.includes("@")) return words;
  return words
    .split(/(?<=\S@)(?=\S)|(?<=@[^\s,]*)(?=\.)/)
    .flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));
}

/** One row. What it means (late, at risk, done) is said by a Pill in `end`, never by a tinted row. */
export function Row({
  href,
  title,
  detail,
  end,
  lead,
  say,
}: {
  href?: string;
  title: ReactNode;
  detail?: ReactNode;
  end?: ReactNode;
  lead?: ReactNode;
  /** The whole row in words, where its title is drawn math a screen reader would pass over. */
  say?: string;
}) {
  const inner = (
    <>
      {lead}
      <span className={ui.rowSaid}>
        <span className={ui.rowMain}>
          <b>{soft(title)}</b>
          {detail && <small>{soft(detail)}</small>}
        </span>
        {end !== undefined && <span className={ui.rowEnd}>{end}</span>}
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <RowLink className={ui.row} href={href} say={say}>
          {inner}
        </RowLink>
      ) : (
        <div className={ui.row}>{inner}</div>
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

/** The kit's Pill. */
export function Chip({ children, tone }: { children: ReactNode; tone?: Tone }) {
  return <Pill tone={tone ?? "calm"}>{children}</Pill>;
}

/** The kit's Empty with the admin's small hill: says what will appear here. */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <KitEmpty
      title={title}
      art={
        <svg
          viewBox="0 0 64 40"
          width="72"
          height="45"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.75"
          aria-hidden="true"
        >
          <path d="M4 34c8-6 14-8 22-5s14 2 20-4 10-6 14-5" opacity="0.5" />
          <circle cx="46" cy="10" r="5" fill="currentColor" fillOpacity="0.12" />
          <path d="M10 34h44" opacity="0.35" />
        </svg>
      }
    >
      {children}
    </KitEmpty>
  );
}

/* ---------------- charts ---------------- */

/** The kit's DayBars, one bar per period. Names are thinned to about five so they never run into each
 *  other; every bar shows its number when there are few, only the tallest when there are many. A screen
 *  reader hears each period with its amount instead: `full` is its whole name, where `label` is cut short. */
export function BarChart({
  bars,
  label,
  format = count,
  tall,
}: {
  bars: Array<{ label: string; value: number; full?: string }>;
  label: string;
  format?: (n: number) => string;
  tall?: boolean;
}) {
  const every = Math.max(1, Math.ceil(bars.length / 5));
  const top = Math.max(0, ...bars.map((b) => b.value));
  const few = bars.length <= 14 && format === count;
  const lead = bars.findIndex((b) => b.value === top);
  return (
    <div style={{ position: "relative" }}>
      <ul className={ui.srOnly} aria-label={label}>
        {bars.map((b, i) => (
          <li key={i}>{`${b.full ?? b.label}, ${format(b.value)}`}</li>
        ))}
      </ul>
      <div aria-hidden="true">
        <DayBars
          label={label}
          tall={tall}
          bars={bars.map((b, i) => ({
            name: (bars.length - 1 - i) % every === 0 ? b.label : "",
            value: Math.max(0, b.value),
            say: b.value > 0 && (few || i === lead) ? format(b.value) : "",
          }))}
        />
      </div>
    </div>
  );
}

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

/** A value over time as a line. THE ONE FIGURE OUTSIDE THE KIT: the student's Graph needs
 *  student-shaped data (exams, a goal, a span picker), so the admin keeps this one line chart, drawn
 *  in the student graph's look (graph.module.css): a 3px line in the kit's --up with round joins, a
 *  soft area under it, hairline rules, 13px labels, and the line draws in (not under reduced motion).
 *  The plot stretches to its pane; the labels are text beside it, so they stay 13px at any width. */
export function LineChart({
  points,
  label,
  format = count,
}: {
  points: Array<{ label: string; value: number }>;
  label: string;
  format?: (n: number) => string;
}) {
  const fill = useId();
  const t = ticks(Math.max(1, ...points.map((p) => p.value)));
  const top = t[t.length - 1] || 1;
  const x = (i: number) => (i * 100) / Math.max(1, points.length - 1);
  const y = (v: number) => (1 - Math.min(1, Math.max(0, v / top))) * 100;
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`)
    .join(" ");
  const every = Math.max(1, Math.ceil(points.length / 5));
  const last = points.length - 1;
  return (
    <figure className={gr.graph} role="img" aria-label={label}>
      <div className={gr.graphY} aria-hidden="true">
        {t.map((v) => (
          <span key={v}>{format(v)}</span>
        ))}
      </div>
      <svg
        className={gr.graphPlot}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopOpacity="0.36" />
            <stop offset="1" stopOpacity="0" />
          </linearGradient>
        </defs>
        {t.map((v) => (
          <path key={v} className={gr.graphRule} d={`M0 ${y(v)}H100`} />
        ))}
        {points.length > 1 && (
          <>
            <path className={gr.graphArea} d={`${d} L100 100 L0 100 Z`} fill={`url(#${fill})`} />
            <path className={gr.graphLine} d={d} pathLength={1} />
          </>
        )}
        {points.length > 0 && (
          <path className={gr.graphDot} d={`M${x(last).toFixed(2)} ${y(points[last].value)}h0`} />
        )}
      </svg>
      <div className={gr.graphX} aria-hidden="true">
        {points.map((p, i) =>
          (last - i) % every === 0 ? (
            <span
              key={i}
              data-at={i === 0 ? "start" : i === last ? "end" : undefined}
              style={{ left: `${x(i)}%` }}
            >
              {p.label}
            </span>
          ) : null
        )}
      </div>
    </figure>
  );
}

/* ---------------- words ---------------- */

/** Dollars, the kit's way: "$1,200", or "$12.50" when there are cents. */
export const money = (dollars: number) => kitMoney(Math.round(dollars * 100));

/** A count with its thousands; a dash when there is none (a dash is right in a table cell). */
export const show = (n: number | null | undefined) =>
  n === null || n === undefined ? "–" : count(n);

const TZ = "America/Chicago";

/** "Today 3:40 PM", "Yesterday", "Nov 24", "Nov 24, 2025". Server-rendered in the founder's own time zone. */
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
  return new Date(t).toLocaleDateString("en-US", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    ...yearOf(t, now),
  });
}

/** A date with its weekday: "Tue, Jan 5". */
export function day(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return d.toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    ...yearOf(d.getTime(), now),
  });
}

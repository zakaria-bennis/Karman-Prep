"use client";

// The one graph Progress uses for everything that moves over time: the predicted score and each of
// the numbers beside it. It reads like a stock: a line with a fill that starts strong and fades out,
// green when it ended better than it began over the span shown and red when it ended worse (the color
// is --trend, set by the piece of glass it sits on).
//   Spans   today, 7 days, 2 weeks, 1 month, 3 months, 6 months, 1 year, all time. One appears only
//           once the student has that much history; nothing is ever greyed out. The bar itself is
//           ProgressSpans.tsx, apart, so a page that draws only the graph (the website) loads no
//           animation library.
//   Graph   both axes fit what is shown. Pointing at, dragging along or arrowing through the line
//           reports the day to the caller, which shows that day's value above the graph: nothing
//           floats over it, and there is no key. Marked days (full-length exams) are small points
//           with a ring breathing out; the day being looked at is a gray dot. Points may stand a
//           week apart (a parent's long spans of study time, one point a week) as well as a day.
//           A last point still filling up (today, half done) is drawn dotted, to a hollow point.
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import styles from "./progress.module.css";
import { daysBetween } from "@/lib/dates/calendar-days";
import { dateOf, long, short, todayOf, type Student } from "./progressData";

/** The spans of time a graph can show. `said` follows the number on a ticker: "+150 all time",
 *  "−30 past 7 days". It is not a sentence (founder, 2026-11-15). */
export const SPANS = [
  { key: "1d", label: "Today", brief: "1D", days: 1, said: "today" },
  { key: "7d", label: "7 days", brief: "7D", days: 7, said: "past 7 days" },
  { key: "2w", label: "2 weeks", brief: "2W", days: 14, said: "past 2 weeks" },
  { key: "1m", label: "1 month", brief: "1M", days: 30, said: "past month" },
  { key: "3m", label: "3 months", brief: "3M", days: 91, said: "past 3 months" },
  { key: "6m", label: "6 months", brief: "6M", days: 182, said: "past 6 months" },
  { key: "1y", label: "1 year", brief: "1Y", days: 365, said: "past year" },
  { key: "all", label: "All time", brief: "All", days: Infinity, said: "all time" },
] as const;
export type SpanKey = (typeof SPANS)[number]["key"];
export type Span = (typeof SPANS)[number];

/** The spans a student can choose from: each appears once they have that much history. `all` says
 *  whether all time is one of them. It is not for a count that only ever adds up (time, questions,
 *  skills, exams): there "all time" is just the number again (founder, 2026-11-16). */
export const spansFor = (history: number, all = true, skip: readonly SpanKey[] = []): Span[] => {
  const open = SPANS.filter(
    (s) => !skip.includes(s.key) && (s.days === Infinity ? all : history >= s.days)
  );
  return open.length ? open : [SPANS[0]];
};

/** The span to show: the one wanted if it can be chosen, otherwise the longest that can. */
export const spanFor = (
  wanted: SpanKey | null,
  history: number,
  all = true,
  skip: readonly SpanKey[] = []
): Span => {
  const open = spansFor(history, all, skip);
  return open.find((s) => s.key === wanted) ?? open[open.length - 1];
};

/** Marks along the days shown: days for a week or two, weeks for a couple of months, then months. */
function dayMarks(student: Student, from: number): { day: number; label: string }[] {
  const { days } = student;
  const span = days - from;
  const marks: { day: number; label: string }[] = [];
  if (span > 100) {
    const first = dateOf(student, 0);
    const start = dateOf(student, from);
    const at = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    const today = todayOf(student);
    while (at <= today) {
      marks.push({
        day: daysBetween(first, at),
        label: at.toLocaleDateString("en-US", { month: "short" }),
      });
      at.setMonth(at.getMonth() + 1);
    }
    return marks;
  }
  const step = span <= 8 ? 1 : span <= 16 ? 2 : span <= 32 ? 4 : span <= 70 ? 7 : 14;
  for (let day = days; day >= from; day -= step)
    marks.unshift({ day, label: short(dateOf(student, day)) });
  return marks;
}

/** Round numbers to mark up the side, in steps that suit the range shown (1, 2 or 5 times a power of
 *  ten), never finer than `finest` and never outside `least` to `most`. */
/** The end and the side of the goal's line where the graph runs through none of the goal's words; null when it
 *  runs through all four. */
export function goalSpot(
  points: readonly { day: number; value: number }[],
  goal: { value: number; label: string },
  plot: {
    x: (day: number) => number;
    y: (value: number) => number;
    left: number;
    right: number;
    floor: number;
  }
): { start: boolean; below: boolean } | null {
  const wide = goal.label.length * 7.4 + 8;
  const line = plot.y(goal.value);
  for (const start of [true, false])
    for (const below of [false, true]) {
      if (below && line + 24 >= plot.floor) continue;
      const [x0, x1] = start ? [plot.left, plot.left + wide] : [plot.right - wide, plot.right];
      const [y0, y1] = below ? [line + 3, line + 22] : [line - 20, line - 3];
      const through = points.slice(1).some((p, i) => {
        const a = [plot.x(points[i].day), plot.y(points[i].value)];
        const b = [plot.x(p.day), plot.y(p.value)];
        if (b[0] < x0 || a[0] > x1) return false;
        const at = (x: number) =>
          b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
        const [p0, p1] = [at(Math.max(x0, a[0])), at(Math.min(x1, b[0]))];
        return Math.min(p0, p1) < y1 && Math.max(p0, p1) > y0;
      });
      if (!through) return { start, below };
    }
  return null;
}

export function niceMarks(
  values: number[],
  { least = -Infinity, most = Infinity, finest = 1 } = {}
): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const raw = Math.max(high - low, finest * 2) / 4;
  const size = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / size;
  const step = Math.max(finest, (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * size);
  const from = Math.max(least, Math.floor((low - step * 0.25) / step) * step);
  let to = Math.min(most, Math.ceil((high + step * 0.25) / step) * step);
  if (to <= from) to = from + step;
  const marks: number[] = [];
  for (let s = from; s <= to + step / 1000; s += step) marks.push(Math.round(s * 1000) / 1000);
  // a ceiling that is not a round step (the number of skills) still has to be the top mark: without it the top
  // of the graph sat below the highest value and the line ran up out of the graph
  if (marks[marks.length - 1] < high) marks.push(to >= high ? to : high);
  return marks;
}

export type Dot = { day: number; value: number };

export function Graph({
  student,
  from,
  points,
  ticks,
  format = String,
  marked = [],
  goal,
  stops,
  flip = false,
  open = false,
  label,
  say,
  at,
  setAt,
}: {
  student: Student;
  /** The first day shown. */
  from: number;
  /** One point for every day shown, in order. */
  points: Dot[];
  /** The values to mark up the side, lowest first: they set the top and the foot of the graph. */
  ticks: number[];
  /** How a value up the side is written. */
  format?: (value: number) => string;
  /** Days to mark with a breathing point (full-length exams), at their own values. */
  marked?: Dot[];
  /** A level to aim at, drawn as a dashed line across the graph with its name at the right. */
  goal?: { value: number; label: string };
  /** The only days that can be pointed at, when the points between them are drawn and not known (the score between two
   *  exams): the dot then stands on the number said. */
  stops?: readonly number[];
  /** Draws the graph upside down, the lowest value at the top: for a number that is better when it
   *  is smaller (pacing), so that getting better rises. */
  flip?: boolean;
  /** The last point is not finished yet (today's study so far): its piece of line is dotted and it
   *  ends in a hollow point, so a half day never reads as a drop. */
  open?: boolean;
  /** What the graph is of, for a screen reader. */
  label: string;
  /** What to say about one of the `points`, for a screen reader. */
  say: (index: number) => string;
  /** The day being pointed at, as a place in `points`, or none. */
  at: number | null;
  setAt: (at: number | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // two graphs can share a page: each keeps its own frame and fill
  const id = useId();
  const [width, setWidth] = useState(0);
  const [tall, setTall] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    // the graph takes whatever height its piece of glass has left over, never less than its own
    const watch = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width));
      setTall(Math.round(entry.contentRect.height));
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const narrow = width < 520;
  // its least height is set in the stylesheet (less on a phone, less again on a short phone); the
  // drawing is as tall as the box turns out to be
  const height = Math.max(120, tall);
  const pad = { left: 46, right: narrow ? 14 : 22, top: 30, bottom: 30 };
  const inner = Math.max(1, width - pad.left - pad.right);
  const days = useMemo(() => dayMarks(student, from), [student, from]);
  const x = (day: number) => pad.left + ((day - from) / Math.max(1, student.days - from)) * inner;
  const y = (value: number) => {
    const share = (value - ticks[0]) / (ticks[ticks.length - 1] - ticks[0]);
    return pad.top + (flip ? share : 1 - share) * (height - pad.top - pad.bottom);
  };
  const toPoint = (p: Dot, i: number) =>
    `${i ? "L" : "M"}${x(p.day).toFixed(1)} ${y(p.value).toFixed(1)}`;
  const line = points.map(toPoint).join("");
  // an unfinished last point: the solid line stops a point short and a dotted piece carries on
  const unfinished = open && points.length > 1;
  const solid = unfinished ? points.slice(0, -1).map(toPoint).join("") : line;
  const tail = unfinished ? points.slice(-2).map(toPoint).join("") : "";
  const floor = height - pad.bottom;
  const area = `${line}L${x(points[points.length - 1].day)} ${floor}L${x(points[0].day)} ${floor}Z`;
  const shown = at === null ? null : (points[at] ?? null);
  // where the goal's name goes: the end of the graph where the line is farther from the goal, and
  // the side of the goal line away from the line there (but never down among the dates)
  const ends = [points[0].value, points[points.length - 1].value];
  const spot =
    goal && goalSpot(points, goal, { x, y, left: pad.left, right: width - pad.right, floor });
  const goalAtStart = spot
    ? spot.start
    : goal
      ? Math.abs(ends[0] - goal.value) > Math.abs(ends[1] - goal.value)
      : false;
  const goalBelow = spot ? spot.below : goal ? y(ends[goalAtStart ? 0 : 1]) < y(goal.value) : false;
  // an exam's score stands over its point. The first, at the graph's left edge, is moved in to fit, and
  // over a line that climbs from there it would lie on the line: it goes under the point, or, down among
  // the dates, is left out
  const scoreY = (mark: Dot): number | null => {
    const top = y(mark.value);
    const climbs = points.some(
      (p) => p.day > mark.day && x(p.day) <= pad.left + 40 && y(p.value) < top
    );
    // at the foot of a dip the line comes down and climbs away on both sides of it: under the point is clear
    const low = (side: -1 | 1) =>
      points.some((p) => {
        const off = (x(p.day) - x(mark.day)) * side;
        return off > 0 && off <= 20 && y(p.value) < top - 8;
      });
    if (low(-1) && low(1) && top + 21 <= floor - 4) return top + 21;
    if (x(mark.day) >= pad.left + 16 || !climbs) return top - 11;
    return top + 21 <= floor - 4 ? top + 21 : null;
  };
  /** Where its words stand against the point: in the middle, or on the side the line does not come down from or climb
   *  away to, which went through them. */
  const scoreSide = (mark: Dot): "start" | "middle" | "end" => {
    /** How high the line stands where the words would end, on one side. */
    const above = (side: -1 | 1) => {
      const at = x(mark.day) + side * 14;
      const i = points.findIndex((p) => x(p.day) >= at);
      const [p, q] = [points[i - 1], points[i]];
      if (!p || !q) return false;
      const t = (at - x(p.day)) / (x(q.day) - x(p.day));
      return y(p.value) + (y(q.value) - y(p.value)) * t < y(mark.value) - 6;
    };
    if ((scoreY(mark) ?? 0) > y(mark.value)) return "middle";
    return above(-1) ? "start" : above(1) && x(mark.day) >= pad.left + 40 ? "end" : "middle";
  };
  // up the side, a mark is written only if it clears the one above it by 16 pixels: on a low graph
  // every second one is left as a line alone, and the top mark is always written
  const written = new Set<number>();
  let last = -Infinity;
  (flip ? ticks : [...ticks].reverse()).forEach((value) => {
    if (y(value) - last >= 16) {
      written.add(value);
      last = y(value);
    }
  });
  // name only as many days as fit: about 62 pixels each
  const skip = Math.max(1, Math.ceil((days.length * 62) / inner));

  /** The places of the days that can be pointed at, and the one nearest a day. */
  const places = stops && points.flatMap((p, i) => (stops.includes(p.day) ? [i] : []));
  const near = (day: number) =>
    (places ?? []).reduce(
      (best, i) => (Math.abs(points[i].day - day) < Math.abs(points[best].day - day) ? i : best),
      points.length - 1
    );
  const find = (e: PointerEvent<HTMLDivElement>) => {
    const left = e.currentTarget.getBoundingClientRect().left;
    const day = from + ((e.clientX - left - pad.left) / inner) * (student.days - from);
    // the points stand evenly, a day or a week apart, so the nearest one is found by counting
    const step = points.length > 1 ? points[1].day - points[0].day : 1;
    if (stops) return setAt(near(day));
    setAt(Math.min(points.length - 1, Math.max(0, Math.round((day - points[0].day) / step))));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = points.length - 1;
    const here = at ?? last;
    const before = places ? (places.findLast((i) => i < here) ?? here) : here - 1;
    const after = places ? (places.find((i) => i > here) ?? here) : here + 1;
    const to =
      e.key === "ArrowLeft"
        ? Math.max(0, before)
        : e.key === "ArrowRight"
          ? Math.min(last, after)
          : e.key === "Home"
            ? (places?.[0] ?? 0)
            : e.key === "End"
              ? last
              : null;
    if (to === null) return;
    e.preventDefault();
    setAt(to);
  };

  return (
    <div
      ref={box}
      className={styles.graph}
      role="slider"
      tabIndex={0}
      aria-label={`${label} over time`}
      aria-valuemin={0}
      aria-valuemax={points.length - 1}
      aria-valuenow={at ?? points.length - 1}
      aria-valuetext={`${long(dateOf(student, (shown ?? points[points.length - 1]).day))}: ${say(at ?? points.length - 1)}`}
      onPointerMove={find}
      onPointerDown={(e) => {
        // a finger keeps hold of the graph even if it strays above or below it
        e.currentTarget.setPointerCapture(e.pointerId);
        find(e);
      }}
      onPointerUp={(e) => e.pointerType !== "mouse" && setAt(null)}
      onPointerCancel={() => setAt(null)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={key}
    >
      {width > 0 && (
        <svg
          key={`${student.label} ${label} ${from}`}
          width={width}
          height={height}
          aria-hidden="true"
        >
          <defs>
            {/* nothing drawn for the line may ever leave the plot, whatever the numbers */}
            <clipPath id={`kp-graph-plot${id}`}>
              <rect
                x={pad.left - 4}
                y={pad.top - 4}
                width={inner + 8}
                height={floor - pad.top + 8}
              />
            </clipPath>
            <linearGradient id={`kp-graph-fill${id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--trend)" stopOpacity="0.36" />
              <stop offset="1" stopColor="var(--trend)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((value) => (
            <g key={value}>
              <path className={styles.rule} d={`M${pad.left} ${y(value)}H${width - pad.right}`} />
              {written.has(value) && (
                <text className={styles.mark} x={pad.left - 10} y={y(value) + 4.5} textAnchor="end">
                  {format(value)}
                </text>
              )}
            </g>
          ))}
          {days.map((mark, i) => (
            <text
              key={mark.day}
              className={styles.mark}
              x={x(mark.day)}
              y={height - 8}
              textAnchor={
                mark.day === student.days ? "end" : mark.day === from ? "start" : "middle"
              }
            >
              {(days.length - 1 - i) % skip ? "" : mark.label}
            </text>
          ))}
          <path
            className={styles.area}
            d={area}
            fill={`url(#kp-graph-fill${id})`}
            clipPath={`url(#kp-graph-plot${id})`}
          />
          {goal && (
            <>
              <path
                className={styles.goal}
                d={`M${pad.left} ${y(goal.value)}H${width - pad.right}`}
              />
              {/* the goal's name sits at the end where the line is farther from it, so the line never
                  runs through the words */}
              <text
                className={styles.goalName}
                data-crowded={!spot || undefined}
                x={goalAtStart ? pad.left + 4 : width - pad.right}
                y={y(goal.value) + (goalBelow && y(goal.value) + 24 < floor ? 17 : -7)}
                textAnchor={goalAtStart ? "start" : "end"}
              >
                {goal.label}
              </text>
            </>
          )}
          <path
            className={styles.line}
            d={solid}
            pathLength={1}
            clipPath={`url(#kp-graph-plot${id})`}
          />
          {unfinished && (
            <>
              <path className={styles.lineOpen} d={tail} clipPath={`url(#kp-graph-plot${id})`} />
              {!shown && (
                <circle
                  className={styles.openEnd}
                  cx={x(points[points.length - 1].day)}
                  cy={y(points[points.length - 1].value)}
                  r="4.500"
                />
              )}
            </>
          )}
          {marked.map((mark, i) => (
            <g key={mark.day}>
              <circle
                className={styles.ring}
                style={{ "--lag": `${(i % 4) * -0.6}s` } as CSSProperties}
                cx={x(mark.day)}
                cy={y(mark.value)}
                r="3.500"
              />
              <circle className={styles.exam} cx={x(mark.day)} cy={y(mark.value)} r="3.500" />
              {marked.length <= 6 && scoreY(mark) !== null && (
                <text
                  className={styles.examScore}
                  x={
                    scoreSide(mark) === "middle"
                      ? Math.max(pad.left + 16, x(mark.day))
                      : x(mark.day) + (scoreSide(mark) === "start" ? 1 : -1)
                  }
                  y={scoreY(mark) ?? undefined}
                  textAnchor={scoreSide(mark)}
                >
                  {format(mark.value)}
                </text>
              )}
            </g>
          ))}
          {/* a single day is a line of one point, which draws nothing: it is shown as a dot */}
          {points.length === 1 && !shown && (
            <circle
              className={styles.dot}
              data-only
              cx={x(points[0].day)}
              cy={y(points[0].value)}
              r="5"
            />
          )}
          {shown && (
            <>
              <path className={styles.hair} d={`M${x(shown.day)} ${pad.top - 8}V${floor}`} />
              <circle className={styles.dot} cx={x(shown.day)} cy={y(shown.value)} r="5" />
            </>
          )}
        </svg>
      )}
    </div>
  );
}

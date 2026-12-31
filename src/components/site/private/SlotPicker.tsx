"use client";

// A day and a time, picked the way a booking page does it: a row of dates you flick through, then the open
// times for that day. The free call uses it, to book one (CallForm.tsx) and to move it (CallKept.tsx). The
// days and times are the family's own (src/lib/calls/times.ts); a day with nothing left is shown and cannot
// be picked. Each group (days, times) is one Tab stop that the arrow keys move through, the way radio
// buttons work.
import { useEffect, useRef, useState } from "react";
import { clockIn, placeIn, type CallDay } from "@/lib/calls/times";

const noonOf = (key: string) => new Date(`${key}T12:00:00Z`);
const longDay = (key: string) =>
  noonOf(key).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

/** A group of radio buttons is one Tab stop: the arrows move to a button and pick it, as a set of radio
 *  buttons does. In a line (the days) every arrow goes to the next or the previous one, round the end. In
 *  a grid (call times, four to a row, a taken quarter leaving its place empty) Left and Right go one
 *  along, and Up and Down go a row up or down in the same column, stopping at the ends. Home and End go
 *  to the first and the last. */
function onArrows(pick: (b: HTMLButtonElement) => void, scroll: boolean, columns = 0) {
  return (e: React.KeyboardEvent<HTMLDivElement>) => {
    const all = [
      ...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'),
    ];
    const at = all.indexOf(e.target as HTMLButtonElement);
    if (at < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = all.length;
    let to: number | null = null;
    if (e.key === "Home") to = 0;
    else if (e.key === "End") to = n - 1;
    else if (columns && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      // the same column a row on, by place in the grid (the places include the empty ones)
      const cells = [...e.currentTarget.children];
      const place = cells.indexOf(all[at]) + (e.key === "ArrowDown" ? columns : -columns);
      const there = cells[place];
      to = there ? all.indexOf(there as HTMLButtonElement) : at;
      if (to < 0) {
        // an empty place: the nearest time in that row
        const row = cells.slice(place - (place % columns), place - (place % columns) + columns);
        const near = row.find((c) => all.includes(c as HTMLButtonElement));
        to = near ? all.indexOf(near as HTMLButtonElement) : at;
      }
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown")
      to = columns ? Math.min(at + 1, n - 1) : (at + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      to = columns ? Math.max(at - 1, 0) : (at - 1 + n) % n;
    if (to === null) return;
    e.preventDefault();
    if (to === at) return;
    // the days strip scrolls itself to the picked day (below), so the page never moves
    all[to].focus({ preventScroll: !scroll });
    pick(all[to]);
  };
}

export interface SlotWords {
  pickDay: string;
  pickTime: string;
  earlier: string;
  later: string;
  none: string;
}

export default function SlotPicker({
  days,
  day,
  time,
  zone,
  onDay,
  onTime,
  w,
}: {
  days: CallDay[];
  /** The day shown, YYYY-MM-DD. */
  day: string;
  /** The time picked, as a moment. */
  time: number | null;
  /** The time zone the times are said in. */
  zone: string;
  onDay: (day: string) => void;
  onTime: (at: number) => void;
  w: SlotWords;
}) {
  const strip = useRef<HTMLDivElement>(null);
  /** The group that last held focus, while it still does. */
  const held = useRef<HTMLDivElement | null>(null);
  const open = days.find((d) => d.key === day)?.open ?? [];
  // calls sit four to a row, one row an hour: a taken quarter leaves its place empty, so each column stays
  // one quarter (:00, :15, :30, :45). An hour with nothing open has no row.
  const places = new Map<number, (number | null)[]>();
  for (const at of open) {
    const { hour, minute } = placeIn(at, zone);
    const row = places.get(hour) ?? [null, null, null, null];
    row[Math.floor(minute / 15)] = at;
    places.set(hour, row);
  }
  const rows = [...places.values()].flat();
  // the one Tab stop in each group: the picked day or time, or else the first that can be picked
  const pickable = days.filter((d) => d.open.length > 0).map((d) => d.key);
  const dayStop = pickable.includes(day) ? day : pickable[0];
  const timeStop = time !== null && open.includes(time) ? time : open[0];
  /** The day was last changed by an arrow key: the strip jumps and the times appear at once, with no
   *  entrance to replay on every press while a key is held. A tap keeps both. */
  const [byKey, setByKey] = useState(false);
  const [edge, setEdge] = useState({ start: true, end: false });
  /** The day the month label is for: the picked one, or the one in the middle as the dates are flicked through. */
  const [mid, setMid] = useState<string | null>(null);
  const month = noonOf(mid ?? day).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  // the picked day stays in view; only the strip moves, never the page. It glides after a tap, and jumps
  // after an arrow key or when the visitor asks for less motion
  useEffect(() => {
    const el = strip.current;
    const on = el?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el || !on) return;
    const left = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    const still = byKey || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: still ? "auto" : "smooth" });
  }, [day, byKey]);

  // a focused day or time can go away under the visitor (somebody else takes it, the day fills): the browser then
  // drops focus on the page, so it goes back to that group's Tab stop
  useEffect(() => {
    const group = held.current;
    const at = document.activeElement;
    if (!group || (at && at !== document.body && !(at as HTMLButtonElement).disabled)) return;
    group
      .querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
      ?.focus({ preventScroll: true });
  });
  const hold = {
    onFocus: (e: React.FocusEvent<HTMLDivElement>) => void (held.current = e.currentTarget),
    onBlur: (e: React.FocusEvent<HTMLDivElement>) => {
      const gone: Element = e.target;
      // focus lost because the button went away or was switched off: keep the group, to hand it back
      if (!e.relatedTarget && (!gone.isConnected || gone.matches(":disabled"))) return;
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) held.current = null;
    },
  };

  // the arrows page a week at a time and go quiet at either end
  const flick = (dir: 1 | -1) => {
    const el = strip.current;
    const one = el?.querySelector<HTMLElement>("button");
    if (!el || !one) return;
    const step = one.offsetWidth + 8;
    el.scrollBy({ left: dir * step * 7, behavior: "smooth" });
  };
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const read = () => {
      setEdge({
        start: el.scrollLeft < 4,
        end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4,
      });
      const box = el.getBoundingClientRect();
      const on = el.querySelector('[aria-checked="true"]')?.getBoundingClientRect();
      if (on && on.left >= box.left - 4 && on.right <= box.right + 4) return setMid(null);
      const centre = box.left + el.clientWidth / 2;
      const at = [...el.querySelectorAll<HTMLElement>("button")].find(
        (b) => b.getBoundingClientRect().right >= centre
      );
      setMid(at?.dataset.day ?? null);
    };
    read();
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, [days]);

  return (
    <div className="sp">
      <div className="sp-top">
        <b key={month} className="sp-month">
          {month}
        </b>
        <span>
          <button
            type="button"
            aria-label={w.earlier}
            disabled={edge.start}
            onClick={() => flick(-1)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12 4.5 6.5 10l5.5 5.5" />
            </svg>
          </button>
          <button type="button" aria-label={w.later} disabled={edge.end} onClick={() => flick(1)}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M8 4.5 13.5 10 8 15.5" />
            </svg>
          </button>
        </span>
      </div>
      <div
        className="sp-days"
        role="radiogroup"
        aria-label={w.pickDay}
        ref={strip}
        {...hold}
        onKeyDown={onArrows((b) => {
          setByKey(true);
          onDay(b.dataset.day!);
        }, false)}
      >
        {days.map(({ key, open: left }) => {
          const n = left.length;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={key === day}
              aria-label={longDay(key)}
              data-day={key}
              tabIndex={key === dayStop ? 0 : -1}
              disabled={!n}
              onClick={() => {
                setByKey(false);
                onDay(key);
              }}
            >
              <span>
                {noonOf(key).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
              </span>
              <b>{noonOf(key).getUTCDate()}</b>
              <i data-many={n > 3 || undefined} />
            </button>
          );
        })}
      </div>
      <div
        className="sp-times"
        data-quarters
        role="radiogroup"
        aria-label={w.pickTime}
        key={day}
        data-still={byKey || undefined}
        {...hold}
        onKeyDown={onArrows((b) => onTime(Number(b.dataset.at)), true, 4)}
      >
        {open.length ? (
          rows.map((at, i) =>
            at === null ? (
              <span key={`gone-${i}`} aria-hidden="true" />
            ) : (
              <button
                key={at}
                type="button"
                role="radio"
                aria-checked={time === at}
                data-at={at}
                tabIndex={at === timeStop ? 0 : -1}
                style={{ "--i": Math.min(i >> 2, 8) } as React.CSSProperties}
                onClick={() => onTime(at)}
              >
                {clockIn(at, zone)}
              </button>
            )
          )
        ) : (
          <p>{w.none}</p>
        )}
      </div>
    </div>
  );
}

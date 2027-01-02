"use client";

// A day of the calendar that has a session of the student's own, pressed: what the session is, in a small window beside
// that day, with its Move and Cancel (Schedule.tsx). Escape or a press outside closes it. It stands inside the booking
// pane and scrolls with it; a phone has no room beside a day and keeps its list under the calendar.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./scheduleDay.module.css";

const GAP = 10;

export function DayWindow({
  day,
  name,
  onClose,
  children,
}: {
  /** The day's own button. */
  day: HTMLButtonElement;
  name: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  // beside the day: at its right, at its left where the pane ends, and under it where neither has room
  useLayoutEffect(() => {
    const box = el.current;
    const pane = box?.offsetParent as HTMLElement | null;
    if (!box || !pane) return;
    const place = () => {
      const [b, p] = [day.getBoundingClientRect(), pane.getBoundingClientRect()];
      // the page may be zoomed (larger text): what is measured is turned back into the page's own pixels
      const k = p.width / pane.offsetWidth || 1;
      const at = {
        l: (b.left - p.left) / k,
        t: (b.top - p.top) / k,
        w: b.width / k,
        h: b.height / k,
      };
      const room = pane.offsetWidth;
      const right = at.l + at.w + GAP;
      const left = at.l - GAP - box.offsetWidth;
      const beside = right + box.offsetWidth <= room ? right : left >= 0 ? left : null;
      box.style.left = `${beside ?? Math.min(Math.max(0, at.l + at.w / 2 - box.offsetWidth / 2), room - box.offsetWidth)}px`;
      box.style.top = `${beside === null ? at.t + at.h + GAP : Math.max(0, Math.min(at.t - 8, pane.offsetHeight - box.offsetHeight))}px`;
      box.style.transformOrigin =
        beside === null ? "50% 0" : beside === right ? "0 24px" : "100% 24px";
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(pane);
    sized.observe(box);
    return () => sized.disconnect();
  }, [day]);

  useEffect(() => {
    const box = el.current;
    box?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
      day.focus({ preventScroll: true });
    };
    const out = (e: PointerEvent) => {
      const to = e.target as Node;
      if (!box?.contains(to) && !day.contains(to)) onClose();
    };
    window.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", out);
    return () => {
      window.removeEventListener("keydown", key, true);
      document.removeEventListener("pointerdown", out);
    };
  }, [day, onClose]);

  return (
    <div ref={el} className={styles.window} role="dialog" aria-label={name} tabIndex={-1}>
      {children}
    </div>
  );
}

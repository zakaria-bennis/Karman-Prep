"use client";

// The five things a tutor gets, beside the tutor portal itself (founder, 2026-12-22: "show them what the
// actual portal looks like in dark mode ... an auto-flipping slideshow based on the five points"). Each point
// has its own real screen, taken from the portal over made-up students (scripts/dev/tutor-page-shots.mjs):
// on a MacBook, or in the iPhone frame on a phone. It turns to the next by itself while it is on
// screen. The pointer or the keyboard on it holds it, a press on a point shows that one and stops the
// turning for good, and with less motion it never turns.
//   The ring drawing itself round a point's symbol is the clock: the next point comes when it closes.
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Sticker } from "@/app/dashboard/student/_portal/stickers";
import { Mark } from "@/app/tutor/_portal/marks";
import MacFrame from "@/components/site/MacFrame";
import PhoneFrame from "@/components/site/PhoneFrame";

/** The points in their order, each with its screen's file name, its symbol and that symbol's own color.
 *  The symbols are the portals' own menu icons (stickers.tsx, marks.tsx). */
export const POINTS = [
  { shot: "prepare", color: "#4f7fc4", icon: <Sticker name="library" size={28} /> },
  { shot: "session", color: "#e2772e", icon: <Sticker name="mistakes" size={28} /> },
  { shot: "parents", color: "#e8588a", icon: <Mark name="statuses" size={28} /> },
  { shot: "students", color: "#8d7bea", icon: <Mark name="students" size={28} /> },
  { shot: "progress", color: "#2f9e6f", icon: <Sticker name="progress" size={28} /> },
] as const;

function Symbol({
  icon,
  color,
  turning,
  onDone,
}: {
  icon: ReactNode;
  color: string;
  turning: boolean;
  onDone: () => void;
}) {
  return (
    <span className="pt-sym" style={{ "--mark": color } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <circle className="pt-disc" cx="24" cy="24" r="22" />
        {turning && (
          <circle
            className="pt-ring"
            cx="24"
            cy="24"
            r="22"
            pathLength={1}
            onAnimationEnd={onDone}
          />
        )}
      </svg>
      {icon}
    </span>
  );
}

export default function PortalTour({
  rows,
  alts,
  label,
}: {
  /** The five points: the bold words, then the line under them. */
  rows: readonly (readonly [string, string])[];
  /** What each screen shows, for a screen reader. */
  alts: readonly string[];
  label: string;
}) {
  const [at, setAt] = useState(0);
  /** Turning by itself, until someone presses a point. */
  const [turns, setTurns] = useState(true);
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!box.current) return;
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const show = (i: number) => {
    setAt((i + rows.length) % rows.length);
    setTurns(false);
  };
  const keys = (e: KeyboardEvent) => {
    const to =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? at + 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
          ? at - 1
          : null;
    if (to === null) return;
    e.preventDefault();
    show(to);
    tabs.current[(to + rows.length) % rows.length]?.focus();
  };

  return (
    <div
      ref={box}
      className="pt"
      data-hold={!seen || held || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="pt-list" role="tablist" aria-label={label} onKeyDown={keys}>
        {rows.map(([name, line], i) => (
          <button
            key={name}
            ref={(el) => void (tabs.current[i] = el)}
            type="button"
            role="tab"
            id={`pt-${i}`}
            aria-selected={i === at}
            aria-controls="pt-screen"
            tabIndex={i === at ? 0 : -1}
            onClick={() => show(i)}
          >
            <Symbol
              icon={POINTS[i]?.icon}
              color={POINTS[i]?.color ?? ""}
              turning={turns && i === at}
              onDone={() => setAt((i + 1) % rows.length)}
            />
            <span className="pt-say">
              <b>{name}</b>
              <small>{line}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="pt-screen" role="tabpanel" id="pt-screen" aria-labelledby={`pt-${at}`}>
        <div className="pt-desk">
          <MacFrame>
            {POINTS.map((p, i) => (
              <img
                key={p.shot}
                src={`/site/tutors/${p.shot}-desk.webp`}
                alt={i === at ? alts[i] : ""}
                aria-hidden={i !== at || undefined}
                data-on={i === at || undefined}
                width={1104}
                height={714}
                loading="lazy"
                decoding="async"
              />
            ))}
          </MacFrame>
        </div>
        <div className="pt-phone">
          <PhoneFrame>
            <div className="scr-host">
              {POINTS.map((p, i) => (
                <img
                  key={p.shot}
                  src={`/site/tutors/${p.shot}-phone.webp`}
                  alt={i === at ? alts[i] : ""}
                  aria-hidden={i !== at || undefined}
                  data-on={i === at || undefined}
                  width={440}
                  height={956}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
          </PhoneFrame>
        </div>
      </div>
    </div>
  );
}

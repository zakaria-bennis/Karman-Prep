"use client";

// The five things a tutor gets, beside the tutor portal itself (founder, 2026-12-22: "show them what the
// actual portal looks like in dark mode ... an auto-flipping slideshow based on the five points"). Each point
// has its own real screen, taken from the portal over made-up students (scripts/dev/tutor-page-shots.mjs):
// a desktop's, or a phone's in the iPhone frame on a phone. It turns to the next by itself while it is on
// screen. The pointer or the keyboard on it holds it, a press on a point shows that one and stops the
// turning for good, and with less motion it never turns.
//   The ring drawing itself round a point's symbol is the clock: the next point comes when it closes.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import PhoneFrame from "@/components/site/PhoneFrame";

/** The points in their order, each with its screen's file name and its symbol. */
export const POINTS = [
  {
    shot: "prepare",
    icon: "M6.500 4.500h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM9 3h6v3H9zM8.500 13.500l2.500 2.500 4.500-5",
  },
  {
    shot: "session",
    icon: "M4.500 4.500h15a1.500 1.500 0 0 1 1.500 1.500v9.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 15.500V6a1.500 1.500 0 0 1 1.500-1.500zM8.500 20.500h7M9.200 13.500l.7-2.600 4.600-4.600 1.900 1.900-4.600 4.600z",
  },
  {
    shot: "parents",
    icon: "M4.500 5.500h15A1.500 1.500 0 0 1 21 7v10a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17V7a1.500 1.500 0 0 1 1.500-1.500zM3.700 7l8.300 6 8.300-6",
  },
  {
    shot: "students",
    icon: "M9 5.300a3.200 3.200 0 1 1 0 6.400 3.200 3.200 0 0 1 0-6.400zM2.800 19.500c.5-3.300 2.900-5 6.200-5s5.700 1.700 6.200 5M15.600 5.700a3.200 3.200 0 0 1 0 5.600M17.800 14.900c2 .7 3.200 2.300 3.500 4.600",
  },
  {
    shot: "progress",
    icon: "M3.500 20h17M4.500 15.500l5-5 3.500 3.500 6.500-7.500M15 6.500h4.500V11",
  },
] as const;

function Symbol({ d, turning, onDone }: { d: string; turning: boolean; onDone: () => void }) {
  return (
    <svg className="pt-sym" viewBox="0 0 44 44" aria-hidden="true">
      <circle className="pt-disc" cx="22" cy="22" r="20" />
      {turning && (
        <circle className="pt-ring" cx="22" cy="22" r="20" pathLength={1} onAnimationEnd={onDone} />
      )}
      <path d={d} transform="translate(10 10)" />
    </svg>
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
              d={POINTS[i]?.icon ?? ""}
              turning={turns && i === at}
              onDone={() => setAt((i + 1) % rows.length)}
            />
            <span>
              <b>{name}</b>
              <small>{line}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="pt-screen" role="tabpanel" id="pt-screen" aria-labelledby={`pt-${at}`}>
        <div className="pt-desk">
          {POINTS.map((p, i) => (
            <img
              key={p.shot}
              src={`/site/tutors/${p.shot}-desk.webp`}
              alt={i === at ? alts[i] : ""}
              aria-hidden={i !== at || undefined}
              data-on={i === at || undefined}
              width={1200}
              height={800}
              loading="lazy"
              decoding="async"
            />
          ))}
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

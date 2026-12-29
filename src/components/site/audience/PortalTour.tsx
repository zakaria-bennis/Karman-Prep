"use client";

// The five things a tutor gets, beside the tutor portal itself (founder, 2026-12-22: "show them what the
// actual portal looks like in dark mode ... an auto-flipping slideshow based on the five points"). Each point
// has its own real screen, taken from the portal over made-up students (scripts/dev/tutor-page-shots.mjs):
// on a MacBook, or in the iPhone frame on a phone. It turns to the next by itself while it is on
// screen. The pointer or the keyboard on it holds it, a press on a point shows that one and stops the
// turning for good, and with less motion it never turns.
//   The clock is an animation nobody sees (.pt-clock): holding the show pauses it, and the next point comes
// when it ends.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Sticker } from "@/app/dashboard/student/_portal/stickers";
import { Mark } from "@/app/tutor/_portal/marks";
import MacFrame from "@/components/site/MacFrame";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { Note } from "./Note";

/** The points in their order, each with its screen's file name, its symbol and that symbol's own color.
 *  The symbols are the portals' own menu icons (stickers.tsx, marks.tsx). */
export const POINTS = [
  { shot: "prepare", color: "#4f7fc4", icon: <Sticker name="library" size={44} /> },
  { shot: "session", color: "#e2772e", icon: <Sticker name="mistakes" size={44} /> },
  { shot: "parents", color: "#e8588a", icon: <Mark name="statuses" size={44} /> },
  { shot: "students", color: "#8d7bea", icon: <Mark name="students" size={44} /> },
  { shot: "progress", color: "#2f9e6f", icon: <Sticker name="progress" size={44} /> },
] as const;

export default function PortalTour({
  rows,
  alts,
  notes,
  label,
}: {
  /** The five points: the bold words, then the line under them. */
  rows: readonly (readonly [string, string])[];
  /** What each screen shows, for a screen reader. */
  alts: readonly string[];
  /** The words laid on two of the screens: what is already done, and the tools. */
  notes: Readonly<Record<"written" | "homework" | "send" | "tools", string>>;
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

  const shot = POINTS[at]?.shot;
  /** What is laid on the screen that shows. The phone's picture ends above the homework, which its button names;
   *  its tools stand without their words, which the MacBook's picture has. */
  const laid = (phone: boolean) =>
    shot === "session" ? (
      phone && <Note at="tools">{notes.tools}</Note>
    ) : shot === "parents" ? (
      <>
        <Note at="letter">{notes.written}</Note>
        {!phone && <Note at="homework">{notes.homework}</Note>}
        <Note at="send">{notes.send}</Note>
      </>
    ) : null;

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
            <span
              className="pt-sym"
              style={{ "--mark": POINTS[i]?.color } as CSSProperties}
              aria-hidden="true"
            >
              {POINTS[i]?.icon}
            </span>
            <span className="pt-say">
              <b>{name}</b>
              <small>{line}</small>
            </span>
          </button>
        ))}
        {turns && (
          <i
            key={at}
            className="pt-clock"
            aria-hidden="true"
            onAnimationEnd={() => setAt((at + 1) % rows.length)}
          />
        )}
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
                width={1240}
                height={802}
                loading="lazy"
                decoding="async"
              />
            ))}
          </MacFrame>
          {laid(false)}
        </div>
        <div className="pt-phone">
          <div className="au-noted">
            <PhoneFrame>
              <div className="scr-host">
                <PhoneStatus />
                {POINTS.map((p, i) => (
                  <img
                    key={p.shot}
                    src={`/site/tutors/${p.shot}-phone.webp`}
                    alt={i === at ? alts[i] : ""}
                    aria-hidden={i !== at || undefined}
                    data-on={i === at || undefined}
                    width={320}
                    height={701}
                    loading="lazy"
                    decoding="async"
                  />
                ))}
              </div>
            </PhoneFrame>
            {laid(true)}
          </div>
        </div>
      </div>
    </div>
  );
}

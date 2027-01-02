"use client";

// The six things a tutor gets, beside the tutor portal itself (founder, 2026-12-22: "show them what the
// actual portal looks like ... an auto-flipping slideshow based on the five points"; the sixth,
// scheduling, 2026-12-28). Each point has its own
// piece of the real portal, over made-up students (scripts/dev/tutor-page-shots.mjs). The opening has the page's one
// laptop (founder, 2026-12-28: "don't repeat laptop"), so here the panels stand on their own, and only the
// parents' update, which a tutor sends on the way out, is on a phone. By day they are the portal's light
// look, by night its dark one. It turns to the next by itself while it is on screen. The pointer or the
// keyboard on it holds it, a press on a point shows that one and stops the turning for good, and with less
// motion it never turns.
//   The clock is an animation nobody sees (.pt-clock): holding the show pauses it, and the next point comes
// when it ends.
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
import ByMode from "@/components/site/ByMode";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { PointMark } from "./PointMark";

/** The points in their order, each with its picture's name and size (desk, then phone), its symbol and that
 *  symbol's own color. The first two are drawn for this page (PointMark.tsx); the others are the portals'
 *  own menu icons (stickers.tsx, marks.tsx). `phone`: it is a whole screen, on an iPhone. */
export const POINTS: readonly {
  shot: string;
  phone?: true;
  desk: readonly [number, number];
  narrow: readonly [number, number];
  color: string;
  icon: ReactNode;
}[] = [
  {
    shot: "plan",
    desk: [640, 416],
    narrow: [351, 627],
    color: "#a08c74",
    icon: <PointMark name="next" size={44} />,
  },
  {
    shot: "mistakes",
    desk: [944, 596],
    narrow: [351, 542],
    color: "#e2772e",
    icon: <PointMark name="mistakes" size={44} />,
  },
  {
    shot: "update",
    phone: true,
    desk: [320, 701],
    narrow: [320, 701],
    color: "#e8588a",
    icon: <Mark name="statuses" size={44} />,
  },
  {
    shot: "students",
    desk: [1010, 605],
    narrow: [351, 690],
    color: "#8d7bea",
    icon: <Mark name="students" size={44} />,
  },
  {
    shot: "practice",
    desk: [944, 611],
    narrow: [351, 496],
    color: "#2f9e6f",
    icon: <Sticker name="progress" size={44} />,
  },
  {
    shot: "week",
    desk: [1010, 427],
    narrow: [351, 788],
    color: "#e5484d",
    icon: <Sticker name="schedule" size={44} />,
  },
];
/** One point's picture, by day and by night (ByMode.tsx). A panel is laid out anew for a phone. They stand below the
 *  opening, whose pictures come first ("low"). */
function Shot({ point, alt }: { point: (typeof POINTS)[number]; alt: string }) {
  const { shot, phone, desk, narrow } = point;
  const at = `/site/tutors/${shot}`;
  if (phone)
    return (
      <ByMode
        fetchPriority="low"
        src={`${at}-phone`}
        alt={alt}
        width={narrow[0]}
        height={narrow[1]}
      />
    );
  return (
    <>
      <ByMode
        fetchPriority="low"
        className="pt-wide"
        src={`${at}-desk`}
        alt={alt}
        width={desk[0]}
        height={desk[1]}
      />
      <ByMode
        fetchPriority="low"
        className="pt-narrow"
        src={`${at}-phone`}
        alt={alt}
        width={narrow[0]}
        height={narrow[1]}
      />
    </>
  );
}

export default function PortalTour({
  rows,
  alts,
  label,
}: {
  /** The six points: the bold words, then the line under them. */
  rows: readonly (readonly [string, string])[];
  /** What each screen shows, for a screen reader. */
  alts: readonly string[];
  label: string;
}) {
  const [at, setAt] = useState(0);
  /** Turning by itself, until someone presses a point. */
  const [turns, setTurns] = useState(true);
  const [seen, setSeen] = useState(false);
  /** A phone asks for the five pictures behind the first one only once the tour is a screen away (more-phone.css). */
  const [near, setNear] = useState(false);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!box.current) return;
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    watch.observe(box.current);
    const close = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), {
      rootMargin: "100% 0px",
    });
    close.observe(box.current);
    return () => {
      watch.disconnect();
      close.disconnect();
    };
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
      data-near={near || undefined}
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
        {POINTS.map((p, i) => (
          <div
            key={p.shot}
            className="pt-shot"
            data-on={i === at || undefined}
            data-phone={p.phone}
            aria-hidden={i !== at || undefined}
          >
            {p.phone ? (
              <PhoneFrame>
                <div className="scr-host">
                  <PhoneStatus />
                  <Shot point={p} alt={alts[i]} />
                </div>
              </PhoneFrame>
            ) : (
              <Shot point={p} alt={alts[i]} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

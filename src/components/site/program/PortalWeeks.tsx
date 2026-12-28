"use client";

// The parent portal over nine weeks (founder, 2026-12-27: "it needs to actually look like the parent portal's
// view"). The screens are the real portal, photographed on three evenings of one made-up student's program
// (scripts/dev/sales-page-shots.mjs): Home on the MacBook, Progress on the iPhone. The evenings pass by
// themselves while it is in view; the pointer holds one, and a press picks one.
import { useEffect, useRef, useState } from "react";
import MacFrame from "@/components/site/MacFrame";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { useStill } from "@/lib/painting/useStill";

export interface PortalWeek {
  week: string;
  score: string;
  line: string;
  /** The file's name in public/site/program. */
  shot: string;
}

const HOLD = 4200;

export default function PortalWeeks({
  title,
  label,
  weeks,
  alt,
}: {
  title: string;
  label: string;
  weeks: PortalWeek[];
  /** What a picture shows, with {week} and {score}. */
  alt: string;
}) {
  const still = useStill();
  const box = useRef<HTMLDivElement>(null);
  const picked = useRef(false);
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const runs = on && !held && !still;
  useEffect(() => {
    if (!runs || picked.current) return;
    const t = setTimeout(
      () => setAt((n) => (n + 1) % weeks.length),
      at === weeks.length - 1 ? HOLD * 1.6 : HOLD
    );
    return () => clearTimeout(t);
  }, [runs, at, weeks.length]);

  const shots = (size: "desk" | "phone") =>
    weeks.map((w, i) => (
      <img
        key={w.shot}
        src={`/site/program/${w.shot}-${size}.webp`}
        alt={i === at ? alt.replace("{week}", w.week).replace("{score}", w.score) : ""}
        aria-hidden={i !== at || undefined}
        data-on={i === at || undefined}
        width={size === "desk" ? 1240 : 375}
        height={size === "desk" ? 802 : 822}
        loading="lazy"
        decoding="async"
      />
    ));

  return (
    <div
      className="pgm-portal"
      ref={box}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      <div className="pgm-told">
        <h2 id="portal-h">{title}</h2>
        <div
          className="pgm-weeks"
          role="group"
          aria-label={label}
          style={{ "--at": at } as React.CSSProperties}
        >
          {weeks.map((w, i) => (
            <button
              key={w.shot}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                picked.current = true;
                setAt(i);
              }}
            >
              <small>{w.week}</small>
              <b>{w.score}</b>
              <span>{w.line}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="pgm-screens">
        <MacFrame>{shots("desk")}</MacFrame>
        <PhoneFrame>
          <div className="scr-host">
            <PhoneStatus />
            {shots("phone")}
          </div>
        </PhoneFrame>
      </div>
    </div>
  );
}

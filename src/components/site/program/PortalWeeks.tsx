"use client";

// The parent portal over nine weeks (founder, 2026-12-27: "it needs to actually look like the parent portal's
// view"). The screens are the real portal, photographed on three evenings of one made-up student's program
// (scripts/dev/sales-page-shots.mjs): Progress on the MacBook, Home on the iPhone, the same score on both. When it
// comes on screen the evenings pass once, below the target, past it, and to the last score, where it stays. The three
// weeks under the screens say the same and can be pressed. With less motion it stands on the last one. Beside
// them, what a parent follows and does there.
import { useEffect, useRef, useState } from "react";
import MacFrame from "@/components/site/MacFrame";
import PhoneFrame, { PhoneStatus } from "@/components/site/PhoneFrame";
import { useStill } from "@/lib/painting/useStill";

export interface PortalWeek {
  week: number;
  score: number;
  /** The file's name in public/site/program. */
  shot: string;
}

const HOLD = 3200;

export default function PortalWeeks({
  title,
  sees,
  weeks,
  target,
  words: w,
}: {
  title: string;
  /** What a parent can follow in the portal. */
  sees: string[];
  weeks: PortalWeek[];
  /** The score the student is guaranteed. */
  target: number;
  words: {
    /** What a picture shows, with {week}, {score} and {target}. */
    alt: string;
    week: string;
    toGo: string;
    past: string;
  };
}) {
  const still = useStill();
  const box = useRef<HTMLDivElement>(null);
  const last = weeks.length - 1;
  const [at, setAt] = useState(last);
  const [on, setOn] = useState(false);
  /** It has played to the end, or someone has chosen a week. */
  const done = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el || still) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    // before it is seen, back to the first week
    if (!done.current) setAt(0);
    return () => io.disconnect();
  }, [still]);
  useEffect(() => {
    if (still) return setAt(last);
    if (!on || done.current) return;
    if (at === last) {
      done.current = true;
      return;
    }
    const t = setTimeout(() => setAt(at + 1), HOLD);
    return () => clearTimeout(t);
  }, [on, still, at, last]);

  const shots = (size: "desk" | "phone") =>
    weeks.map((k, i) => (
      <img
        key={k.shot}
        src={`/site/program/${k.shot}-${size}.webp`}
        alt={
          i === at
            ? w.alt
                .replace("{week}", String(k.week))
                .replace("{score}", String(k.score))
                .replace("{target}", String(target))
            : ""
        }
        aria-hidden={i !== at || undefined}
        data-on={i === at || undefined}
        width={size === "desk" ? 1520 : 412}
        height={size === "desk" ? 983 : 903}
        loading="lazy"
        decoding="async"
      />
    ));
  const against = (score: number) =>
    score < target
      ? w.toGo.replace("{n}", String(target - score))
      : w.past.replace("{n}", String(score - target));

  return (
    <div className="pgm-portal" ref={box}>
      <div className="pgm-told">
        <h2 id="portal-h">{title}</h2>
        <ul className="pgm-sees">
          {sees.map((line) => (
            <li key={line}>
              <svg viewBox="0 0 22 22" aria-hidden="true">
                <path d="M4 11.500l4.800 4.800L18 6.500" />
              </svg>
              {line}
            </li>
          ))}
        </ul>
      </div>
      <div className="pgm-shown">
        <div className="pgm-screens">
          <MacFrame>{shots("desk")}</MacFrame>
          <PhoneFrame>
            <div className="scr-host">
              <PhoneStatus />
              {shots("phone")}
            </div>
          </PhoneFrame>
        </div>
        <div className="pgm-weeks" role="group" aria-labelledby="portal-h">
          {weeks.map((k, i) => (
            <button
              key={k.shot}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                done.current = true;
                setAt(i);
              }}
            >
              <span>{w.week.replace("{n}", String(k.week))}</span>
              <b>{k.score}</b>
              <span>{against(k.score)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

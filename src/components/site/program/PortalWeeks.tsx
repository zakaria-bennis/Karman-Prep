"use client";

// The parent portal over nine weeks: two of its real panels, the predicted score and what the student finished today,
// with no device round them (founder, 2026-12-28: "Live, no second laptop"). They are cut out of the portal on three
// evenings of one made-up student's program (scripts/dev/sales-page-shots.mjs); the glass behind them is the page's
// own (.pgm-panel). When they come on screen the evenings pass once, below the target, past it, and to the last score,
// where they stay. The three weeks under them say the same and can be pressed. With less motion they stand on the last
// one. Beside them, what a parent follows and does there. When each picture is fetched and shown: useShown.ts.
import { useEffect, useRef, useState } from "react";
import ByMode from "@/components/site/ByMode";
import { useStill } from "@/lib/painting/useStill";
import { useShown } from "./useShown";

export interface PortalWeek {
  week: number;
  score: number;
  /** The file's name in public/site/program. */
  shot: string;
}

const HOLD = 3200;

/** The panels, each picture's own size: the score as a laptop shows it and as a phone does (program-page.css picks). */
const PANELS = [
  ["score", 563, 677],
  ["score-phone", 366, 583],
  ["today", 366, 587],
] as const;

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
    /** What the score shows, with {week}, {score} and {target}. */
    alt: string;
    /** What the day shows, with {week}. */
    today: string;
    week: string;
    toGo: string;
    past: string;
  };
}) {
  const still = useStill();
  const { box, at, up, rest, press } = useShown<HTMLDivElement>();
  const last = weeks.length - 1;
  const [on, setOn] = useState(false);
  /** It has played to the end, or someone has chosen a week. */
  const done = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el || still) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [still, box]);
  useEffect(() => {
    if (still && !done.current) return press(last);
    if (!on || done.current) return;
    if (at === last) {
      done.current = true;
      return;
    }
    // a press on the week already up changes nothing else, so the turn asks again before it goes on
    const t = setTimeout(() => done.current || press(at + 1), HOLD);
    return () => clearTimeout(t);
  }, [on, still, at, last, press]);

  const fill = (alt: string, k: PortalWeek) =>
    alt
      .replace("{week}", String(k.week))
      .replace("{score}", String(k.score))
      .replace("{target}", String(target));
  const against = (score: number) =>
    score < target
      ? w.toGo.replace("{n}", String(target - score))
      : w.past.replace("{n}", String(score - target));

  return (
    <div className="pgm-portal">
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
      <div className="pgm-shown" ref={box}>
        <div className="pgm-panels">
          {PANELS.map(([panel, width, height]) => (
            <div className="pgm-panel" data-panel={panel} key={panel}>
              {weeks.map(
                (k, i) =>
                  (i === up || rest) && (
                    <ByMode
                      key={k.shot}
                      src={`/site/program/${k.shot}-${panel}`}
                      alt={i === up ? fill(panel === "today" ? w.today : w.alt, k) : ""}
                      aria-hidden={i !== up || undefined}
                      data-on={i === up || undefined}
                      data-screen={i}
                      width={width}
                      height={height}
                    />
                  )
              )}
            </div>
          ))}
        </div>
        <div className="pgm-weeks" role="group" aria-labelledby="portal-h">
          {weeks.map((k, i) => (
            <button
              key={k.shot}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                done.current = true;
                press(i);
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

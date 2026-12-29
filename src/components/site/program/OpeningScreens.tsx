"use client";

// The SAT Program page's opening (founder, 2026-12-28: "one laptop"): the headline and the button, three titles, and
// the portal itself in one MacBook, or as a phone shows it with no device on a small screen. Pressing a title puts its
// screen up; nothing turns by itself. The screens are the real portal over one made-up student on one evening
// (scripts/dev/program-open-shots.mjs). The first is in the page as it arrives, the other two are fetched once the
// page has loaded, or at the first press. A pressed screen that is still on its way leaves the last one up.
import { useEffect, useRef, useState, type ReactNode } from "react";
import ByMode from "@/components/site/ByMode";
import MacFrame from "@/components/site/MacFrame";

/** The screens in the titles' order: their files in public/site/program. */
export const SCREENS = ["open-homework", "open-class", "open-parent"] as const;

export default function OpeningScreens({
  titles,
  alts,
  label,
  children,
}: {
  /** Each title and the line under it. */
  titles: readonly (readonly [string, string])[];
  /** What each screen shows, for a screen reader. */
  alts: readonly string[];
  /** The name of the three titles together. */
  label: string;
  /** The headline and the button. */
  children: ReactNode;
}) {
  const [at, setAt] = useState(0);
  /** The screen that is up: the pressed one, as soon as its picture is here. */
  const [up, setUp] = useState(0);
  const [rest, setRest] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>;
    const ready = () => (wait = setTimeout(() => setRest(true), 600));
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready, { once: true });
    return () => {
      clearTimeout(wait);
      window.removeEventListener("load", ready);
    };
  }, []);

  useEffect(() => {
    if (at === up) return;
    let live = true;
    const show = () => live && setUp(at);
    // of its day and night, laptop and phone pictures, the one this screen draws
    const img = [
      ...(box.current?.querySelectorAll<HTMLImageElement>(`img[data-screen="${at}"]`) ?? []),
    ].find((el) => el.offsetWidth > 0);
    if (!img || img.complete) show();
    else img.decode().then(show, show);
    return () => {
      live = false;
    };
  }, [at, up]);

  const screens = (size: "desk" | "phone") =>
    SCREENS.map(
      (shot, i) =>
        (i === 0 || rest) && (
          <ByMode
            key={shot}
            src={`/site/program/${shot}-${size}`}
            alt={i === up ? alts[i] : ""}
            aria-hidden={i !== up || undefined}
            data-on={i === up || undefined}
            data-screen={i}
            fetchPriority={i === 0 ? "high" : undefined}
            width={size === "desk" ? 1720 : 1000}
            height={size === "desk" ? 1115 : 1872}
          />
        )
    );

  return (
    <div className="pg-in pgm-in-two" ref={box}>
      <div className="pgm-start">
        {children}
        <div className="pgm-pick" role="group" aria-label={label}>
          {titles.map(([title, line], i) => (
            <button
              key={title}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                setRest(true);
                setAt(i);
              }}
            >
              <b>{title}</b>
              <span>{line}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="pgm-view">
        <MacFrame>{screens("desk")}</MacFrame>
        <div className="pgm-bare">{screens("phone")}</div>
      </div>
    </div>
  );
}

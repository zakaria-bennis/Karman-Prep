"use client";

// The SAT Program page's opening (founder, 2026-12-28: "one laptop"): the headline and the button, three titles, and
// the portal itself in one MacBook, or as a phone shows it with no device on a small screen. Pressing a title puts its
// screen up; nothing turns by itself. The screens are the real portal over one made-up student on one evening
// (scripts/dev/program-open-shots.mjs). When each is fetched and shown: useShown.ts.
import type { ReactNode } from "react";
import ByMode from "@/components/site/ByMode";
import MacFrame from "@/components/site/MacFrame";
import { ON_PHONE } from "./on-phone";
import { useShown } from "./useShown";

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
  const { box, at, up, rest, press } = useShown<HTMLDivElement>();

  const screens = (size: "desk" | "phone") =>
    SCREENS.map(
      (shot, i) =>
        (i === 0 || rest) && (
          <ByMode
            key={shot}
            src={`/site/program/${shot}-${size}`}
            narrow={size === "phone" ? ON_PHONE : undefined}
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
            <button key={title} type="button" aria-pressed={i === at} onClick={() => press(i)}>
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

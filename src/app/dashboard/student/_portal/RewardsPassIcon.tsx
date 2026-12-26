// The small pictures beside the passes, each on its tile, each with a movement of its own when its
// row is hovered (founder, 2026-11-16):
//   streak   the streak's own flame: it sinks low and flares back up.
//   chance   a circle with a cross that pops into a green circle with a check mark.
// The movements are in rewards.module.css, under .pass:hover.
import type { CSSProperties } from "react";
import { StreakFlame } from "./flame/StreakFlame";
import styles from "./rewards.module.css";

export type PassKind = "streak" | "chance";
const TINT: Record<PassKind, string> = { streak: "#ee5a24", chance: "#38a47b" };

export function PassIcon({ kind }: { kind: PassKind }) {
  return (
    <span className={styles.passIcon} style={{ "--tint": TINT[kind] } as CSSProperties}>
      {kind === "streak" && (
        <span data-part="flame">
          <StreakFlame days={7} kept />
        </span>
      )}
      {kind === "chance" && (
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <g data-part="miss">
            <circle cx="12" cy="12" r="9.500" fill="#c0392b" />
            <path
              d="M8.500 8.500l7 7M15.500 8.500l-7 7"
              stroke="#fffdf8"
              strokeWidth="2.200"
              strokeLinecap="round"
            />
          </g>
          <g data-part="right">
            <circle cx="12" cy="12" r="9.500" fill="#2f9e6f" />
            <path
              d="M7.500 12.300l3.100 3.100 5.900-6.300"
              fill="none"
              stroke="#fffdf8"
              strokeWidth="2.200"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      )}
    </span>
  );
}

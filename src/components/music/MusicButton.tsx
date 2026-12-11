"use client";
// The speaker button: music on (the start for every visitor, though nothing sounds before their first
// tap) or off. A press turns it off, or on again, and, being a press, lets the browser play; the choice is
// kept in this browser (src/lib/music/player.ts).
import { toggle } from "@/lib/music/player";
import { useMusicState } from "./useMusic";
import styles from "./music.module.css";

export default function MusicButton({
  className = "",
  labelOn,
  labelOff,
}: {
  className?: string;
  /** What the button says while music plays (it then turns it off). */
  labelOn: string;
  /** What it says while music is off. */
  labelOff: string;
}) {
  const { on, playing } = useMusicState();
  const label = on ? labelOn : labelOff;
  return (
    <button
      type="button"
      className={`${styles.music} ${className}`}
      aria-pressed={on}
      aria-label={label}
      title={label}
      data-playing={playing || undefined}
      onClick={toggle}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4.5 9.5h3.2L12 5.6v12.8l-4.3-3.9H4.5z" fill="currentColor" fillOpacity="0.18" />
        {on ? (
          <g className={styles.waves}>
            <path d="M15.2 9.3a3.8 3.8 0 0 1 0 5.4" />
            <path d="M17.8 6.8a7.4 7.4 0 0 1 0 10.4" />
          </g>
        ) : (
          <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
        )}
      </svg>
    </button>
  );
}

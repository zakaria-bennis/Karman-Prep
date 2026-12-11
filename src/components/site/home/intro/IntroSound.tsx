"use client";
// The intro's "Turn on sound": one press starts the arrival theme (the browser allows sound only from a
// press) and starts the intro's pictures again, so the music and the picture begin together. It only ever
// turns the music on; afterwards the speaker button in the corner shows the same state and turns it off
// (SiteMusic.tsx). The intro's own script leaves a press here alone (data-intro-keep, boot.ts).
import { useSyncExternalStore } from "react";
import { getState, turnOn } from "@/lib/music/player";
import { useMusicState } from "@/components/music/useMusic";

const never = () => () => {};

export default function IntroSound({
  className,
  labelOff,
  labelOn,
}: {
  className: string;
  /** What it says while the music is off. */
  labelOff: string;
  /** What it says once the music plays. */
  labelOn: string;
}) {
  const { playing } = useMusicState();
  /* false in the server's page and until this page's scripts run: the button waits unseen until it works */
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false
  );
  return (
    <button
      type="button"
      className={className}
      data-intro-keep=""
      data-ready={ready || undefined}
      aria-pressed={playing}
      onClick={() => {
        const already = getState().playing;
        turnOn();
        if (!already) document.dispatchEvent(new Event("karman:intro-replay"));
      }}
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
        {playing ? (
          <>
            <path d="M15.2 9.3a3.8 3.8 0 0 1 0 5.4" />
            <path d="M17.8 6.8a7.4 7.4 0 0 1 0 10.4" />
          </>
        ) : (
          <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
        )}
      </svg>
      {playing ? labelOn : labelOff}
    </button>
  );
}

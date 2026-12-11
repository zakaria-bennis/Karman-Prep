"use client";
// The intro's sound button. Music is on by default (player.ts), but a browser plays nothing before the
// visitor's first tap, and any other tap skips the intro. So while nothing sounds yet it says "Play with
// sound": one press starts the arrival theme, fading in softly, and starts the intro's pictures again so the
// music and the picture begin together. Once it plays, the same button mutes it. The speaker button in the
// corner shows the same state afterwards (SiteMusic.tsx). The intro's own script leaves a press here alone
// (data-intro-keep, boot.ts).
import { useSyncExternalStore } from "react";
import { getState, toggle, turnOn } from "@/lib/music/player";
import { useMusicState } from "@/components/music/useMusic";

const never = () => () => {};

export default function IntroSound({
  className,
  labelOff,
  labelOn,
}: {
  className: string;
  /** What it says while nothing sounds yet (it then starts the music). */
  labelOff: string;
  /** What it says while the music plays (it then mutes it). */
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
        if (getState().playing) return toggle();
        turnOn();
        document.dispatchEvent(new Event("karman:intro-replay"));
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

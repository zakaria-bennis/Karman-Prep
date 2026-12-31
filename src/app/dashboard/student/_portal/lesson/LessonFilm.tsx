"use client";

// The lesson film, first on its skill's page (founder, 2026-12-25): one large play button on its still, and
// once it plays, what is being said and the controls stand under the picture. Nothing lies over it then,
// because the lesson is written all over it. A phone turned sideways while it plays gives it the whole page,
// still with the words and the controls under it. The full screen button on a phone or a tablet opens the
// phone's own player, the only full screen an iPhone allows; there the captions are the player's.
// A plan without films (Free, or one that has ended) sees the still with a padlock in the button's place:
// it says so before it is pressed, and opens the Upgrade sheet (founder, 2026-12-25: "Paid plans only").
// A session's recording plays here too (../Recording.tsx): with no still and no captions, and shown whole.
// It stops, sound and all, the moment the student goes to anything else: another part of the lesson, a skill
// set, another page, Back (founder, 2026-12-28). It never starts again by itself; Play goes on from its place.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Lock } from "../Lock";
import { askUpgrade } from "../upgradeStore";
import type { PlayedFilm } from "./useSkillFilm";
import s from "./film.module.css";
import { giverOf } from "@/lib/portal/locks";
import { usePortalData } from "../portalData";

type AppleVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const SPEEDS = [1, 1.25, 1.5, 0.75];
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
/** A phone on its side. */
const SIDEWAYS = "(orientation: landscape) and (max-height: 520px)";
const ignore = () => {};

const PLAY = "M8 5.200v13.600L19 12z";
const PAUSE = "M7 5h3.500v14H7zM13.500 5H17v14h-3.500z";
const FullMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 4.500H4.500V9M15 4.500h4.500V9M9 19.500H4.500V15M15 19.500h4.500V15" />
  </svg>
);

export function LessonFilm({
  film: { seconds, open, failed, ask },
  name,
  what = "video lesson",
  main,
  onSeen,
}: {
  film: PlayedFilm;
  name: string;
  what?: "video lesson" | "recording";
  /** Its play button is the page's one main button. */
  main: boolean;
  /** It played to its end. */
  onSeen(): void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<AppleVideo>(null);
  const pause = useRef<HTMLButtonElement>(null);
  /** Where to go on from when the film is opened again with a new pass. */
  const back = useRef<{ at: number; asked: number } | null>(null);
  /** When the phone's own player last closed. */
  const given = giverOf(usePortalData()) !== null;
  const out = useRef(0);
  /** The phone's own player is about to open: the captions it takes along are left on. */
  const opening = useRef(false);
  /** The student went to something else: nothing but their own press plays it again. */
  const left = useRef(false);
  const [pressed, setBegun] = useState(false);
  const [ended, setEnded] = useState(false);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [words, setWords] = useState(true);
  const [line, setLine] = useState("");
  const [speed, setSpeed] = useState(1);
  /** Full screen in the phone's own player. */
  const [away, setAway] = useState(false);
  /** Over the page, on a phone turned sideways. */
  const [turned, setSide] = useState(false);
  const [broken, setBroken] = useState(false);
  const watch = open?.watch;
  /** The server gave the still alone: from the start, or because the plan ended while the film was open. */
  const locked = !!open && !watch;
  const begun = pressed && !locked;
  const side = turned && begun;

  const start = () => {
    left.current = false;
    setBegun(true);
    setEnded(false);
    video.current?.play().catch(ignore);
    // the play button goes away: the keyboard goes on at Pause, in its place
    requestAnimationFrame(() => pause.current?.focus({ preventScroll: true }));
  };
  const toggle = () => {
    const v = video.current;
    if (!v || !begun) return;
    out.current = 0;
    left.current = false;
    if (v.paused) v.play().catch(ignore);
    else v.pause();
  };

  const full = () => {
    const v = video.current;
    if (!v) return;
    if (document.fullscreenElement) return void document.exitFullscreen();
    left.current = false;
    if (!begun) start();
    if (!window.matchMedia("(pointer: coarse)").matches)
      return void frame.current?.requestFullscreen?.().catch(ignore);
    if (!v.webkitEnterFullscreen) return void v.requestFullscreen?.().catch(ignore);
    const enter = () => {
      if (left.current) return;
      // Safari takes the captions along only if they are on as it opens
      opening.current = true;
      if (words && v.textTracks[0]) v.textTracks[0].mode = "showing";
      try {
        v.webkitEnterFullscreen?.();
      } catch {
        // it plays on in the page
        opening.current = false;
        if (v.textTracks[0]) v.textTracks[0].mode = "hidden";
      }
    };
    // opened before its first picture, Safari's player leaves the film small, in a corner
    if (at > 0) enter();
    else v.addEventListener("timeupdate", enter, { once: true });
  };

  // gone to something else. A press anywhere outside the film is that (the lesson, the strategy, a skill set,
  // the menu), and so is the browser's Back; the last cleanup is the page itself going away
  useLayoutEffect(() => {
    const v = video.current;
    if (!v) return;
    const leave = () => {
      left.current = true;
      v.pause();
    };
    const onPress = (e: MouseEvent) => {
      const to = e.target as Element | null;
      if (!to?.closest?.("a, button, [role='button']") || frame.current?.contains(to)) return;
      leave();
    };
    // heard on its way down, so a press that is stopped on its way up still counts
    document.addEventListener("click", onPress, true);
    window.addEventListener("popstate", leave);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("click", onPress, true);
      window.removeEventListener("popstate", leave);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);

  // a film taken back leaves its still, not the picture it stopped on
  useEffect(() => {
    if (locked) video.current?.load();
  }, [locked]);

  // in and out of the phone's own player: it draws the captions there, and hands the film back still playing
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let paused = 0;
    // closing its player, Safari pauses the film, a moment before or after it says so
    const onPause = () => {
      paused = Date.now();
      if (paused - out.current < 2500 && !v.ended && !left.current) v.play().catch(ignore);
    };
    const onIn = () => setAway(true);
    const onOut = () => {
      opening.current = false;
      setAway(false);
      out.current = Date.now();
      setTimeout(() => {
        if (v.paused && !v.ended && !left.current && Date.now() - paused < 1500)
          v.play().catch(ignore);
      }, 300);
    };
    const onChange = () => setAway(document.fullscreenElement === v);
    v.addEventListener("pause", onPause);
    v.addEventListener("webkitbeginfullscreen", onIn);
    v.addEventListener("webkitendfullscreen", onOut);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      v.removeEventListener("pause", onPause);
      v.removeEventListener("webkitbeginfullscreen", onIn);
      v.removeEventListener("webkitendfullscreen", onOut);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, []);

  // the captions are read from their file and shown under the picture, except in the phone's own player.
  // Safari also turns them on by itself once the film is under way, and they would stand in the picture too
  const captions = watch?.captions;
  useEffect(() => {
    const tracks = video.current?.textTracks;
    const track = tracks?.[0];
    if (!tracks || !track) return;
    track.mode = away && words ? "showing" : "hidden";
    const keep = () => {
      if (!away && !opening.current && track.mode !== "hidden") track.mode = "hidden";
    };
    tracks.addEventListener("change", keep);
    const say = () => {
      const cue = track.activeCues?.[0] as VTTCue | undefined;
      setLine(cue ? cue.text.replace(/\s+/g, " ") : "");
    };
    track.addEventListener("cuechange", say);
    return () => {
      tracks.removeEventListener("change", keep);
      track.removeEventListener("cuechange", say);
    };
  }, [captions, away, words]);

  // a phone turned sideways: the film lies over the page, which has no room for it there. The same element
  // is lifted, never drawn anew, so it plays on; in the phone's own player nothing under it moves
  useEffect(() => {
    if (!begun || away) return;
    const lies = window.matchMedia(SIDEWAYS);
    const turn = () => setSide(lies.matches);
    turn();
    lies.addEventListener("change", turn);
    return () => lies.removeEventListener("change", turn);
  }, [begun, away]);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!side || !el?.showPopover) return;
    el.popover = "manual";
    el.showPopover();
    return () => {
      el.hidePopover();
      el.popover = null;
      requestAnimationFrame(() => el.scrollIntoView({ block: "center" }));
    };
  }, [side]);

  const onError = useCallback(() => {
    // most often the pass ran out: one new one, and on from the same place
    const place = video.current?.currentTime || back.current?.at || 0;
    if (back.current && Date.now() - back.current.asked < 60_000) return setBroken(true);
    back.current = { at: place, asked: Date.now() };
    void ask();
  }, [ask]);

  const onReady = () => {
    const v = video.current;
    if (!v) return;
    setBroken(false);
    v.playbackRate = speed;
    if (!back.current?.at) return;
    v.currentTime = back.current.at;
    back.current.at = 0;
    if (!left.current) v.play().catch(ignore);
  };

  const again = () => {
    left.current = false;
    back.current = begun ? { at, asked: 0 } : null;
    setBroken(false);
    void ask();
  };

  const big = watch && (!begun || ended);
  return (
    <div ref={frame} className={s.film} data-whole={what === "recording" || undefined}>
      {side && (
        <button
          type="button"
          className={s.close}
          aria-label="Back to the page"
          onClick={() => setSide(false)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
      <div className={s.picture} aria-busy={!open && !failed}>
        <video
          ref={video}
          src={watch?.video}
          poster={open?.still}
          preload="none"
          playsInline
          controls={away}
          aria-label={`${what === "recording" ? "Recording" : "Video lesson"}: ${name}`}
          onClick={away || locked ? undefined : toggle}
          onPlay={() => setOn(true)}
          onPause={() => setOn(false)}
          onLoadedMetadata={onReady}
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
          onEnded={() => {
            setEnded(true);
            onSeen();
          }}
          onError={watch ? onError : undefined}
        >
          {captions && (
            <track kind="captions" srcLang="en" label="English" src={captions} default />
          )}
        </video>
        {locked && (
          <button
            type="button"
            className={s.big}
            data-locked
            aria-label={given ? "This video lesson is locked" : "This video lesson comes with Pro"}
            onClick={() => askUpgrade("video")}
          >
            <span className={s.locked}>
              <Lock size={20} />
              {given ? "Locked" : "Comes with Pro"}
            </span>
            <span className={s.length}>{clock(seconds)}</span>
          </button>
        )}
        {big && (
          <>
            <button
              type="button"
              className={s.big}
              data-main={main || undefined}
              aria-label={ended ? `Play the ${what} again` : `Play the ${what}`}
              onClick={start}
            >
              <span className={s.disc}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={PLAY} />
                </svg>
              </span>
              {!ended && <span className={s.length}>{clock(seconds)}</span>}
            </button>
            {!ended && (
              <button type="button" className={s.corner} aria-label="Full screen" onClick={full}>
                <FullMark />
              </button>
            )}
          </>
        )}
      </div>
      {(broken || (failed && !open)) && (
        <p className={s.failed} role="alert">
          The video didn&rsquo;t load.
          <button type="button" onClick={again}>
            Try again
          </button>
        </p>
      )}
      {begun && (
        <>
          {captions && words && (
            <p className={s.words} aria-hidden="true">
              {line}
            </p>
          )}
          <div className={s.controls}>
            <button type="button" ref={pause} aria-label={on ? "Pause" : "Play"} onClick={toggle}>
              <svg viewBox="0 0 24 24" data-solid aria-hidden="true">
                <path d={on ? PAUSE : PLAY} />
              </svg>
            </button>
            <input
              type="range"
              aria-label="Place in the video"
              aria-valuetext={clock(at)}
              min={0}
              max={seconds}
              step={1}
              value={Math.min(at, seconds)}
              style={{ "--done": `${(at / seconds) * 100}%` } as React.CSSProperties}
              onChange={(e) => {
                const to = Number(e.currentTarget.value);
                setAt(to);
                setEnded(false);
                if (video.current) video.current.currentTime = to;
              }}
            />
            <span className={s.time}>
              {clock(at)} / {clock(seconds)}
            </span>
            <button
              type="button"
              aria-label={`Speed: ${speed} times`}
              onClick={() => {
                const to = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
                setSpeed(to);
                if (video.current) video.current.playbackRate = to;
              }}
            >
              {speed}x
            </button>
            {captions && (
              <button
                type="button"
                aria-label="Captions"
                aria-pressed={words}
                onClick={() => setWords(!words)}
              >
                CC
              </button>
            )}
            <button type="button" aria-label="Full screen" onClick={full}>
              <FullMark />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

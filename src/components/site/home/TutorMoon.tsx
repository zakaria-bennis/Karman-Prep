"use client";

// Who teaches, on a phone: moonrise (founder's pick out of six, 2026-12-25). One tutor at a time rises out of
// the mist with a soft glow, like the moon over the valley's mountains, and sinks as the next one comes up.
// Wider screens keep the turning arc (TutorArc.tsx); the stylesheet shows one or the other (tutor-moon.css).
// It moves on by itself until a visitor takes over: a swipe goes to the next or the one before, a tap goes to
// the next, and from then on it stays where they leave it. Under reduced motion, or when the painting is held
// still, it never moves on by itself, and a face changes in place instead of rising.
import { useEffect, useRef, useState } from "react";

/** Long enough to read the longest line under a name, the change included. */
export const EACH_MS = 5200;
/** How far a finger travels before it counts as a swipe, and as more than a tap. */
const SWIPE = 36;
const TAP = 8;

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

export default function TutorMoon({
  tutors,
  first = 0,
}: {
  /** Each tutor's photo and name, with a line under the name when there is one. */
  tutors: { src: string; name: string; line?: string }[];
  /** Who is up when the page opens. */
  first?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  /** Who is up, and who has just gone down: the one going sinks a little to the right, the one coming waits
   *  a little to the left. */
  const [{ up, gone }, setAt] = useState({ up: first, gone: -1 });
  const [taken, setTaken] = useState(false);
  const from = useRef<{ x: number; id: number } | null>(null);
  /** A drag ends in a click too: it must not count as a tap. */
  const dragged = useRef(false);
  const n = tutors.length;

  const go = (by: number) => setAt(({ up }) => ({ up: (up + by + n) % n, gone: up }));
  const take = (by: number) => {
    setTaken(true);
    go(by);
  };

  // it moves on only while it is on screen (on a wide screen it is not shown at all, so it never does)
  useEffect(() => {
    const el = host.current;
    if (!el || taken || n < 2) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearInterval(timer);
        timer = e.isIntersecting
          ? setInterval(() => {
              if (!document.hidden && !from.current && !still())
                setAt(({ up }) => ({ up: (up + 1) % n, gone: up }));
            }, EACH_MS)
          : undefined;
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearInterval(timer);
    };
  }, [taken, n]);

  const drag = (px: number | null) => {
    const el = host.current;
    if (!el) return;
    if (px === null) {
      el.style.removeProperty("--drag");
      delete el.dataset.held;
    } else {
      // the face gives a little under the finger, less the further it is pulled
      el.style.setProperty("--drag", `${(70 * Math.tanh(px / 130)).toFixed(1)}px`);
      el.dataset.held = "1";
    }
  };

  if (!n) return null;
  const now = tutors[up];
  return (
    <div className="moon" ref={host} data-by={taken ? "hand" : undefined}>
      <div className="mo-sky">
        {tutors.map((t, i) => (
          <div
            key={t.src}
            className="mo-face"
            data-at={i === up ? "up" : i === gone ? "gone" : "wait"}
            aria-hidden="true"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- small portrait photos */}
            <img src={t.src} alt="" decoding="async" fetchPriority="low" draggable={false} />
          </div>
        ))}
        <i className="mo-fog" />
        <i className="mo-fog" />
        <i className="mo-fog" />
      </div>
      <button
        type="button"
        className="mo-touch"
        aria-label={[now.name, now.line].filter(Boolean).join(", ")}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          from.current = { x: e.clientX, id: e.pointerId };
          dragged.current = false;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (from.current?.id !== e.pointerId) return;
          const px = e.clientX - from.current.x;
          if (Math.abs(px) > TAP) dragged.current = true;
          if (dragged.current) drag(px);
        }}
        onPointerUp={(e) => {
          if (from.current?.id !== e.pointerId) return;
          const px = e.clientX - from.current.x;
          from.current = null;
          drag(null);
          if (Math.abs(px) >= SWIPE) take(px < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          // the page is being scrolled instead
          from.current = null;
          drag(null);
        }}
        onClick={() => {
          if (!dragged.current) take(1);
          dragged.current = false;
        }}
      />
      <div className="mo-names" aria-live={taken ? "polite" : "off"}>
        {tutors.map((t, i) => (
          <p key={t.src} data-up={i === up || undefined} aria-hidden={i === up ? undefined : true}>
            <b>{t.name}</b>
            {t.line ? <span>{t.line}</span> : null}
          </p>
        ))}
      </div>
    </div>
  );
}

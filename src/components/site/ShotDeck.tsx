"use client";

// A deck of real portal screens that turns by itself: the parent portal on the SAT Program page, the school
// view on /schools and the tutor's dashboard on /for-tutors (founder, 2026-12-11: real screens from the
// portals, not drawn ones). Each card is a capture of the portal itself, signed in as a made-up demo account
// (scripts/dev/site-portal-shots/capture.mjs), in light and dark to follow the site. The card in front has
// the next and the last one peeking out beside it. It can be slid with a finger or dragged with a mouse,
// turned with the arrow keys, and, where it has them, picked by its dots; pointing at it holds it. Under
// reduced motion, or when the painting is held still, it only turns when someone turns it.
import { useEffect, useRef, useState } from "react";

export interface Shot {
  /** The capture's name: public/site/portal/<deck>-<name>-<light|dark>.webp */
  name: string;
  title: string;
  caption: string;
}

/** The captures' size: a 960 by 560 window at twice the pixels. */
const W = 1920;
const H = 1120;

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

export default function ShotDeck({
  deck,
  portal,
  shots,
  sample,
  dots = false,
  every = 4400,
}: {
  /** Which portal: the first part of each capture's file name. */
  deck: "parent" | "school" | "tutor";
  /** The portal's name, for the deck's label and each picture's description. */
  portal: string;
  shots: Shot[];
  /** The line under the deck saying the accounts are made up. */
  sample: string;
  /** A dot per card to pick it (the Program page has none: founder, 2026-11-13). */
  dots?: boolean;
  every?: number;
}) {
  const n = shots.length;
  const [at, setAt] = useState(0);
  const held = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      if (!held.current && !still() && !document.hidden) setAt((i) => (i + 1) % n);
    }, every);
    return () => clearInterval(t);
  }, [n, every]);
  // sliding: the front card follows the finger or the mouse, and past a short pull the deck turns
  const stack = useRef<HTMLDivElement>(null);
  const pull = useRef<{ x: number; id: number } | null>(null);
  const drag = (dx: number) => stack.current?.style.setProperty("--dx", `${dx}px`);
  const down = (e: React.PointerEvent) => {
    pull.current = { x: e.clientX, id: e.pointerId };
    held.current = true;
  };
  const move = (e: React.PointerEvent) => {
    if (!pull.current) return;
    const dx = e.clientX - pull.current.x;
    if (Math.abs(dx) > 6) stack.current?.setPointerCapture(pull.current.id);
    stack.current?.toggleAttribute("data-pull", true);
    drag(dx);
  };
  const up = (e: React.PointerEvent) => {
    if (!pull.current) return;
    const dx = e.clientX - pull.current.x;
    pull.current = null;
    held.current = e.pointerType === "mouse";
    stack.current?.removeAttribute("data-pull");
    drag(0);
    if (Math.abs(dx) > 44) setAt((i) => (i + (dx < 0 ? 1 : n - 1)) % n);
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") setAt((i) => (i + 1) % n);
    if (e.key === "ArrowLeft") setAt((i) => (i + n - 1) % n);
  };
  return (
    <div
      className="pd"
      onPointerEnter={() => (held.current = true)}
      onPointerLeave={() => (held.current = false)}
    >
      <div
        className="pd-stack"
        ref={stack}
        role="group"
        aria-roledescription="carousel"
        aria-label={portal}
        tabIndex={0}
        onKeyDown={key}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {shots.map((s, i) => {
          const place = (i - at + n) % n;
          const alt = `${portal}, ${s.title}: ${s.caption}`;
          return (
            <article
              key={s.name}
              data-place={
                place === 0 ? 0 : place === 1 ? "next" : place === n - 1 ? "last" : "back"
              }
              aria-hidden={place !== 0}
            >
              {(["light", "dark"] as const).map((m) => (
                // eslint-disable-next-line @next/next/no-img-element -- fixed captures, already sized WebP
                <img
                  key={m}
                  data-scheme={m}
                  src={`/site/portal/${deck}-${s.name}-${m}.webp`}
                  alt={alt}
                  width={W}
                  height={H}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                />
              ))}
            </article>
          );
        })}
      </div>
      {/* every caption sits in the same cell, so the tallest keeps its room and what is under the deck
          never moves when a shorter one turns up; the shown one is mounted afresh to rise in */}
      <div className="pd-caps">
        {shots.map((s, i) => (
          <p
            key={i === at ? `on-${at}` : i}
            className="pd-cap"
            data-on={i === at || undefined}
            aria-hidden={i !== at || undefined}
          >
            {s.caption}
          </p>
        ))}
      </div>
      <div className="au-deck-foot">
        {dots && (
          <div className="pd-dots">
            {shots.map((s, i) => (
              <button
                key={s.name}
                type="button"
                aria-label={s.title}
                aria-pressed={i === at}
                onClick={() => setAt(i)}
              />
            ))}
          </div>
        )}
        <p className="au-sample">{sample}</p>
      </div>
    </div>
  );
}

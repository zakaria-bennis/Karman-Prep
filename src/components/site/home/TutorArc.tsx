"use client";

// Who teaches: the tutors' photos on a slowly turning arc (founder, 2026-11-10). On a phone the moonrise is
// shown in its place (TutorMoon.tsx). The photos wait in a stack
// at the left end; when the section arrives they fan out along a half circle, which then turns like a wheel
// whose lower half is out of sight: a photo rises at the left, crosses the top and sets at the right, and
// comes round again. The name of whoever is at the top pops up in the middle of the arc. Pointing at a
// photo holds the wheel and shows that tutor's name; pressing it (a tap, a click, Enter) pins it there
// until it is pressed again, another photo is, or a press lands outside the arc or Escape is pressed in it,
// so a phone or a keyboard can hold it too. Every photo is on the wheel twice, opposite itself, so the
// visible half always holds the full set. Under reduced motion, or when the painting is held still, the
// arc is simply there and does not turn.
import { useEffect, useRef, useState } from "react";
import { prefersStill as still } from "@/lib/painting/motion";

/** Seconds for the wheel to move one photo along. */
const STEP_S = 3.8;
const FAN_MS = 1500;
/** The half circle inside its box, with its centre on the bottom edge. The radius is the largest that fits both
 *  ways, so it is a true circle at every size. */
const RX = 0.44;
const RY = 0.86;

const ease = (t: number) => 1 - (1 - t) ** 4;
const focusedByKeys = (e: Element) => {
  try {
    return e.matches(":focus-visible");
  } catch {
    return true;
  }
};

export default function TutorArc({
  tutors,
}: {
  /** Each tutor's photo and name, with a line under the name when there is one. */
  tutors: { src: string; name: string; line?: string }[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [live, setLive] = useState(false);
  /** The photo the wheel is held on: the one pointed at, else the one reached by the keyboard, else the
   *  one pressed to stay. Kept apart, so that letting go of one never undoes another: on a phone the
   *  finger "leaves" before the tap counts, and a tapped button on an iPhone never takes focus. */
  const held = useRef<number | null>(null);
  const pointed = useRef<number | null>(null);
  const keyed = useRef<number | null>(null);
  const pinned = useRef<number | null>(null);
  const [pin, setPin] = useState<number | null>(null);
  const hold = () => (held.current = pointed.current ?? keyed.current ?? pinned.current);
  const pinTo = (at: number | null) => {
    pinned.current = at;
    setPin(at);
    hold();
  };
  const n = tutors.length;

  // a pin lets go on a press anywhere outside the arc
  useEffect(() => {
    if (pin === null) return;
    const away = (e: PointerEvent) => {
      if (!host.current?.contains(e.target as Node)) pinTo(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
    // pinTo only touches refs and state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  useEffect(() => {
    const el = host.current;
    if (!el || !n) return;
    const dots = [...el.querySelectorAll<HTMLElement>(".arc-dot")];
    const gap = 360 / dots.length;
    let W = 0;
    let H = 0;
    let R = 0;
    let raf = 0;
    let last = performance.now();
    let turn = gap / 2;
    let fanAt = 0;
    let shown = -1;
    let seen = true;
    let arrived = false;

    const measure = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      R = Math.min(RX * W, RY * H);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!seen || document.hidden) return;
      const hold = still();
      // it rests as it opens, a face on each side of the top, never part way round
      if (hold) turn = (Math.floor(turn / gap) + 0.5) * gap;
      if (arrived && !fanAt) fanAt = now;
      const fan = hold ? 1 : fanAt ? ease(Math.min(1, (now - fanAt) / FAN_MS)) : 0;
      if (fan === 1 && !hold && held.current === null) turn = (turn + (gap / STEP_S) * dt) % 360;
      let best = -2;
      let bestAt = 0;
      dots.forEach((dot, i) => {
        /* its place on the wheel: 180 is the left end, 90 the top, 0 the right end, below that out of sight */
        const place = 180 - ((i * gap + turn) % 360);
        const a = ((180 - fan * (180 - place)) * Math.PI) / 180;
        const up = Math.sin(a);
        const first = i < n;
        /* in the stack every photo of the first set shows; on the wheel only those above the horizon */
        const onWheel = Math.min(1, Math.max(0, (up + 0.02) / 0.34));
        /* the second set stays away until the fan is open: half way, both would be in sight and a face shows twice */
        const opacity = first ? Math.max(onWheel, 1 - fan) : fan === 1 ? onWheel : 0;
        const x = W * 0.5 + R * Math.cos(a) + (first ? (1 - fan) * i * 9 : 0);
        const y = H - R * up - (first ? (1 - fan) * i * 6 : 0) - (1 - fan) * H * 0.12;
        const scale = 0.74 + 0.46 * Math.max(0, up) ** 1.4;
        dot.style.opacity = opacity.toFixed(3);
        dot.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${((1 - fan) * (i - n / 2) * 4).toFixed(2)}deg)`;
        dot.style.zIndex = String(Math.round(10 + up * 10));
        dot.style.pointerEvents = opacity > 0.5 ? "auto" : "none";
        if (up > best) {
          best = up;
          bestAt = i;
        }
      });
      if (fan === 1) {
        const now_ = held.current ?? bestAt % n;
        if (now_ !== shown) {
          shown = now_;
          setTop(now_);
          setLive(true);
        }
      }
    };
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting), {
      rootMargin: "160px",
    });
    io.observe(el);
    /* the fan opens once a good part of the arc is on screen */
    const arrive = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        arrived = true;
        arrive.disconnect();
      },
      { threshold: 0.4 }
    );
    arrive.observe(el);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      arrive.disconnect();
      ro.disconnect();
    };
  }, [n]);

  if (!n) return null;
  const atTop = tutors[top % n];
  return (
    <div
      className="arc"
      ref={host}
      onKeyDown={(e) => {
        if (e.key === "Escape" && pinned.current !== null) pinTo(null);
      }}
    >
      {[...tutors, ...tutors].map((t, i) => (
        <button
          key={i}
          type="button"
          className="arc-dot"
          tabIndex={i < n ? 0 : -1}
          aria-hidden={i < n ? undefined : true}
          aria-label={i < n ? [t.name, t.line].filter(Boolean).join(", ") : undefined}
          aria-pressed={i < n ? pin === i : undefined}
          onPointerEnter={(e) => {
            // a mouse holds by pointing; a finger's enter and leave only wrap the tap
            if (e.pointerType !== "touch") pointed.current = i % n;
            hold();
          }}
          onPointerLeave={() => {
            pointed.current = null;
            hold();
          }}
          onFocus={(e) => {
            // only the keyboard's focus holds: a click or a tap that focuses the button does not
            if (focusedByKeys(e.currentTarget)) keyed.current = i % n;
            hold();
          }}
          onBlur={() => {
            keyed.current = null;
            hold();
          }}
          onClick={() => pinTo(pinned.current === i % n ? null : i % n)}
        >
          {/* "low": far down the page. React asks for any other picture with the page itself, and these eight held up
              its styles and its buttons on a slow phone (2026-12-31) */}
          {/* eslint-disable-next-line @next/next/no-img-element -- small portrait photos */}
          <img src={t.src} alt="" decoding="async" fetchPriority="low" draggable={false} />
        </button>
      ))}
      <p className="arc-title" data-live={live || undefined} aria-live="off">
        <b key={atTop.name}>{atTop.name}</b>
        {atTop.line ? <span key={`${atTop.name}-line`}>{atTop.line}</span> : null}
      </p>
    </div>
  );
}

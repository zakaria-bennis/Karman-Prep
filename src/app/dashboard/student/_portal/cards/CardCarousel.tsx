"use client";
// The student's earned cards as a carousel with depth (founder, 2026-12-24: "the cards in the middle are kind of pushed
// more toward the user, and so it actually looks like there is a carousel of cards and not just a flat tape"). The
// cards stand side by side round a flat oval (oval.ts): the middle one is nearest, and the others turn away and back.
// It opens on Platinum at the left and runs down to Bronze, and turns by itself without end; a finger or the mouse turns it by hand, a pointer or the keyboard on it holds it still.
import { standingOf, type Standing } from "@/lib/play/mastery";
import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import styles from "./cardCarousel.module.css";
import { CardPic } from "./CardPic";
import { offset, oval, spot } from "./oval";

export type EarnedCard = Standing & { name: string };

/** Fewer cards than this do not go all the way round: they stand in an arc and never turn by themselves. */
const GOES_ROUND = 14;
/** Seconds between one card in front and the next. */
const SECONDS_A_CARD = 1.8;
/** The quickest a flick turns it, in cards a second. */
const FASTEST = 16;
/** A press that moves further than this is a drag, not a press on a card. */
const DRAG = 6;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function CardCarousel({
  cards,
  still,
  onOpen,
}: {
  /** Best first: it opens with the first one at the left. */
  cards: EarnedCard[];
  still: boolean;
  onOpen: (skill: string) => void;
}) {
  const box = useRef<HTMLUListElement>(null);
  const turnTo = useRef<(way: number) => void>(() => {});
  const dragged = useRef(false);
  const n = cards.length;
  const order = cards.map((s) => s.name).join();

  useEffect(() => {
    const el = box.current;
    if (!el || !n) return;
    const items = [...el.children] as HTMLElement[];
    const buttons = items.map((li) => li.querySelector("button")!);
    const shades = items.map((li) => li.querySelector("i")!);
    const round = n >= GOES_ROUND;
    const cruise = round && !still ? 1 / SECONDS_A_CARD : 0;
    // a card out of sight has no width: when this starts a second time (less motion asked for), the first may be
    const seen = items.find((li) => !li.hidden) ?? items[0];
    let shape = oval(el.clientWidth, seen.offsetWidth);
    let pos = round ? shape.reach : (n - 1) / 2;
    let speed = cruise;
    let goal: number | null = null;
    let hand: { id: number; x: number; pos: number } | null = null;
    let trail: [time: number, x: number][] = [];
    let over = false;
    let inView = true;
    let front = -1;
    let frame = 0;
    let last = 0;

    const inReach = (p: number) => (round ? p : clamp(p, 0, n - 1));
    const focused = () => el.contains(document.activeElement);

    const draw = () => {
      items.forEach((li, i) => {
        const at = spot(offset(i, pos, round ? n : 0), shape);
        li.hidden = !at;
        if (!at) return;
        li.style.transform = `translate3d(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px, ${at.z.toFixed(2)}px) rotateY(${at.turn.toFixed(2)}deg)`;
        li.style.opacity = at.seen.toFixed(3);
        li.style.zIndex = String(at.order);
        shades[i].style.opacity = at.shade.toFixed(3);
      });
      const now = ((Math.round(pos) % n) + n) % n;
      if (now === front) return;
      front = now;
      // the Tab key meets the carousel once, on the card in front; the arrow keys turn it from there
      if (!focused()) buttons.forEach((b, i) => (b.tabIndex = i === front ? 0 : -1));
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (!hand) {
        if (goal !== null) {
          speed += ((goal - pos) * 150 - speed * 24.5) * dt;
          if (Math.abs(goal - pos) < 0.001 && Math.abs(speed) < 0.01) {
            pos = goal;
            speed = 0;
            if (!focused()) goal = null;
          }
        } else {
          const want = over ? 0 : cruise;
          // a hand on it stops it sooner than it takes up its own pace again
          speed += (want - speed) * (1 - Math.exp(-dt * (over ? 7 : 2.6)));
          if (!want && Math.abs(speed) < 0.02) speed = 0;
        }
        pos = inReach(pos + speed * dt);
        draw();
      }
      wake();
    };
    const moves = () => goal !== null || (over ? speed !== 0 : cruise > 0);
    /** Draws on only while something moves and the carousel is on the screen. */
    const wake = () => {
      if (frame || !inView || hand || !moves()) {
        if (!frame) last = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const down = (e: PointerEvent) => {
      if (e.button) return;
      dragged.current = false;
      hand = { id: e.pointerId, x: e.clientX, pos };
      trail = [[e.timeStamp, e.clientX]];
      goal = null;
      speed = 0;
    };
    const move = (e: PointerEvent) => {
      if (!hand || e.pointerId !== hand.id) return;
      const by = e.clientX - hand.x;
      if (!dragged.current) {
        if (Math.abs(by) < DRAG) return;
        dragged.current = true;
        el.setPointerCapture(e.pointerId);
        el.dataset.held = "";
      }
      const to = hand.pos - by / shape.gap;
      // past either end of a short arc it gives a little and no more
      pos = inReach(to) + (to - inReach(to)) * 0.25;
      trail = [...trail.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]];
      draw();
    };
    const up = (e: PointerEvent) => {
      if (!hand || e.pointerId !== hand.id) return;
      hand = null;
      delete el.dataset.held;
      if (dragged.current) {
        const [t, x] = trail[0];
        const passed = (e.timeStamp - t) / 1000;
        const flick =
          passed > 0.01 && e.type === "pointerup" ? (x - e.clientX) / shape.gap / passed : 0;
        speed = clamp(flick, -FASTEST, FASTEST);
        if (!cruise) goal = inReach(Math.round(pos + (still ? 0 : speed * 0.3)));
      }
      wake();
    };
    const wheel = (e: WheelEvent) => {
      // two fingers sideways on a trackpad turn it; up and down still scroll the page
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      goal = null;
      speed = 0;
      pos = inReach(pos + e.deltaX / shape.gap);
      draw();
      wake();
    };
    const hover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      over = e.type === "pointerenter";
      wake();
    };
    const focus = (e: FocusEvent) => {
      const i = buttons.indexOf(e.target as HTMLButtonElement);
      if (i < 0 || !buttons[i].matches(":focus-visible")) return;
      goal = pos + offset(i, pos, round ? n : 0);
      wake();
    };
    const blur = (e: FocusEvent) => {
      if (el.contains(e.relatedTarget as Node | null)) return;
      goal = null;
      front = -1;
      wake();
    };

    turnTo.current = (way) => {
      const to = inReach(Math.round(goal ?? pos) + way);
      goal = to;
      if (still) pos = to;
      draw();
      const b = buttons[((to % n) + n) % n];
      buttons.forEach((x) => (x.tabIndex = x === b ? 0 : -1));
      b.focus({ preventScroll: true });
      wake();
    };

    const sized = new ResizeObserver(() => {
      shape = oval(el.clientWidth, items[0].offsetWidth || shape.card);
      draw();
    });
    const watched = new IntersectionObserver(([seen]) => {
      inView = seen.isIntersecting;
      wake();
    });
    draw();
    el.dataset.laid = "";
    sized.observe(el);
    watched.observe(el);
    wake();

    const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up } as const;
    const all = Object.entries({
      ...on,
      pointerenter: hover,
      pointerleave: hover,
      focusin: focus,
      focusout: blur,
    }) as [string, EventListener][];
    all.forEach(([name, run]) => el.addEventListener(name, run));
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
      all.forEach(([name, run]) => el.removeEventListener(name, run));
      el.removeEventListener("wheel", wheel);
    };
  }, [n, order, still]);

  const keys = (e: KeyboardEvent) => {
    const way = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!way) return;
    e.preventDefault();
    turnTo.current(way);
  };
  // letting go of a drag over a card must not open it
  const press = (e: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <ul
      ref={box}
      className={styles.carousel}
      aria-label="Your cards, best first"
      onKeyDown={keys}
      onClickCapture={press}
    >
      {cards.map((s) => (
        <li key={s.name}>
          <button
            type="button"
            aria-label={`${s.name}, ${standingOf(s)}`}
            title={s.name}
            onClick={() => onOpen(s.name)}
          >
            <CardPic skill={s.name} level={s.level} atRisk={s.atRisk} />
            <i aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

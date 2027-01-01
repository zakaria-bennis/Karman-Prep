"use client";

// The student's first-run tour of the portal (founder, 2026-12-20: sell the way Acely does). A
// spotlight rests on a real item of the menu, a small piece of glass beside it says in one sentence
// what the student gets there, and the last stop offers the free trial of Pro (a Free student only).
// It runs once (tourStore.ts); Settings can ask for it again with restartTour().
//
// Mount it inside the portal's .kp-shell, outside the zoomed page, so it has the portal's glass and
// its own pixels are the window's. Hold it back with `enabled` while the welcome is up; it also
// waits on its own while the Upgrade sheet or the trial offer is open.
//
// Escape, Skip and the last button close it. Focus goes into the card and back where it was; Tab
// stays inside. A press on the dimmed page does nothing: the page under it cannot be pressed, and a
// stray tap never skips a stop. A stop whose target is not on the screen is said from the middle
// (Library, Progress) or left out (the items a phone keeps under More). No sound.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { dropSecondTap } from "../secondTap";
import { Karman } from "@/components/portal/karman/Karman";
import { useStill } from "@/lib/painting/useStill";
import { openTrialOffer, useTrialOffer } from "../trial/offerStore";
import { useUpgrade } from "../upgradeStore";
import { holeFor, placeCard, type Box } from "./place";
import { WORDS, stopsFor, type Stop } from "./steps";
import { markTourDone, tourDone, useTourAsks } from "./tourStore";
import styles from "./tour.module.css";

export { restartTour } from "./tourStore";

/** How long the portal has to settle (its menu rises in) before the first stop. */
export const START_DELAY = 400;

/** Where the page says its own name, at the top of the page. */
function pageName(): Box | null {
  for (const el of document.querySelectorAll<HTMLElement>("main h1, main [data-page-bar]")) {
    const r = el.getBoundingClientRect();
    if (r.width > 1 && r.height > 1 && r.top >= 0 && r.top < 80)
      return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  return null;
}

const view = () => ({
  w: document.documentElement.clientWidth || window.innerWidth,
  h: window.innerHeight,
});

/** The stop's target, if it is really on the screen: drawn, with a size, inside the window. */
function find(stop: Stop): HTMLElement | null {
  if (!stop.target) return null;
  try {
    const { w, h } = view();
    for (const el of document.querySelectorAll<HTMLElement>(stop.target)) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.bottom <= 0 || r.right <= 0 || r.top >= h || r.left >= w) continue;
      if (getComputedStyle(el).visibility === "hidden") continue;
      return el;
    }
  } catch {
    /* a selector this browser cannot read: the stop is said from the middle */
  }
  return null;
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);

interface Spot {
  hole: Box | null;
  x: number;
  y: number;
  /** Glide to the new place (a new stop); a resize or a scroll just follows. */
  glide: boolean;
}

export default function Tour({
  enabled,
  showTrial,
  onSeen,
}: {
  /** False while something else has the screen (the welcome, a way in). */
  enabled: boolean;
  /** A Free student: the last stop offers the trial of Pro. */
  showTrial: boolean;
  /** Finished, skipped or closed: the account keeps it. */
  onSeen?: () => void;
}) {
  const still = useStill();
  const asks = useTourAsks();
  const offer = useTrialOffer();
  const upgrade = useUpgrade();
  const busy = offer !== null || upgrade !== null;
  const [run, setRun] = useState<{ stops: Stop[]; at: number } | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const card = useRef<HTMLElement>(null);
  const back = useRef<Element | null>(null);
  const placed = useRef(false);
  const titleId = useId();
  const sayId = useId();
  const open = enabled && !busy && run !== null;
  const stop = run ? run.stops[run.at] : null;

  /* the first visit, or Settings asked again: start once the portal has settled */
  useEffect(() => {
    if (!enabled || busy || run || tourDone()) return;
    const wait = window.setTimeout(() => {
      const stops = stopsFor(showTrial).filter((s) => s.missing === "center" || find(s));
      if (stops.length === 0) return;
      back.current = document.activeElement;
      placed.current = false;
      setSpot(null);
      setRun({ stops, at: 0 });
    }, START_DELAY);
    return () => window.clearTimeout(wait);
  }, [enabled, busy, run, showTrial, asks]);

  const measure = useCallback(
    (step: boolean) => {
      if (!stop) return;
      const el = find(stop);
      const v = view();
      const hole = el
        ? holeFor(el.getBoundingClientRect(), v, el.closest("nav")?.getBoundingClientRect())
        : null;
      const size = { w: card.current?.offsetWidth ?? 0, h: card.current?.offsetHeight ?? 0 };
      const at = placeCard(hole, size, v, pageName());
      const glide = step && placed.current;
      placed.current = true;
      setSpot((was) =>
        was && was.x === at.x && was.y === at.y && sameBox(was.hole, hole)
          ? was
          : { hole, ...at, glide }
      );
    },
    [stop]
  );

  /* each stop is placed before it is painted; then the spotlight follows its target */
  useLayoutEffect(() => {
    if (!open) return;
    measure(true);
    let frame = 0;
    const follow = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => measure(false));
    };
    // the menu may still be settling when the stop opens
    const later = [250, 700].map((ms) => window.setTimeout(follow, ms));
    window.addEventListener("resize", follow);
    window.addEventListener("scroll", follow, { capture: true, passive: true });
    window.visualViewport?.addEventListener("resize", follow);
    return () => {
      window.cancelAnimationFrame(frame);
      later.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("resize", follow);
      window.removeEventListener("scroll", follow, { capture: true });
      window.visualViewport?.removeEventListener("resize", follow);
    };
  }, [open, measure]);

  const finish = useCallback(
    (trial: boolean) => {
      markTourDone();
      onSeen?.();
      setRun(null);
      // focus goes back first, so what opens next starts from where the student was
      (back.current as HTMLElement | null)?.focus?.({ preventScroll: true });
      back.current = null;
      if (trial) openTrialOffer("tour");
    },
    [onSeen]
  );

  /* focus goes into the card once it is placed: before that it is not drawn, and could not take it */
  const ready = open && spot !== null;
  useEffect(() => {
    if (ready) card.current?.focus({ preventScroll: true });
  }, [ready]);

  /* Escape closes; Tab stays inside */
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        return finish(false);
      }
      if (e.key !== "Tab" || !card.current) return;
      const all = [...card.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
      if (all.length === 0) return e.preventDefault();
      const [head, tail] = [all[0], all[all.length - 1]];
      const now = document.activeElement;
      if (!now || !all.includes(now as HTMLElement)) {
        e.preventDefault();
        (e.shiftKey ? tail : head).focus();
      } else if (e.shiftKey && now === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && now === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, finish]);

  if (!open || !run || !stop) return null;

  const count = run.stops.length;
  const last = run.at === count - 1;
  const sells = stop.id === "trial";
  const next = () => (last ? finish(sells) : setRun({ stops: run.stops, at: run.at + 1 }));
  const v = typeof window === "undefined" ? { w: 0, h: 0 } : view();
  const hole = spot?.hole ?? { x: v.w / 2, y: v.h / 2, w: 0, h: 0 };
  const glide = !still && spot?.glide ? true : undefined;

  return (
    <div className={styles.tour} data-still={still || undefined}>
      {/* the page under the tour cannot be pressed, and a press here does nothing */}
      <div className={styles.block} aria-hidden="true" />
      <div
        className={styles.hole}
        data-glide={glide}
        data-centered={spot?.hole ? undefined : true}
        data-testid="tour-spotlight"
        aria-hidden="true"
        style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }}
      />
      <section
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={sayId}
        tabIndex={-1}
        className={styles.card}
        data-glide={glide}
        data-ready={spot ? true : undefined}
        style={{ transform: `translate3d(${spot?.x ?? 0}px, ${spot?.y ?? 0}px, 0)` }}
      >
        <div className={styles.words} aria-live="polite">
          {run.at === 0 && (
            <span className={styles.fox}>
              <Karman feeling="curious" size={92} />
            </span>
          )}
          <h2 id={titleId}>{stop.title}</h2>
          <p id={sayId} className={styles.say}>
            {stop.say}
          </p>
          <p className={styles.count}>
            Step {run.at + 1} of {count}
          </p>
        </div>
        <div className={styles.foot} data-wide={sells || undefined}>
          <span className={styles.dots} aria-hidden="true">
            {run.stops.map((s, i) => (
              <i key={s.id} data-on={i === run.at || undefined} />
            ))}
          </span>
          {!last && !sells && (
            <button type="button" className={styles.skip} onClick={() => finish(false)}>
              {WORDS.skip}
            </button>
          )}
          <button
            type="button"
            className={styles.next}
            onClick={() => {
              // the next step has a "Next" in the same place: a double tap went past one unseen
              dropSecondTap();
              next();
            }}
          >
            {sells ? WORDS.trial : last ? WORDS.done : WORDS.next}
          </button>
          {/* the offer's own way out sits under its button (founder, 2026-12-21) */}
          {sells && (
            <button type="button" className={styles.skip} onClick={() => finish(false)}>
              {WORDS.notNow}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

"use client";

// What makes a box over the page close like an app's on a phone: a small bar at its top, a pull down that follows the
// finger and closes it, Back (or a swipe from an iPhone's edge), and a page behind that stays where it is. Put anywhere
// inside the box (a dialog, or the piece with role="dialog"), which is position: relative; the box keeps its own way out beside these. On a
// computer it draws nothing and only Back closes it.
import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { useStill } from "@/lib/painting/useStill";
import { BackCloses } from "./play/backCloses";

const PHONE = "(max-width: 699px)";
/** Let go past this share of its height, or faster than this (px a ms), it closes. */
const FAR = 0.3;
const FAST = 0.5;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** The small bar: it takes no room in the box's own layout, so nothing in it moves. Its styles stand here because a
 *  stylesheet this many boxes share makes the build cut the others differently, and pages without a box then load 10 KB
 *  more (scripts/build/check-page-weight.mjs). */
const BAR: CSSProperties = {
  position: "absolute",
  zIndex: 2,
  top: 8,
  left: "50%",
  width: 36,
  height: 4,
  marginLeft: -18,
  borderRadius: 2,
  background: "color-mix(in srgb, currentColor 34%, transparent)",
  pointerEvents: "none",
};

// an older phone's browser does not tell when the width changes: it is read once there
const isPhone = () => window.matchMedia?.(PHONE).matches ?? false;
const onPhone = (changed: () => void) => {
  const m = window.matchMedia?.(PHONE);
  m?.addEventListener?.("change", changed);
  return () => m?.removeEventListener?.("change", changed);
};

/** What scrolls under the finger, up to the box itself: pulled down only once that is at its top. */
const scrolled = (from: Element, box: Element) => {
  for (let el: Element | null = from; el; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
    if (el === box) return false;
  }
  return false;
};

export function SheetPull({ onClose, pull = true }: { onClose: () => void; pull?: boolean }) {
  const bar = useRef<HTMLElement>(null);
  const still = useStill();
  const phone = useSyncExternalStore(onPhone, isPhone, () => false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // the page behind stays where it is
  useEffect(() => {
    if (!window.matchMedia?.(PHONE).matches) return;
    const page = document.documentElement;
    const was = page.style.overflow;
    page.style.overflow = "hidden";
    return () => {
      page.style.overflow = was;
    };
  }, []);

  useEffect(() => {
    const box = bar.current?.closest<HTMLElement>("dialog, [role=dialog]");
    if (!box || !pull || !window.matchMedia?.(PHONE).matches) return;
    let from: { x: number; y: number; at: number; free: boolean } | null = null;
    let by = 0;
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      const field = (e.target as Element).closest("input, textarea, select, iframe, [role=slider]");
      from =
        e.touches.length === 1 && t && !field && !scrolled(e.target as Element, box)
          ? { x: t.clientX, y: t.clientY, at: e.timeStamp, free: false }
          : null;
      by = 0;
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!from || !t) return;
      const down = t.clientY - from.y;
      if (!from.free) {
        // up, or to the side: the box's own scroll, or a strip in it
        if (down < 6 && Math.abs(t.clientX - from.x) < 6) return;
        if (down < 6 || Math.abs(t.clientX - from.x) > down) return void (from = null);
        from = { x: t.clientX, y: t.clientY, at: e.timeStamp, free: true };
        box.style.transition = "none";
        return;
      }
      if (e.cancelable) e.preventDefault();
      by = Math.max(0, down);
      box.style.translate = `0 ${by}px`;
    };
    const end = (e: TouchEvent) => {
      if (!from?.free) return;
      const fast = by / Math.max(1, e.timeStamp - from.at) > FAST && by > 24;
      from = null;
      if (e.type === "touchend" && (fast || by > box.offsetHeight * FAR)) {
        if (still) return close.current();
        box.style.transition = `translate 0.2s ${EASE}`;
        box.style.translate = "0 110%";
        window.setTimeout(() => close.current(), 160);
        return;
      }
      box.style.transition = still ? "none" : `translate 0.3s ${EASE}`;
      box.style.translate = "0 0";
    };
    box.addEventListener("touchstart", start, { passive: true });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", end);
    return () => {
      box.removeEventListener("touchstart", start);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", end);
      box.style.translate = "";
      box.style.transition = "";
    };
  }, [pull, still]);

  return (
    <>
      <BackCloses onBack={() => close.current()} />
      <i ref={bar} style={phone && pull ? BAR : { display: "none" }} aria-hidden="true" />
    </>
  );
}

"use client";

// Gives a portal's sheet what every sheet needs. On a phone: a grabber, a swipe down that closes it and the phone's
// Back that closes it. On every screen: the page behind stands still, the keyboard starts inside it and stays inside,
// Escape closes the one on top, and the focus goes back to what opened it (useWindowKeys.ts). Two lines:
//
//   <motion.div className={`${sheetWide} ${sheetPhone}`} role="dialog" aria-modal="true" ...>
//     <SheetPhone onClose={onClose} />        first inside the sheet, drawn only while it is open
//
// `sheetPhone`: it lies on a phone's bottom edge. `sheetWide`: from 700 up it is a window in the middle (DESIGN.md 16);
// a sheet that keeps its own look on a laptop leaves that class out.
import { useEffect, useRef, useState } from "react";
import { BackCloses } from "@/app/dashboard/student/_portal/play/backCloses";
import { shouldClose, swipeStarts } from "./sheetSwipe";
import { useWindowKeys } from "./useWindowKeys";
import s from "./sheetPhone.module.css";

/** The class a sheet's box takes beside its own. */
export const sheetPhone = s.phone;
/** And from 700 up: a window in the middle. */
export const sheetWide = s.wide;

const PHONE = "(max-width: 699px)";
/** Sheets open now: the page is let go when the last one closes. */
let open = 0;

export function SheetPhone({ onClose }: { onClose: () => void }) {
  const grip = useRef<HTMLSpanElement>(null);
  const close = useRef(onClose);
  useWindowKeys(grip, () => close.current());
  // drawn only once a sheet is open, in the browser; nothing it draws depends on this
  const [phone] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.(PHONE).matches
  );
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const root = document.documentElement;
    open += 1;
    // "bar": a scroll bar that takes room (a mouse's) keeps it while it is away, so nothing shifts
    if (open === 1)
      root.setAttribute("data-sheet-open", window.innerWidth > root.clientWidth ? "bar" : "");
    return () => {
      open -= 1;
      if (open === 0) root.removeAttribute("data-sheet-open");
    };
  }, []);

  useEffect(() => {
    const box = grip.current?.parentElement;
    if (!box || !phone) return;
    let from: { x: number; y: number; at: number } | null = null;
    let pulling = false;
    let refused: ReturnType<typeof setTimeout> | undefined;
    const put = (y: number, settle = false) => {
      box.toggleAttribute("data-settle", settle);
      box.style.translate = y > 0 ? `0 ${y}px` : "";
    };
    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      from =
        e.touches.length === 1 && swipeStarts(e.target as Element, box)
          ? { x: t.clientX, y: t.clientY, at: e.timeStamp }
          : null;
      pulling = false;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const t = e.touches[0];
      const dy = t.clientY - from.y;
      const dx = Math.abs(t.clientX - from.x);
      if (!pulling) {
        if (Math.max(Math.abs(dy), dx) < 8) return;
        // up, or sideways: the finger wants to scroll, or turn a strip
        if (dy <= 0 || dx > dy) return void (from = null);
        pulling = true;
        from = { ...from, y: t.clientY, at: e.timeStamp };
        return;
      }
      if (e.cancelable) e.preventDefault();
      put(Math.max(0, dy));
    };
    const up = (e: TouchEvent) => {
      if (from && pulling) {
        const dy = e.changedTouches[0].clientY - from.y;
        if (shouldClose(dy, e.timeStamp - from.at, box.offsetHeight)) {
          // it leaves from under the finger; one that asks first ("Leave without saving?") comes back up
          put(box.offsetHeight, true);
          close.current();
          refused = setTimeout(() => put(0, true), 500);
        } else put(0, true);
      }
      from = null;
      pulling = false;
    };
    const stop = () => {
      if (pulling) put(0, true);
      from = null;
      pulling = false;
    };
    box.addEventListener("touchstart", down, { passive: true });
    // not passive: once the sheet follows the finger, nothing else may scroll with it
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", up);
    box.addEventListener("touchcancel", stop);
    return () => {
      clearTimeout(refused);
      box.removeEventListener("touchstart", down);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", up);
      box.removeEventListener("touchcancel", stop);
    };
  }, [phone]);

  return (
    <>
      <span ref={grip} className={s.grip} aria-hidden="true" />
      {phone && <BackCloses onBack={() => close.current()} />}
    </>
  );
}

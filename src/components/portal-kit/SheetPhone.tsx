"use client";

// Gives a portal's sheet what a phone expects of one: a grabber, a swipe down that closes it, the phone's Back that
// closes it, and a page behind that does not scroll. Each portal has its own sheet, with its own look on a laptop;
// this is the part they share. Two lines:
//
//   <motion.div ref={box} className={`${t.sheet} ${sheetPhone}`} role="dialog" ...>
//     <SheetPhone onClose={onClose} />        first inside the sheet, drawn only while it is open
//
// On a laptop it does nothing and shows nothing.
import { useEffect, useRef, useState } from "react";
import { BackCloses } from "@/app/dashboard/student/_portal/play/backCloses";
import { shouldClose, swipeStarts } from "./sheetSwipe";
import s from "./sheetPhone.module.css";

/** The class a sheet's box takes beside its own. */
export const sheetPhone = s.phone;

const PHONE = "(max-width: 699px)";
/** Sheets open now: the page is let go when the last one closes. */
let open = 0;

export function SheetPhone({ onClose }: { onClose: () => void }) {
  const grip = useRef<HTMLSpanElement>(null);
  const close = useRef(onClose);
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
    root.setAttribute("data-sheet-open", "");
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

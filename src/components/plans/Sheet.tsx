"use client";
// A pop-up over the page, on flat frosted glass, with the page and its landscape still live behind it
// (founder, 2026-11-29: "more of a pop-up that overlays in front of the current page, so it's not
// completely taking them off the page"). A native modal <dialog>: the page behind cannot be reached
// while it is open, and Tab stays inside it. It closes with Esc, its Close button or a tap outside;
// focus goes back to whatever opened it, and the page behind does not scroll meanwhile.
//   `side`: a card that slides over from the right on a laptop or an iPad, and up from the bottom on a
// phone (the "Every plan" card, founder 2026-12-09), and slides back out the way it came. Its words
// scroll inside it. With reduced motion it simply appears and goes.
//   A pop-up of its own inside (the scholarship placard: role="dialog", aria-modal) takes Esc first.
import { useEffect, useRef, useState, type ReactNode } from "react";
import s from "./sheet.module.css";

/** How long the slide-over takes to leave (sheet.module.css, .sheet[data-closing]). */
const LEAVE_MS = 260;

export function Sheet({
  open,
  onClose,
  title,
  wide = false,
  side = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** The sheet's heading, also its name for a screen reader. */
  title: string;
  /** Wider, for a form beside a calendar. */
  wide?: boolean;
  /** A slide-over card: from the right, or from the bottom on a phone. */
  side?: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const closeNow = useRef(onClose);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    closeNow.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const d = box.current;
    if (!d || !open || d.open) return;
    back.current = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    setClosing(false);
    d.showModal();
    // close() below: the page scrolls again, focus returns, and the owner is told
    const closed = () => {
      root.style.overflow = was;
      setClosing(false);
      if (back.current?.isConnected) back.current.focus();
      closeNow.current();
    };
    d.addEventListener("close", closed, { once: true });
    return () => {
      d.removeEventListener("close", closed);
      root.style.overflow = was;
      if (d.open) d.close();
    };
  }, [open]);

  /** A slide-over leaves the way it came, then closes; anything else closes at once. */
  const shut = () => {
    const d = box.current;
    if (!d?.open || closing) return;
    // reduced motion, from the device or the portal's own setting (data-kp-still)
    const still =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.hasAttribute("data-kp-still");
    if (!side || still) return d.close();
    setClosing(true);
    window.setTimeout(() => d.open && d.close(), LEAVE_MS);
  };

  return (
    <dialog
      ref={box}
      className={s.sheet}
      data-wide={wide || undefined}
      data-side={side || undefined}
      data-closing={closing || undefined}
      aria-label={title}
      // Esc: a pop-up inside takes it first (it closes itself), and a slide-over leaves as it came
      onCancel={(e) => {
        e.preventDefault();
        if (e.currentTarget.querySelector('[role="dialog"][aria-modal="true"]')) return;
        shut();
      }}
      // a tap on the dimmed page around the glass closes it (the glass itself is the inner box)
      onClick={(e) => {
        if (e.target === e.currentTarget) shut();
      }}
    >
      {open && (
        <div className={s.glass}>
          <div className={s.top}>
            <h2 className={s.title}>{title}</h2>
            <button type="button" className={s.close} onClick={shut}>
              Close
            </button>
          </div>
          <div className={s.body}>{children}</div>
        </div>
      )}
    </dialog>
  );
}

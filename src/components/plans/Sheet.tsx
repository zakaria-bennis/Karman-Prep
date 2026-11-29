"use client";
// A pop-up over the page, on flat frosted glass, with the page and its landscape still live behind it
// (founder, 2026-11-29: "more of a pop-up that overlays in front of the current page, so it's not
// completely taking them off the page"). A native modal <dialog>: the page behind cannot be reached
// while it is open. It closes with Esc, its Close button or a tap outside; focus goes back to whatever
// opened it, and the page behind does not scroll meanwhile.
import { useEffect, useRef, type ReactNode } from "react";
import s from "./sheet.module.css";

export function Sheet({
  open,
  onClose,
  title,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** The sheet's heading, also its name for a screen reader. */
  title: string;
  /** Wider, for a form beside a calendar. */
  wide?: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const closeNow = useRef(onClose);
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
    d.showModal();
    // Esc, or close() below: the page scrolls again, focus returns, and the owner is told
    const closed = () => {
      root.style.overflow = was;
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

  return (
    <dialog
      ref={box}
      className={s.sheet}
      data-wide={wide || undefined}
      aria-label={title}
      // a tap on the dimmed page around the glass closes it (the glass itself is the inner box)
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      {open && (
        <div className={s.glass}>
          <div className={s.top}>
            <h2 className={s.title}>{title}</h2>
            <button type="button" className={s.close} onClick={() => box.current?.close()}>
              Close
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

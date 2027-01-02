"use client";
// A sheet: rises from the bottom of a phone, settles in the middle of a desktop. Escape, the way out
// and a press outside close it; focus moves in when it opens and goes back when it closes.
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { kitRoot } from "@/components/portal-kit/kit";
import { useCalm } from "./useCalm";
import { useBackCloses } from "./sheetBack";
import { around, focusNear } from "./useKeepFocus";
import { usePhone } from "./usePhone";
import c from "./sheet.module.css";

/** The sheets open now, the top one last: a question asked over Settings is answered first, so its
 *  Escape and Tab are not Settings' as well. */
const OPENED: object[] = [];

/** The second press of a double press lands on what has just opened under the finger. */
const SAME_PRESS_MS = 400;
/** Pulled down this far, or let go this fast (px a second), it closes. */
const FAR = 110;
const FAST = 600;
const RISE = { duration: 0.32, ease: [0.16, 1, 0.3, 1] } as const;
const FALL = { duration: 0.22, ease: [0.16, 1, 0.3, 1] } as const;
const never = () => () => {};
/** Whether a press on it can be meant for it: not in the first moment, when it was meant for what it covers. A
 *  button that waits for this looks as if it does (aria-disabled, sheet.module.css), and wakes by itself. */
export function useReady(open: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setReady(true), SAME_PRESS_MS);
    return () => {
      window.clearTimeout(t);
      setReady(false);
    };
  }, [open]);
  return ready;
}

export default function Sheet({
  open,
  title,
  onClose,
  children,
  foot,
  wide,
  small,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** What stays in sight under it while the rest scrolls. */
  foot?: ReactNode;
  wide?: boolean;
  /** A question or one field. */
  small?: boolean;
}) {
  const still = useCalm();
  // nothing on the server, and the same in the browser's first draw: a page can come with a sheet open
  const there = useSyncExternalStore(
    never,
    () => true,
    () => false
  );
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const ready = useReady(open);
  const phone = usePhone();
  const pull = useDragControls();
  // The latest onClose, read when Escape is pressed. It is a new function on every render of the
  // page, so the effect below must not depend on it: it would run again on each keystroke in a field,
  // hand focus back to the button behind and take it again 60 ms later (walk, 2026-12-01: quick
  // typing lost its letters and Enter never reached the form).
  const closing = useRef(onClose);
  useEffect(() => {
    closing.current = onClose;
  }, [onClose]);
  useBackCloses(open && phone, closing);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const near = around(before);
    const me = {};
    OPENED.push(me); // the one under it listens first, and lets the key pass
    const key = (e: KeyboardEvent) => {
      if (OPENED.at(-1) !== me) return;
      if (e.key === "Escape") closing.current();
      if (e.key !== "Tab" || !box.current) return;
      const f = box.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select, [tabindex]:not([tabindex="-1"])'
      );
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", key);
    const t = window.setTimeout(
      // the field marked first, else the first button ("[data-first], button" as one selector took
      // whichever came first on the page, which is always the Close button in the header)
      () =>
        (
          box.current?.querySelector<HTMLElement>("[data-first]") ??
          box.current?.querySelector<HTMLElement>("button")
        )?.focus(),
      60
    );
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      window.clearTimeout(t);
      OPENED.splice(OPENED.indexOf(me), 1);
      if (!OPENED.length) document.documentElement.style.overflow = "";
      // what opened it may be gone by now: the row it stood in, or what is nearest
      if (before?.isConnected) before.focus();
      else focusNear(near);
    };
  }, [open]);
  if (!there) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={`${kitRoot} ${c.layer}`}>
          <motion.div
            className={c.veil}
            onClick={() => ready && onClose()}
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={still ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.div
            ref={box}
            className={c.sheet}
            data-wide={wide || undefined}
            data-small={small || undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            {...(phone
              ? {
                  // it comes up whole from the foot of the screen, and goes back down there
                  initial: still ? false : { y: window.innerHeight },
                  animate: { y: 0 },
                  exit: still ? undefined : { y: window.innerHeight, transition: FALL },
                  transition: still ? STILL : RISE,
                  drag: "y" as const,
                  dragListener: false,
                  dragControls: pull,
                  dragConstraints: { top: 0, bottom: 0 },
                  dragElastic: { top: 0, bottom: 1 },
                  onDragEnd: (
                    _: unknown,
                    d: { offset: { y: number }; velocity: { y: number } }
                  ) => {
                    if (d.offset.y > FAR || d.velocity.y > FAST) onClose();
                  },
                }
              : {
                  initial: still ? false : { opacity: 0, y: 40, scale: 0.98, filter: "blur(8px)" },
                  animate: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
                  exit: still ? undefined : { opacity: 0, y: 30, filter: "blur(6px)" },
                  transition: still ? STILL : OPEN,
                })}
          >
            <header
              className={c.top}
              onPointerDown={(e) => {
                if (phone && !(e.target as HTMLElement).closest("button")) pull.start(e);
              }}
            >
              <h2 id={id}>{title}</h2>
              <button type="button" className={c.close} onClick={onClose} aria-label="Close">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>
            <div className={c.body}>{children}</div>
            {foot && (
              <div className={c.foot} data-sheet-foot>
                {foot}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.querySelector("[data-school-frame]") ?? document.body
  );
}

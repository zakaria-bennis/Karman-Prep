"use client";

// The glass that rises over the page for one thing: writing a message (Sheet.tsx), or booking, moving or
// canceling a session (BookSheet.tsx). It closes the natural way, by a press outside it or Escape, the Tab
// key stays inside it, and the focus goes back to the button that opened it. On a phone it stands on the screen's
// foot, as the phone's own sheets do: it is pulled down by its handle or closed by its cross, and the page behind
// it stays where it was.
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useParent } from "./context";
import styles from "./styles";

// what Tab goes round
const CONTROLS = "textarea, input, a[href], button:not(:disabled)";

/** Pulled down this far, or let go this fast (px a second), the sheet closes; less, and it goes back up. */
const PULLED = 96;
const FLUNG = 500;

export function Placard({
  open,
  onClose,
  labelledBy,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  /** Room for a calendar beside its times. */
  wide?: boolean;
  children: ReactNode;
}) {
  const { still, rail } = useParent();
  const pull = useDragControls();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const from = document.activeElement as HTMLElement | null;
    // the field to write in, or the placard itself, which says its title
    const t = window.setTimeout(
      () => (box.current?.querySelector("textarea") ?? box.current)?.focus(),
      240
    );
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      const el = box.current;
      if (e.key !== "Tab" || !el) return;
      const all = el.querySelectorAll<HTMLElement>(CONTROLS);
      if (all.length === 0) return;
      const at = document.activeElement;
      const out = !el.contains(at) || at === el;
      if (e.shiftKey ? out || at === all[0] : out || at === all[all.length - 1]) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0].focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", key);
      from?.focus({ preventScroll: true });
    };
  }, [open]);

  // the page under a finger on the sheet does not scroll; a desktop keeps its scrollbar, so nothing shifts there
  useEffect(() => {
    if (!open || rail) return;
    const page = document.documentElement;
    const was = page.style.overflow;
    page.style.overflow = "hidden";
    return () => {
      page.style.overflow = was;
    };
  }, [open, rail]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="placard"
          className={styles.scrim}
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={still ? undefined : { opacity: 0 }}
          onPointerDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            ref={box}
            className={styles.sheet}
            data-wide={wide || undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            tabIndex={-1}
            initial={still ? false : { y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : { y: 40, opacity: 0 }}
            transition={still ? STILL : OPEN}
            drag={rail ? false : "y"}
            dragControls={pull}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 1 }}
            onDragEnd={(_, { offset, velocity }) => {
              if (offset.y > PULLED || velocity.y > FLUNG) onClose();
            }}
          >
            {!rail && (
              <div className={styles.grip} onPointerDown={(e) => pull.start(e)}>
                <button type="button" aria-label="Close" onClick={onClose}>
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
                  </svg>
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

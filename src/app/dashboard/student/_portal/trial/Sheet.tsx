"use client";

// What rises over the portal, from the bottom on a phone and in the middle on a wide screen: the trial offer and the
// locked workshops. Escape or a press outside closes it; focus stays inside while it is open and goes back where it
// was after.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStill } from "@/lib/painting/useStill";
import { SheetPull } from "../SheetPull";
import styles from "./trial.module.css";

const UP = { type: "spring", stiffness: 420, damping: 38, mass: 1 } as const;
const STILL = { duration: 0 } as const;

export function Sheet({
  open,
  onClose,
  titled,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** The id of the heading that names it. */
  titled: string;
  className?: string;
  children: ReactNode;
}) {
  const still = useStill();
  const [phone, setPhone] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const back = useRef<Element | null>(null);

  useEffect(() => {
    const m = matchMedia("(max-width: 640px)");
    const set = () => setPhone(m.matches);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !sheet.current) return;
      const all = [
        ...sheet.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input[type="radio"]:checked'
        ),
      ];
      if (all.length === 0) return;
      const [head, tail] = [all[0], all[all.length - 1]];
      if (e.shiftKey && [head, sheet.current].includes(document.activeElement as HTMLElement)) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      (back.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.veil}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={still ? STILL : { duration: 0.2 }}
          onClick={onClose}
        >
          <motion.section
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titled}
            tabIndex={-1}
            className={`${styles.sheet} ${className ?? ""}`}
            initial={still ? false : phone ? { y: "100%" } : { y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : phone ? { y: "100%" } : { y: 16, opacity: 0, scale: 0.98 }}
            transition={still ? STILL : UP}
            onClick={(e) => e.stopPropagation()}
          >
            <SheetPull onClose={onClose} />
            {children}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

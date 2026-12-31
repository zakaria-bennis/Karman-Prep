"use client";

// Small interactive pieces every admin screen shares: a hook that runs a server action and says how it
// went, a toast, a confirm-twice button, and a sheet.
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import { kit } from "@/components/portal-kit/kit";
import ui from "./admin.module.css";
import ly from "./layers.module.css";

export type Result = { ok: true; message?: string } | { ok: false; error: string };

/** Runs an action, refreshes the page's data, and keeps what happened for a toast. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), 3200);
    return () => window.clearTimeout(t);
  }, [said]);
  const run = (fn: () => Promise<Result>, after?: (r: Result) => void) =>
    start(async () => {
      try {
        const r = await fn();
        setSaid(r.ok ? { ok: true, text: r.message ?? "Done." } : { ok: false, text: r.error });
        if (r.ok) {
          router.refresh();
        }
        after?.(r);
      } catch {
        setSaid({ ok: false, text: "That did not go through. Try again." });
      }
    });
  return { run, pending, said, clear: () => setSaid(null) };
}

/** The portal's root. What rises over the page is drawn there, not inside the pane that opened it: a pane is
 *  frosted glass, and a frosted ancestor both pins a fixed child to itself and stacks it under the panes that
 *  follow, which hid the form (found on the admin walk, 2026-12-01). */
function useRoot() {
  const [root, setRoot] = useState<Element | null>(null);
  useEffect(() => setRoot(document.querySelector("[data-admin-root]") ?? document.body), []);
  return root;
}

export function Toast({ said }: { said: { ok: boolean; text: string } | null }) {
  const still = useStill();
  const root = useRoot();
  if (!root) return null;
  return createPortal(
    <AnimatePresence>
      {said && (
        <motion.div
          className={ly.toast}
          role="status"
          aria-live="polite"
          initial={still ? false : { opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
          transition={still ? STILL : POP}
        >
          {said.text}
        </motion.div>
      )}
    </AnimatePresence>,
    root
  );
}

/** A button that asks once more before it acts ("Unlink" then "Sure?"). */
export function Confirm({
  children,
  sure = "Sure?",
  onConfirm,
  disabled,
  kind = "small",
}: {
  children: ReactNode;
  sure?: string;
  onConfirm: () => void;
  disabled?: boolean;
  kind?: "small" | "danger";
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = window.setTimeout(() => setAsking(false), 4000);
    return () => window.clearTimeout(t);
  }, [asking]);
  return (
    <button
      type="button"
      className={ui.btn}
      data-kind={asking ? "danger" : kind}
      disabled={disabled}
      onClick={() => {
        if (asking) {
          setAsking(false);
          onConfirm();
        } else setAsking(true);
      }}
    >
      {asking ? sure : children}
    </button>
  );
}

/** A sheet: rises from the bottom on a phone, a centered piece of glass on desktop. Escape closes. */
export function Sheet({
  open,
  close,
  title,
  children,
}: {
  open: boolean;
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const still = useStill();
  const root = useRoot();
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, close]);
  if (!root) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className={ly.scrim}
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            className={ly.sheet}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={still ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20, transition: { duration: 0.14 } }}
            transition={still ? STILL : POP}
          >
            <div className={kit.panelHead}>
              <h2>{title}</h2>
              <button type="button" className={ui.btn} data-kind="small" onClick={close}>
                Close
              </button>
            </div>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    root
  );
}

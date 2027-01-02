"use client";

// Small interactive pieces every admin screen shares: a hook that runs a server action and says how it
// went, a toast, a confirm-twice button, and a sheet.
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useBackCloses } from "@/app/school/_portal/sheetBack";
import { usePhone } from "@/app/school/_portal/usePhone";
import { useStill } from "@/lib/painting/useStill";
import { kit } from "@/components/portal-kit/kit";
import { backAsks } from "./back";
import { WINDOW_OPENS, holdSheet } from "./hold";
import ui from "./admin.module.css";
import ly from "./layers.module.css";

export type Result = { ok: true; message?: string } | { ok: false; error: string };

/** Long enough to read: some ask him to do something, or name an address. */
export const longEnough = (words: string) => Math.max(4000, 2000 + words.length * 90);

/** Runs an action, refreshes the page's data, and keeps what happened for a toast. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), longEnough(said.text));
    return () => window.clearTimeout(t);
  }, [said]);
  // a button is switched off while it works, which drops the keyboard to the top of the page: it gets it back
  const pressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (pending) return;
    const was = pressed.current;
    pressed.current = null;
    if (was?.isConnected && document.activeElement === document.body)
      was.focus({ preventScroll: true });
  }, [pending]);
  const run = (fn: () => Promise<Result>, after?: (r: Result) => void) => {
    const on = document.activeElement;
    pressed.current = on instanceof HTMLElement && on !== document.body ? on : null;
    start(async () => {
      // one that never reached the server is an answer like any other: a window says it where he is looking
      let heard = true;
      const r = await fn().catch((): Result => {
        heard = false;
        return { ok: false, error: "That did not go through. Try again." };
      });
      setSaid(r.ok ? { ok: true, text: r.message ?? "Done." } : { ok: false, text: r.error });
      // refused too: what the page shows may be why (somebody else, or another tab, was first). With no connection the
      // page is left alone: the router answers a read that fails by loading the whole page again, and his words with it
      if (heard) router.refresh();
      after?.(r);
    });
  };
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

/** Words whose button left the page before they could be read: the portal says them (late.tsx). */
export const LATE = "karman-admin-late";

export function Toast({ said }: { said: { ok: boolean; text: string } | null }) {
  const still = useStill();
  // words that a window opened over are done: they stood on top of it
  const [covered, setCovered] = useState<typeof said>(null);
  const shown = said === covered ? null : said;
  const last = useRef(shown);
  useEffect(() => {
    last.current = shown;
  });
  useEffect(() => {
    const opens = () => setCovered(last.current);
    window.addEventListener(WINDOW_OPENS, opens);
    return () => window.removeEventListener(WINDOW_OPENS, opens);
  }, []);
  useEffect(
    () => () => {
      if (last.current) window.dispatchEvent(new CustomEvent(LATE, { detail: last.current }));
    },
    []
  );
  const root = useRoot();
  if (!root) return null;
  return createPortal(
    <AnimatePresence>
      {shown && (
        <motion.div
          className={ly.toast}
          role="status"
          aria-live="polite"
          initial={still ? false : { opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
          transition={still ? STILL : POP}
        >
          {shown.text}
        </motion.div>
      )}
    </AnimatePresence>,
    root
  );
}

/** The second half of a double press is never an answer: it lands on a question, or an Undo, that took the
 *  button's place under the finger and was not read yet. */
export const DOUBLE_MS = 600;

/** A question that opens in a window or a panel of its own, where a button beside it cannot ask by itself: `sure` runs
 *  the answer, unless it is the second half of the press that opened the question. All three stay the same between
 *  draws. */
export function useAsk() {
  const [asking, setAsking] = useState(false);
  const since = useRef(0);
  const ask = useCallback(() => {
    since.current = Date.now();
    setAsking(true);
  }, []);
  const shut = useCallback(() => setAsking(false), []);
  const sure = useCallback((act: () => void) => {
    if (Date.now() - since.current >= DOUBLE_MS) act();
  }, []);
  return { asking, ask, shut, sure };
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
  kind?: "main" | "small" | "danger";
}) {
  const [asking, setAsking] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (!asking) return;
    const t = window.setTimeout(() => setAsking(false), longEnough(sure));
    return () => window.clearTimeout(t);
  }, [asking, sure]);
  return (
    <button
      type="button"
      className={ui.btn}
      data-kind={kind}
      data-asking={(asking && kind !== "main") || undefined}
      data-sure={asking || undefined}
      disabled={disabled}
      onClick={() => {
        if (asking) {
          if (Date.now() - since.current < DOUBLE_MS) return;
          setAsking(false);
          onConfirm();
        } else {
          since.current = Date.now();
          setAsking(true);
        }
      }}
    >
      {asking ? sure : children}
    </button>
  );
}

/** Pulled down this far, or let go this fast (px a second), a phone's sheet closes: the school's own numbers. */
const FAR = 110;
const FAST = 600;
const RISE = { duration: 0.32, ease: [0.16, 1, 0.3, 1] } as const;
const FALL = { duration: 0.22, ease: [0.16, 1, 0.3, 1] } as const;

/** On a phone, Back closes what is open over the page. Not while words typed on the page are held: Back asks about
 *  those (back.ts). */
export function useBackShuts(open: boolean, close: () => void) {
  const phone = usePhone();
  const closing = useRef(close);
  useEffect(() => {
    closing.current = close;
  });
  const [on, setOn] = useState(false);
  useEffect(() => setOn(open && phone && !backAsks()), [open, phone]);
  useBackCloses(on, closing);
  return phone;
}

/** A sheet: rises from the bottom on a phone, where it can be pulled back down, and a centered piece of glass on
 *  desktop. Escape closes, and it holds the keyboard while it is open. */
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
  const sheet = useRef<HTMLDivElement>(null);
  const since = useRef(0);
  const phone = useBackShuts(open, close);
  const pull = useDragControls();
  useEffect(() => {
    if (!open || !root || !sheet.current) return;
    since.current = Date.now();
    return holdSheet(sheet.current);
  }, [open, root]);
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
            data-scrim=""
            // the second half of the press that opened it lands here, and shut it again
            onClick={() => Date.now() - since.current >= DOUBLE_MS && close()}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            ref={sheet}
            className={ly.sheet}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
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
                    if (d.offset.y > FAR || d.velocity.y > FAST) close();
                  },
                }
              : {
                  initial: still ? false : { opacity: 0, y: 28 },
                  animate: { opacity: 1, y: 0 },
                  exit: { opacity: 0, y: 20, transition: { duration: 0.14 } },
                  transition: still ? STILL : POP,
                })}
          >
            <div
              className={`${kit.panelHead} ${ly.top}`}
              onPointerDown={(e) => {
                if (phone && !(e.target as HTMLElement).closest("button")) pull.start(e);
              }}
            >
              <h2>{title}</h2>
              <button
                type="button"
                className={`${ui.btn} ${ly.close}`}
                data-kind="small"
                onClick={close}
              >
                <span>Close</span>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className={ly.body}>{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    root
  );
}

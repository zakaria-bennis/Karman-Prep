"use client";

// The one main button, the portal's own (kit.module.css .go), with its six states: resting, hovered,
// focused, pressed, loading and disabled. Moved here from practice.tsx (which still shares it) to keep
// that file short; its tests are GoButton.test.tsx.
import kit from "@/components/portal-kit/kit.module.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./practice.module.css";
import { buzz } from "./buzz";
import { Icon } from "./practice";

/** How long the ring turns after a start that leaves the page or opens something over it. */
export const GO_RING_MS = 1500;
/** The longest a slow start holds the button, so it can never stick. */
export const GO_CEILING_MS = 8000;

/**
 * The main button: the portal's own (kit.module.css .go, founder 2026-12-05: "in line with all the
 * normal buttons"). Its six states are resting, hovered, focused, pressed, loading and disabled.
 * Pressing it calls `onDone` at once, with the kit's turning ring while what it opens arrives.
 */
export function GoButton({
  children,
  label,
  wide,
  disabled,
  onDone,
}: {
  children: ReactNode;
  label?: string;
  wide?: boolean;
  disabled?: boolean;
  /** What the press starts. Return `false` when it stayed on the page (it opened a sheet over it,
   *  or there was nothing to start), so the button is ready again at once; return a promise to
   *  hold the button until the start settles. */
  onDone?: () => unknown;
}) {
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // held from the press until the start settles: a second press in the same moment is not a second start
  const busy = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className={`${kit.go} ${kit.start} ${styles.gobtn}`}
      data-wide={wide || undefined}
      aria-label={label}
      aria-busy={loading}
      disabled={disabled}
      onClick={() => {
        if (busy.current) return;
        // it acts at once (DESIGN.md 7): the ring turns only while what it opened is on its way.
        // Whatever happens it stops: at once when the start stayed on the page or failed, when a
        // slow start settles, and never later than GO_CEILING_MS
        busy.current = true;
        setLoading(true);
        buzz(10);
        const settle = () => {
          clearTimeout(timer.current);
          busy.current = false;
          setLoading(false);
        };
        let started: unknown;
        try {
          started = onDone?.();
        } catch (error) {
          // the start failed: said in the console, and the button is ready again for another try
          settle();
          console.error(error);
          return;
        }
        if (started === false) return settle();
        const slow =
          typeof (started as PromiseLike<unknown> | undefined)?.then === "function"
            ? (started as PromiseLike<unknown>)
            : null;
        timer.current = setTimeout(settle, slow ? GO_CEILING_MS : GO_RING_MS);
        slow?.then(settle, settle);
      }}
    >
      <span>{children}</span>
      <Icon name="go" size={20} />
    </button>
  );
}

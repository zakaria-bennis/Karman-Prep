"use client";

// The desktop rail of every portal (student, parent, tutor, school, admin): closed, a narrow column of
// the same icons; it opens over the page while the pointer rests on it or the keyboard is in it, and
// closes when either leaves (founder, 2026-12-05: "save horizontal real estate ... expandable on hover
// only"); Escape closes it from the keyboard and gives focus back to the page. The page never moves: it starts beside the closed rail and the open rail lies over it.
// Touch screens never get the rail (useRailNow in useShellEffects.ts); they keep the bar at the bottom.
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

/** The closed rail's width (one 48 px icon with 12 px all round) and the open rail's. */
export const RAIL_CLOSED = 72;
export const RAIL_OPEN = 232;

/** How long the pointer rests before the rail opens: a pointer only passing over (coming back from
 *  another screen sweeps it across the left edge) does not open it (founder, 2026-11-16). */
const REST_MS = 110;
/** How long the pointer may be off the rail before it closes: crossing its edge by a pixel on the way
 *  to a label does not snap it shut. */
const LEAVE_MS = 150;

/**
 * `rail`: the screen has the desktop rail. `keep`: something the rail owns is open (the account
 * menu), so it stays open. `?open=1` on the address holds it open, for pictures.
 */
export function useHoverRail(rail: boolean, keep = false) {
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);
  const timer = useRef(0);
  /** Where the pointer last was, and whether the rail came up under it while it rested there. */
  const last = useRef("");
  const cameUnder = useRef(false);

  useEffect(() => {
    setHeld(new URLSearchParams(window.location.search).get("open") === "1");
  }, []);

  /* the rail hears no "leave" when the pointer leaves the window or the tab is put away */
  useEffect(() => {
    const shut = () => {
      window.clearTimeout(timer.current);
      setOpen(false);
    };
    const hidden = () => document.hidden && shut();
    const seen = (e: globalThis.PointerEvent) => void (last.current = `${e.clientX} ${e.clientY}`);
    window.addEventListener("pointermove", seen);
    window.addEventListener("pointerdown", seen);
    window.addEventListener("blur", shut);
    document.documentElement.addEventListener("mouseleave", shut);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("pointermove", seen);
      window.removeEventListener("pointerdown", seen);
      window.removeEventListener("blur", shut);
      document.documentElement.removeEventListener("mouseleave", shut);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  const openSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), REST_MS);
  };

  const wide = rail && (open || keep || held);

  return {
    wide,
    /** spread on the rail's motion.nav, beside its className and transition */
    navProps: {
      "data-open": wide || undefined,
      // set once the rail is running in the browser: until then the rail has no width of its own (it
      // fits its contents), so its CSS holds it at the closed width (shell.module.css)
      "data-rail": rail || undefined,
      initial: false as const,
      animate: rail ? { width: wide ? RAIL_OPEN : RAIL_CLOSED } : { width: "auto" },
      // a quiz's Exit stands where the rail is: the rail that comes back under a still pointer stays
      // closed until the pointer moves
      onPointerEnter: (e: PointerEvent<HTMLElement>) => {
        if (!rail) return;
        cameUnder.current = `${e.clientX} ${e.clientY}` === last.current;
        if (!cameUnder.current) openSoon();
      },
      onPointerMove: () => {
        if (!cameUnder.current) return;
        cameUnder.current = false;
        openSoon();
      },
      onPointerLeave: () => {
        cameUnder.current = false;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setOpen(false), LEAVE_MS);
      },
      // Escape closes it and puts focus back on the page, where the keyboard was before the rail
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key !== "Escape" || !wide || keep) return;
        // only the rail closes: the page under it (a number's page in Progress) stays open
        e.stopPropagation();
        window.clearTimeout(timer.current);
        setOpen(false);
        setHeld(false);
        (e.target as HTMLElement).blur();
        const main = document.querySelector<HTMLElement>("main, [role='main']");
        if (main) {
          if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
          main.focus({ preventScroll: true });
        }
      },
      // the keyboard opens it by tabbing in; focus that only returns because the window did (a button
      // pressed earlier is focused again) does not
      onFocus: (e: FocusEvent<HTMLElement>) => {
        if (rail && e.target.matches(":focus-visible")) setOpen(true);
      },
      onBlur: (e: FocusEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      },
    },
  };
}

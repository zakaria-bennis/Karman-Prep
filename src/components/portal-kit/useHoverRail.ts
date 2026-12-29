"use client";

// The desktop rail of every portal (student, parent, tutor, school, admin): closed, a narrow column of
// the same icons; it opens over the page while the pointer rests on it or the keyboard is in it, and
// closes when either leaves (founder, 2026-12-05: "save horizontal real estate ... expandable on hover
// only"). An item pressed with the mouse closes it at once, and it stays closed until the pointer has left it
// and come back (founder, 2026-12-28: "as soon as you click, it should go back"). Escape closes it from the keyboard and gives focus back to the page. The page never moves: it starts beside the closed rail and the open rail lies over it.
// Touch screens never get the rail (useRailNow in useShellEffects.ts); they keep the bar at the bottom.
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";

/** The closed rail's width (one 48 px icon with 12 px all round) and the open rail's. */
export const RAIL_CLOSED = 72;
export const RAIL_OPEN = 232;

/** How long the pointer rests before the rail opens. Passing over it, or going straight to an icon the
 *  student knows, does not open it (founder, 2026-11-16 and 2026-12-28). */
export const REST_MS = 320;
/** A pointer that has moved this far, in pixels, is not resting: the wait begins again. */
const STIR = 8;
/** A new rail drawn within this many pixels of the press came up under the pointer that made it. */
const NEAR = 40;
/** How long the pointer may be off the rail before it closes: crossing its edge by a pixel on the way
 *  to a label does not snap it shut. */
const LEAVE_MS = 150;

/** Where the pointer last was, and where it pressed an item. Kept outside the rail, because in some
 *  portals the page that opens draws a new rail under the same still pointer. */
const pointer: { last: string; pressed: { x: number; y: number } | null } = {
  last: "",
  pressed: null,
};
const placeOf = (e: { clientX: number; clientY: number }) => `${e.clientX} ${e.clientY}`;

/**
 * `rail`: the screen has the desktop rail. `keep`: something the rail owns is open (the account
 * menu), so it stays open. `?open=1` on the address holds it open, for pictures.
 */
export function useHoverRail(rail: boolean, keep = false) {
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);
  const timer = useRef(0);
  /** The rail came up under a pointer that was already there. */
  const cameUnder = useRef(false);
  /** An item was pressed: closed until the pointer has left. */
  const spent = useRef(false);
  /** Where the pointer began to rest. */
  const rest = useRef({ x: 0, y: 0 });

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
    const seen = (e: globalThis.PointerEvent) => void (pointer.last = placeOf(e));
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

  const openSoon = (e: PointerEvent<HTMLElement>) => {
    rest.current = { x: e.clientX, y: e.clientY };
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
        const at = placeOf(e);
        const from = pointer.pressed;
        spent.current = !!from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < NEAR;
        cameUnder.current = at === pointer.last;
        // back within a moment of leaving: it is still open, and stays so
        if (open) window.clearTimeout(timer.current);
        else if (!cameUnder.current && !spent.current) openSoon(e);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (!rail || open || spent.current) return;
        const { x, y } = rest.current;
        if (!cameUnder.current && Math.hypot(e.clientX - x, e.clientY - y) < STIR) return;
        cameUnder.current = false;
        openSoon(e);
      },
      onPointerLeave: () => {
        cameUnder.current = false;
        spent.current = false;
        pointer.pressed = null;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setOpen(false), LEAVE_MS);
      },
      // a press on an item closes it; one that opens something inside it (the account menu, a fold) does not. Enter or Space (detail 0) does not: the keyboard is still in the menu
      onClick: (e: MouseEvent<HTMLElement>) => {
        const item = (e.target as Element).closest("a, button");
        if (!rail || e.detail === 0 || !item || item.hasAttribute("aria-expanded")) return;
        spent.current = true;
        pointer.pressed = { x: e.clientX, y: e.clientY };
        window.clearTimeout(timer.current);
        setOpen(false);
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

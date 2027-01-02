"use client";

// Small effects the portal's frame (Shell.tsx) runs, kept here so the frame stays readable.
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { keepMode, keptMode, matchPalette } from "@/lib/themes/portal-mode";

/** The desktop rail: a wide screen with a pointer that can hover. */
const RAIL = "(min-width: 960px) and (hover: hover)";

/** Light or dark on the page, and the lit look. The choice is also kept in this browser, so every
 *  screen outside the portal (a quiz, an exam, onboarding) opens in it (portal-mode.ts); `keep` is
 *  false only for a look asked for on the address (?night=0, for pictures). `ready` false holds it
 *  until the portal knows its choice, so a first guess is never kept. */
export function useMode(dark: boolean, keep = true, ready = true) {
  useEffect(() => {
    if (!ready) return;
    document.documentElement.setAttribute("data-kp-mode", dark ? "dark" : "light");
    document.documentElement.setAttribute("data-kp-look", "lit");
    matchPalette(dark);
    if (keep) keepMode(dark, true);
  }, [dark, keep, ready]);
}

/**
 * Light or dark for a portal that keeps it in this browser (parent, tutor, school, admin): the one
 * kept choice (portal-mode.ts), the same value the floating switch, the student portal and every
 * quiz and exam use. It is read in a layout effect, so the first frame after hydration already wears
 * it; before hydration the root's own script does (KeptModeScript). `look` is a
 * look asked for on the address (the tutor's ?night=, for pictures): it wins and is not kept.
 */
export function useKeptMode(look: "dark" | "light" | null = null) {
  const [dark, setDark] = useState(look !== "light");
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (look === null) setDark(keptMode(window.location.pathname) !== "light");
    setReady(true);
    // Back can bring the page back as it was left (the browser's page cache), with the choice it had
    // then: read the kept choice again, since another screen may have changed it since
    const back = (e: PageTransitionEvent) => {
      if (e.persisted && look === null) setDark(keptMode(window.location.pathname) !== "light");
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useMode(dark, look === null, ready);
  return [dark, setDark] as const;
}

/**
 * Whether the screen has the desktop rail, following it as it changes: null while it is not known
 * (the server's page, and the render that takes it over in the browser), then the screen's answer.
 * The server cannot know the screen, so a page that draws something different for the rail draws
 * both while it is null, and the same media query in CSS shows the right one: the first paint is
 * already the settled layout at every width (first-paint.spec.ts).
 */
export function useRailNow(): boolean | null {
  return useSyncExternalStore(listenRail, railNow, () => null);
}

const railNow = () => typeof matchMedia === "function" && matchMedia(RAIL).matches;
function listenRail(tell: () => void) {
  if (typeof matchMedia !== "function") return () => undefined;
  const m = matchMedia(RAIL);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
}

/** Escape steps back out of a number's page to Progress. */
export function useEscapeStat(inStat: boolean, dir: { current: number }, close: () => void) {
  useEffect(() => {
    if (!inStat) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      dir.current = -1;
      close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inStat]);
}

/** The desktop account menu closes on Escape or a press outside it. Escape closes only the menu: it is
 *  heard first (on the way down) and goes no further, so the rail and a number's page stay open. */
export function useAccountMenu(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const mine = (at: EventTarget | null) => !!(at as Element | null)?.closest?.("[data-account]");
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        // the keyboard goes back to the button that opened it, not to the top of the page
        if (mine(document.activeElement))
          document.querySelector<HTMLElement>("button[data-account][aria-expanded]")?.focus();
        return close();
      }
      if (!/^(Arrow(Up|Down)|Home|End)$/.test(e.key) || !mine(e.target)) return;
      // the arrows go through the menu and round its ends, as in every menu of a computer
      const items = [
        ...document.querySelectorAll<HTMLElement>(
          "[role='menu'][data-account] :is(a, button):not(:disabled)"
        ),
      ];
      if (!items.length) return;
      e.preventDefault();
      const at = items.indexOf(document.activeElement as HTMLElement);
      const last = items.length - 1;
      const down = e.key === "ArrowDown";
      const next =
        e.key === "Home" || (down && at === last)
          ? 0
          : e.key === "End" || (e.key === "ArrowUp" && at <= 0)
            ? last
            : at + (down ? 1 : -1);
      items[next].focus();
    };
    // a press or the keyboard somewhere else: it was left
    const away = (e: Event) => {
      if (!mine(e.target)) close();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

/** How often Back or forward was pressed. The router's copy of the address can miss one: a Back right after a tab was
 *  pressed came before the router had heard of that tab, so nothing changed for it, and the new tab stayed on the
 *  screen under the old tab's address (found 2027-01-01). */
export function useStepsTaken() {
  const [steps, setSteps] = useState(0);
  useEffect(() => {
    const step = () => setSteps((n) => n + 1);
    window.addEventListener("popstate", step);
    return () => window.removeEventListener("popstate", step);
  }, []);
  return steps;
}

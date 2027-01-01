// What the keyboard goes to is on the screen and not under anything: the top bar, the cookie card and the contact
// page's message box lie over the page, and a browser counts what is behind them as seen. With the page at 200% they
// take a third of it. Only after a key: a tap or a click is already where the visitor is looking.

/** Parts that stand over the page themselves. */
const OVER = ".hd, .kc, #menu, .theme, .skip, .ct-bar, [aria-modal='true']";
const AIR = 12;
/** The page fades out this far under the top bar. On a low screen it takes no more than a seventh of it. */
const FADE = 56;

/** The part of the screen nothing lies over, from the top bar to whatever stands at the bottom. */
function clear(ks: HTMLElement): { top: number; bottom: number } {
  const box = (one: string) => {
    const el = ks.querySelector<HTMLElement>(one) ?? document.querySelector<HTMLElement>(one);
    const r = el?.getBoundingClientRect();
    return el && r && r.height > 0 && getComputedStyle(el).visibility !== "hidden" ? r : null;
  };
  // the contact page has a top of its own
  const bar = box(".hd") ?? box(".ct-top");
  const feet = [box(".kc"), box(".ct-bar")].filter((r) => r !== null && r.top > innerHeight / 3);
  return {
    top: Math.max(0, bar && bar.top < AIR ? bar.bottom + Math.min(FADE, innerHeight / 7) : 0) + AIR,
    bottom: Math.min(innerHeight, ...feet.map((r) => r!.top)) - AIR,
  };
}

/** How far the page has to go for `r` to be clear; its top comes first when it is taller than the room. */
export function shift(r: { top: number; bottom: number }, room: { top: number; bottom: number }) {
  if (r.top < room.top) return r.top - room.top;
  if (r.bottom > room.bottom) return Math.min(r.bottom - room.bottom, r.top - room.top);
  return 0;
}

/** What has to be seen with it: the message that says what is wrong with it, and the picked line of its list. */
export function place(el: HTMLElement) {
  const named = [
    el.closest("[aria-describedby]")?.getAttribute("aria-describedby"),
    el.getAttribute("aria-activedescendant"),
  ].flatMap((ids) => ids?.split(/\s+/) ?? []);
  const all = [el, ...named.map((id) => document.getElementById(id))]
    .filter((one) => one === el || one?.matches('[role="alert"], [role="option"]'))
    .map((one) => one!.getBoundingClientRect())
    .filter((r, i) => !i || r.height);
  return {
    top: Math.min(...all.map((r) => r.top)),
    bottom: Math.max(...all.map((r) => r.bottom)),
  };
}

export function keepInSight(ks: HTMLElement, signal: AbortSignal) {
  let key = false;
  addEventListener("keydown", () => void (key = true), { capture: true, signal });
  addEventListener("pointerdown", () => void (key = false), { capture: true, signal });
  const look = (el: HTMLElement) => {
    if (signal.aborted || document.activeElement !== el) return;
    const off = () => Math.round(shift(place(el), clear(ks)));
    const by = off();
    if (!by) return;
    scrollBy({ top: by, behavior: "instant" });
    const left = off();
    if (!left) return;
    // the page is at its end, or does not scroll: the part it stands in does
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
      if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY))
        return p.scrollBy({ top: left, behavior: "instant" });
  };
  // the cookie card has come up over it
  addEventListener(
    "karman:covered",
    () => {
      const el = document.activeElement;
      if (key && el instanceof HTMLElement && ks.contains(el) && !el.closest(OVER)) look(el);
    },
    { signal }
  );
  // the same field again: pressed Enter on it with something wrong, or walking down its list
  ks.addEventListener(
    "keydown",
    (e) => {
      const el = e.target as HTMLElement;
      if (
        (e.key === "Enter" || e.key.startsWith("Arrow")) &&
        el.matches("input") &&
        !el.closest(OVER)
      )
        setTimeout(() => look(el), 120);
    },
    { signal }
  );
  ks.addEventListener(
    "focusin",
    (e) => {
      const el = e.target as HTMLElement;
      if (!key || el.closest(OVER)) return;
      // after the browser's own scroll to it, and once more when a smooth one has ended
      requestAnimationFrame(() => look(el));
      setTimeout(() => look(el), 450);
    },
    { signal }
  );
}

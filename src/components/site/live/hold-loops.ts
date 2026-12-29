/* On a phone, everything that moves in a loop (glints, ribbons, the drawings that play over and over) holds still while
   the page scrolls and then goes on from there. The loops repaint in every picture of the screen, and in Safari that
   was most of the stutter on the pricing page (measured 2026-12-29: 56 long stalls in one scroll with them, 14
   without). What plays once, such as a card arriving, is never held. The rule that holds them is in kit.css. */

/** The page has stopped scrolling when it has not moved for this long. */
const SETTLED_MS = 200;
/** A long scroll brings new loops on screen: look for them again this often. */
const LOOK_MS = 400;

/** Marks every loop that is running now: `data-held` says which of the element, its ::before and its ::after. */
function hold(root: HTMLElement, held: Set<Element>) {
  for (const a of document.getAnimations()) {
    const effect = a.effect as KeyframeEffect | null;
    const el = effect?.target;
    if (!el || a.playState !== "running" || effect.getTiming().iterations !== Infinity) continue;
    if (!root.contains(el)) continue;
    const part = effect.pseudoElement?.replace("::", "") ?? "self";
    const now = el.getAttribute("data-held")?.split(" ") ?? [];
    if (!now.includes(part)) el.setAttribute("data-held", [...now, part].join(" "));
    held.add(el);
  }
}

/** Starts it for the page on screen; it ends with `signal`. */
export function holdLoops(root: HTMLElement, signal: AbortSignal) {
  if (!matchMedia("(pointer: coarse)").matches || !document.getAnimations) return;
  const held = new Set<Element>();
  let settling: ReturnType<typeof setTimeout> | undefined;
  let looked = -Infinity;
  const release = () => {
    clearTimeout(settling);
    looked = -Infinity;
    held.forEach((el) => el.removeAttribute("data-held"));
    held.clear();
  };
  addEventListener(
    "scroll",
    () => {
      clearTimeout(settling);
      settling = setTimeout(release, SETTLED_MS);
      const now = performance.now();
      if (now - looked < LOOK_MS) return;
      looked = now;
      hold(root, held);
    },
    { passive: true, signal }
  );
  signal.addEventListener("abort", release);
}

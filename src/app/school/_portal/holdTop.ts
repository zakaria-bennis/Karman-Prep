// Opening a row shuts the one open above it, and the page would slide up under the finger. The row pressed
// keeps its place on the screen while the two move, until they are still or the reader scrolls.
const MOVING_MS = 600;

const scrollerOf = (x: Element): Element => {
  for (let at = x.parentElement; at && at !== document.body; at = at.parentElement)
    if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY))
      return at;
  return document.scrollingElement ?? document.documentElement;
};

export function holdTop(row: Element) {
  const top = row.getBoundingClientRect().top;
  const box = scrollerOf(row);
  const from = performance.now();
  let held = true;
  const letGo = () => (held = false);
  const theirs = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
  for (const e of theirs) window.addEventListener(e, letGo, { passive: true });
  const step = () => {
    if (held && row.isConnected && performance.now() - from < MOVING_MS) {
      box.scrollTop += row.getBoundingClientRect().top - top;
      requestAnimationFrame(step);
    } else for (const e of theirs) window.removeEventListener(e, letGo);
  };
  requestAnimationFrame(step);
}

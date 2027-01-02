// A clock for filming pages that draw slowly here (footer-rise.mjs, landscape-review.mjs).

/** In the page: a clock that stands still once it is held, and moves by __step. */
export function heldClock() {
  const real = {
    raf: window.requestAnimationFrame.bind(window),
    caf: window.cancelAnimationFrame.bind(window),
    now: performance.now.bind(performance),
  };
  let held = null;
  let queue = new Map();
  let id = 1e6;
  window.requestAnimationFrame = (f) => {
    if (held === null) return real.raf(f);
    queue.set(++id, f);
    return id;
  };
  window.cancelAnimationFrame = (n) => (queue.delete(n), real.caf(n));
  performance.now = () => held ?? real.now();
  window.__hold = () => (held = real.now());
  window.__clock = () => held;
  window.__step = (ms, left) => {
    held += ms;
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline || a.effect?.target?.closest("[data-away]")) continue;
      a.pause();
      a.currentTime = Number(a.currentTime ?? 0) + ms;
    }
    if (left !== undefined) {
      const h = innerHeight;
      const to = Math.round(document.documentElement.scrollHeight - h - left * h);
      /* a page that stands still says nothing: the lake is made ready only then */
      if (Math.abs(to - scrollY) >= 1) {
        scrollTo(0, to);
        dispatchEvent(new Event("scroll"));
      }
    }
    const now = queue;
    queue = new Map();
    now.forEach((f) => f(held));
  };
}

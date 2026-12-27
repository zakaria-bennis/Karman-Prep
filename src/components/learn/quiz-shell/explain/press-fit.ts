// Fits a curve on the walk's calculator the way a student does: it presses Add Regression on the table,
// opens the menu and picks the model from it (founder, 2026-12-23: linear, quadratic and exponential are
// in the menu, so nobody types a fit by hand). Only the calculator's own buttons are pressed.

/** The calculator draws itself in a shadow root of its own. */
const rootOf = (frame: HTMLElement) =>
  [...frame.querySelectorAll("*")].find((el) => el.shadowRoot)?.shadowRoot ?? frame;

const ringAt = (left: number, top: number, ring: string) => {
  const mark = document.createElement("span");
  mark.className = ring;
  mark.style.left = `${left}px`;
  mark.style.top = `${top}px`;
  document.body.append(mark);
  return mark;
};

/** The coordinates a press on the graph opens. */
const LABEL = "[data-poi-label], [data-trace-label]";
const HANDS = ["wheel", "touchmove", "pointerdown"] as const;

/**
 * Presses a point of the graph, as a student does to read its coordinates; returns a stop. `place` turns
 * the point into pixels of the graph. `presses`: 2 when its line has not been chosen, because the first
 * press only chooses the line; 0 when the point is open and only has to stay so.
 *
 * The calculator closes a label whenever its graph is drawn anew, and on a slow computer the graph is
 * still finding its size when it is pressed. So it is looked at again, and a point whose label is gone
 * is pressed once more, until the student takes the graph in hand.
 */
export function pressPoint(
  frame: HTMLElement,
  place: () => { x: number; y: number } | null,
  { reduced, ring, presses = 1 }: { reduced: boolean; ring: string; presses?: number }
): () => void {
  let mark: HTMLElement | null = null;
  let timer = 0;
  let ours = false;
  let left = presses;
  let again = 3;
  let looks = 0;
  const wait = (then: () => void, ms: number) => void (timer = window.setTimeout(then, ms));
  const target = () => {
    const graph = rootOf(frame).querySelector<HTMLElement>(".kc-graph-surface");
    const at = graph && place();
    if (!graph || !at) return null;
    const box = graph.getBoundingClientRect();
    return { graph, clientX: box.left + at.x, clientY: box.top + at.y };
  };
  const tap = () => {
    mark?.remove();
    // where the point is now: the graph may have moved while the ring was drawn
    const to = target();
    if (!to) return;
    const { graph, ...at } = to;
    ours = true;
    for (const type of ["pointerdown", "pointerup"])
      graph.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          composed: true,
          button: 0,
          pointerId: 1,
          pointerType: "touch",
          ...at,
        })
      );
    ours = false;
    if (--left > 0) wait(press, 700);
    else wait(look, 400);
  };
  const press = () => {
    const to = target();
    if (!to) return;
    if (!reduced) mark = ringAt(to.clientX, to.clientY, ring);
    wait(tap, reduced ? 0 : 900);
  };
  const look = () => {
    if (++looks > 20) return;
    if (rootOf(frame).querySelector(LABEL)) wait(look, 400);
    else if (again-- > 0) press();
  };
  const stop = () => {
    window.clearTimeout(timer);
    mark?.remove();
    for (const hand of HANDS) frame.removeEventListener(hand, theirs);
  };
  const theirs = () => {
    if (!ours) stop();
  };
  for (const hand of HANDS) frame.addEventListener(hand, theirs, { passive: true });
  wait(left > 0 ? press : look, reduced ? 60 : 700);
  return stop;
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  let list = el.parentElement;
  while (list && !/auto|scroll/.test(getComputedStyle(list).overflowY)) list = list.parentElement;
  return list;
}

/** The pane of the explanation, where a short screen has no room for all of it at once; or null. */
export function shortPane(frame: HTMLElement): HTMLElement | null {
  const pane = scrollerOf(frame);
  return pane?.closest("[data-explanation-panel]") && pane.scrollHeight > pane.clientHeight + 12
    ? pane
    : null;
}

/** Scrolls the calculator's own list, never the page around it, until this is clear of its lower edge. */
export function bringUp(el: HTMLElement, clear: number, reduced: boolean) {
  const list = scrollerOf(el);
  const under = list
    ? el.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom + clear
    : 0;
  if (under > 0) list?.scrollBy?.({ top: under, behavior: reduced ? "auto" : "smooth" });
}

const SMALLEST = 12;
/** The size at which a line that needs this much width goes into this much room; null when it fits. */
export const sizeToFit = (size: number, room: number, need: number) =>
  room > 0 && need > room + 1
    ? Math.max(SMALLEST, Math.floor((size * room * 10) / need) / 10)
    : null;

/** A line too long for its row (a phone) is written smaller, so that its end is read too. Only this
 *  walk's own row: the calculator already takes its size from this property. */
export function fitRow(frame: HTMLElement, id: string) {
  const row = rootOf(frame).querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`);
  const math = row?.querySelector<HTMLElement>(".mq-root-block");
  if (!row || !math) return;
  const size = parseFloat(getComputedStyle(math).fontSize);
  const smaller = sizeToFit(size, math.clientWidth, math.scrollWidth);
  if (smaller === null || smaller >= size) return;
  row.style.setProperty("--kc-size-math", `${smaller}px`);
  math.scrollLeft = 0;
}

/** How far the list must scroll until this row is whole in it; 0 when it is. */
function awayFrom(row: HTMLElement, list: HTMLElement): number {
  // back up, too, where the list has room again: the lines above are read with this one
  const [r, l] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
  // a row taller than the list (fractions in fractions) starts at the top of it
  const under = Math.min(r.bottom - l.bottom + 4, r.top - l.top - 2);
  const top = Math.max(under, -list.scrollTop);
  return Math.abs(top) > 1 ? top : 0;
}

/**
 * Keeps the line that is being typed, or whose slider moves, whole and in sight: again each time the
 * line or the list has changed its height, since on a slow computer a line is still growing, or waits
 * for its answer, when it should have been typed. And again when it is out of sight although the list
 * stands still: the calculator brings its own focused row (the table of a regression) into view when
 * its list is resized, and that jump ends a glide of ours. A list the student scrolls is left alone.
 * Returns a stop.
 */
export function keepRow(frame: HTMLElement, id: string, reduced: boolean): () => void {
  let seen = "";
  let stood = -1;
  let theirs = false;
  let looks = 0;
  let timer = 0;
  const scrolled = () => void (theirs = true);
  const look = () => {
    const row = rootOf(frame).querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`);
    const list = row && scrollerOf(row);
    const now = row ? `${row.offsetHeight} ${list?.clientHeight}` : "";
    const changed = now !== seen;
    if (row && changed) fitRow(frame, id);
    if (row && list) {
      const top = awayFrom(row, list);
      if (top && (changed || (!theirs && list.scrollTop === stood)))
        list.scrollBy?.({ top, behavior: reduced ? "auto" : "smooth" });
      stood = list.scrollTop;
    }
    seen = now;
    if (++looks < 24) timer = window.setTimeout(look, 250);
  };
  for (const hand of HANDS) frame.addEventListener(hand, scrolled, { passive: true });
  look();
  return () => {
    window.clearTimeout(timer);
    for (const hand of HANDS) frame.removeEventListener(hand, scrolled);
  };
}

/** Presses its way to the model named as the menu names it ("Quadratic Regression"); returns a stop. */
export function pressFit(
  frame: HTMLElement,
  model: string,
  { reduced, ring }: { reduced: boolean; ring: string }
): () => void {
  let timer = 0;
  const inside = () => rootOf(frame);
  const rings: HTMLElement[] = [];
  const pace = reduced ? 0 : 1;
  const press = (el: HTMLElement) => {
    if (!reduced) {
      const at = el.getBoundingClientRect();
      rings.push(ringAt(at.left + Math.min(at.width / 2, 60), at.top + at.height / 2, ring));
    }
    timer = window.setTimeout(() => {
      el.click();
      rings.splice(0).forEach((m) => m.remove());
      timer = window.setTimeout(next, 750 * pace);
    }, 480 * pace);
  };
  const steps: (() => HTMLElement | null | undefined)[] = [
    () => inside().querySelector<HTMLElement>('[aria-label="Add Regression"]'),
    () => inside().querySelector<HTMLElement>(".kc-tr-model button"),
    () => inside().querySelector<HTMLElement>(`[role="option"][aria-label="${CSS.escape(model)}"]`),
  ];
  let at = 0;
  let tries = 0;
  function next() {
    if (at === steps.length) {
      // the calculator's own list moves, never the page around it
      const found = inside().querySelector<HTMLElement>(".kc-regression-params");
      if (found) bringUp(found, 24, reduced);
      return;
    }
    const el = steps[at]();
    if (el) {
      at++;
      tries = 0;
      press(el);
    } else if (tries++ < 40) timer = window.setTimeout(next, 80);
  }
  next();
  return () => {
    window.clearTimeout(timer);
    rings.splice(0).forEach((m) => m.remove());
  };
}

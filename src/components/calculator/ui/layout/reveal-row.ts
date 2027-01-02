// L-14: keeps the row in hand in view, and the row after it (founder, 2027-01-01: "the next row is
// always kind of exposed to you"), so the next line is one press away however long the list is.
// The keypad region sits in flow under the list, so the list's scroll box ends at the keypad's top
// edge; closed, its Show keypad button lies over the list's foot and counts as covered.

/** How much of the list's foot the Show keypad button covers, in px. */
function coveredFoot(region: HTMLElement, list: DOMRect): number {
  const button = region.parentElement?.querySelector(".kc-show-keypad")?.getBoundingClientRect();
  if (button === undefined || button.height === 0) return 0;
  const over = button.left < list.right && button.top < list.bottom && button.bottom > list.top;
  return over ? list.bottom - button.top : 0;
}

const GLIDE_MS = 180;
const glides = new WeakMap<Element, number>();

/** Ends a gentle move where it is: the finger or the wheel has the list now. */
export function stopGlide(list: Element | null): void {
  if (list) cancelAnimationFrame(glides.get(list) ?? 0);
}

/**
 * Moves the list gently, a frame at a time. Not the browser's own smooth scroll: Safari on a phone
 * ends that one at once when the new row takes the cursor, and the next row stayed under the keypad.
 */
function glide(list: HTMLElement, top: number): void {
  const from = list.scrollTop;
  let began: number | undefined;
  const step = (now: number) => {
    began ??= now;
    const t = Math.min(1, (now - began) / GLIDE_MS);
    list.scrollTop = from + (top - from) * (1 - (1 - t) ** 3);
    if (t < 1) glides.set(list, requestAnimationFrame(step));
  };
  glides.set(list, requestAnimationFrame(step));
}

/**
 * Scrolls the list so `rowId`'s row is whole and the row after it (the empty one, after the last)
 * shows too, or as much of it as there is room for. Does nothing when both already show, or for
 * null or a missing row. A row taller than the list only comes to its nearest edge, so a cell in
 * use is never pushed out of view.
 */
export function revealRow(region: HTMLElement, rowId: string | null, smooth = false): void {
  if (rowId === null) return;
  const row = [...region.querySelectorAll<HTMLElement>("[data-row-id]")].find(
    (el) => el.dataset.rowId === rowId
  );
  const list = row?.closest<HTMLElement>(".kc-list-body");
  if (row === undefined || !list) return;
  stopGlide(list);
  const view = list.getBoundingClientRect();
  const foot = view.bottom - coveredFoot(region, view);
  const own = row.getBoundingClientRect();
  if (own.height > foot - view.top) {
    row.scrollIntoView({ block: "nearest" });
    return;
  }
  const after = row.nextElementSibling ?? list.querySelector(".kc-ghost-row");
  // The list's own gap, and 1 px as a browser scrolls by whole pixels and rows are 56.23 tall.
  const gap = after ? parseFloat(getComputedStyle(after).marginTop) || 0 : 0;
  const end = Math.max(own.bottom, after?.getBoundingClientRect().bottom ?? 0) + gap + 1;
  const by = Math.min(Math.max(0, end - foot), own.top - view.top);
  if (Math.abs(by) < 1) return;
  const top = list.scrollTop + by;
  if (smooth) glide(list, top);
  else list.scrollTop = top;
}

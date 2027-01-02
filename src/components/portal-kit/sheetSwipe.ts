// When a finger on a sheet means "close it" (SheetPhone.tsx).

/** Under this speed, in pixels a millisecond, only how far it was pulled counts. */
const FLICK = 0.5;

/** A pull that began on words scrolled partway scrolls them back first; a slider, a field and anything that
 *  slides by itself keep their own finger (`data-own-drag`). */
export function swipeStarts(on: Element, sheet: Element): boolean {
  if (
    on.closest(
      'input, textarea, select, [role="slider"], [contenteditable="true"], [data-own-drag]'
    )
  )
    return false;
  for (let el: Element | null = on; el; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
    if (el === sheet) break;
  }
  return true;
}

/** Pulled a third of its height, or flicked down. */
export function shouldClose(pulled: number, ms: number, height: number): boolean {
  if (pulled <= 0) return false;
  return pulled > Math.min(height / 3, 200) || (pulled > 24 && pulled / Math.max(ms, 1) > FLICK);
}

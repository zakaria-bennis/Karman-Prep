// ============================================================
// table-fit: a table a little too wide for its pane is drawn a little smaller, so every
// column shows (founder, 2026-12-20: "wide tables are cut off"). On a tablet or laptop the text
// starts at 18px and stays near 13px or more; on a phone it starts at 16px and stops at 14px. A
// table too wide even at the smallest step keeps its full size and swipes (TableView's swipe line).
// ============================================================

/** Each step's text size (a share of the full size) and side padding (px), largest first. */
export const TABLE_STEPS = [
  { text: 1, pad: 16 },
  { text: 1, pad: 10 },
  { text: 0.94, pad: 9 },
  { text: 0.89, pad: 8 },
  { text: 0.83, pad: 7 },
  { text: 0.78, pad: 6 },
  { text: 0.72, pad: 5 },
] as const;

/** A phone gives up side padding first, and then very little of its text. */
export const PHONE_STEPS = [
  { text: 1, pad: 10 },
  { text: 1, pad: 7 },
  { text: 0.94, pad: 6 },
  { text: 0.875, pad: 5 },
] as const;

/** Tailwind's `md`: where the cells' text grows to 18px, so there is room to give back. */
const ROOMY = "(min-width: 768px)";

function setStep(table: HTMLElement, step: { text: number; pad: number }) {
  table.style.setProperty("--table-text", String(step.text));
  table.style.setProperty("--table-pad", `${step.pad}px`);
}

/** The width of each frame and of its table when it was last fitted. */
const fitted = new WeakMap<HTMLElement, { frame: number; table: number }>();

/** Draws `table` at the largest step that fits `frame`; at full size when none does. Trying the steps stops a
 *  slide that is under way, so a table that only gave its names some room (`data-room`, in px, lit-places.ts)
 *  is left as it is. */
export function fitTable(frame: HTMLElement, table: HTMLElement) {
  const now = () => ({
    frame: frame.clientWidth,
    table: frame.scrollWidth - Number(table.dataset.room ?? 0),
  });
  const [was, is] = [fitted.get(frame), now()];
  if (was && was.frame === is.frame && Math.abs(was.table - is.table) <= 1) return;
  chooseStep(frame, table);
  fitted.set(frame, now());
}

function chooseStep(frame: HTMLElement, table: HTMLElement) {
  const fits = () => frame.scrollWidth <= frame.clientWidth + 1;
  setStep(table, TABLE_STEPS[0]);
  if (fits() || !window.matchMedia) return;
  const roomy = window.matchMedia(ROOMY).matches;
  for (const step of roomy ? TABLE_STEPS.slice(1) : PHONE_STEPS) {
    setStep(table, step);
    if (fits()) return;
  }
  setStep(table, TABLE_STEPS[0]);
}

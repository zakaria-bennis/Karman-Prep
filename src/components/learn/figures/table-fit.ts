// ============================================================
// table-fit: a table a little too wide for its pane is drawn a little smaller, so every
// column shows (founder, 2026-12-20: "wide tables are cut off"). Only on a tablet or laptop,
// where the text starts at 18px and stays near 13px or more. A phone keeps its text size and
// swipes instead (TableView's swipe line); so does a table too wide even at the smallest step.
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

/** Tailwind's `md`: where the cells' text grows to 18px, so there is room to give back. */
const ROOMY = "(min-width: 768px)";

function setStep(table: HTMLElement, step: (typeof TABLE_STEPS)[number]) {
  table.style.setProperty("--table-text", String(step.text));
  table.style.setProperty("--table-pad", `${step.pad}px`);
}

/** Draws `table` at the largest step that fits `frame`; at full size when none does. */
export function fitTable(frame: HTMLElement, table: HTMLElement) {
  const fits = () => frame.scrollWidth <= frame.clientWidth + 1;
  setStep(table, TABLE_STEPS[0]);
  if (fits() || !window.matchMedia?.(ROOMY).matches) return;
  for (const step of TABLE_STEPS.slice(1)) {
    setStep(table, step);
    if (fits()) return;
  }
  setStep(table, TABLE_STEPS[0]);
}

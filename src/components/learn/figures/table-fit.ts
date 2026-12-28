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

/** Less than one line of a table's text (px). */
const LINE = 12;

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
  // fitted anew, the names of the rows give that room back: held on to, it would keep the table too wide
  if (table.dataset.room !== undefined) {
    table.querySelector<HTMLElement>("tbody tr > :first-child")?.style.removeProperty("min-width");
    delete table.dataset.room;
  }
  // the last heading gives up the room beside the calculator's button where it stands below the button
  // anyway: that room left the names of the rows one word to a line
  const heading = table.querySelector<HTMLElement>("[data-table-corner-heading]");
  table.style.removeProperty("--table-corner-top");
  if (heading) table.style.setProperty("--table-corner", "var(--table-pad,1rem)");
  chooseStep(frame, table, () => !heading || belowButton(heading));
  if (heading && !belowButton(heading)) {
    table.style.removeProperty("--table-corner");
    chooseStep(frame, table);
    if (frame.scrollWidth > frame.clientWidth + 1) {
      // too wide with that room: the button gets its room above the headings instead, which often lets
      // every column show, and in a table that still swipes no heading passes under the button
      table.style.setProperty("--table-corner", "var(--table-pad,1rem)");
      table.style.setProperty("--table-corner-top", `${BUTTON_CORNER}px`);
      chooseStep(frame, table);
    }
  }
  fitted.set(frame, now());
}

/** The height (px) of the corner that the calculator's table button takes. */
const BUTTON_CORNER = 40;

/** Whether the words of the last heading stand below the calculator's table button. */
function belowButton(heading: HTMLElement) {
  const words = heading.firstElementChild?.getBoundingClientRect();
  return !!words && words.top - heading.getBoundingClientRect().top >= BUTTON_CORNER;
}

function chooseStep(frame: HTMLElement, table: HTMLElement, clear = () => true) {
  const fits = () => frame.scrollWidth <= frame.clientWidth + 1;
  const roomy = !!window.matchMedia?.(ROOMY).matches;
  const steps = roomy || !window.matchMedia ? TABLE_STEPS : [TABLE_STEPS[0], ...PHONE_STEPS];
  for (const [i, step] of steps.entries()) {
    setStep(table, step);
    if (fits()) return trimSides(table, steps.slice(i), clear);
    if (!window.matchMedia) return;
  }
  setStep(table, TABLE_STEPS[0]);
}

/** Narrower sides at the same size of text, where they spare the table a line of words. */
function trimSides(
  table: HTMLElement,
  [first, ...rest]: readonly { text: number; pad: number }[],
  clear: () => boolean
) {
  let [best, height] = [first, table.offsetHeight];
  for (const step of rest) {
    if (step.text !== first.text) break;
    setStep(table, step);
    if (table.offsetHeight < height - LINE && clear()) [best, height] = [step, table.offsetHeight];
  }
  setStep(table, best);
}

// ============================================================
// table-fit: a table a little too wide for its pane is drawn a little smaller, so every
// column shows (founder, 2026-12-20: "wide tables are cut off"). On a tablet or laptop the text
// starts at 18px and stays near 13px or more; on a phone it starts at 16px and stops at 14px. A
// table too wide even at the smallest step keeps its full size and swipes (TableView's swipe line).
// Beside an explanation, which speaks of its columns, a table goes further before it swipes: a little of
// the room beside it, narrower cells, and on a phone the 13px a laptop's table may have.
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

/** The steps after those, beside an explanation: nothing smaller than 13px. */
export const CLOSE_STEPS = [
  { text: 0.72, pad: 4 },
  { text: 0.72, pad: 3 },
] as const;
export const PHONE_CLOSE_STEPS = [
  { text: 0.875, pad: 4 },
  { text: 0.8125, pad: 4 },
  { text: 0.8125, pad: 3 },
] as const;

/** A table that swipes all the same beside an explanation: 14px, so more of its columns stand side by side. */
const CLOSE_SWIPE = { text: 0.78, pad: 6 };
const PHONE_CLOSE_SWIPE = { text: 0.875, pad: 5 };

type Step = { text: number; pad: number };

/** Less than one line of a table's text (px). */
const LINE = 12;

/** Tailwind's `md`: where the cells' text grows to 18px, so there is room to give back. */
const ROOMY = "(min-width: 768px)";

function setStep(table: HTMLElement, step: Step) {
  table.style.setProperty("--table-text", String(step.text));
  table.style.setProperty("--table-pad", `${step.pad}px`);
}

/** The widths a table was last fitted to: its frame's, its own, and those of the room it stands in. */
const fitted = new WeakMap<
  HTMLElement,
  { frame: number; table: number; room: number; explained: boolean }
>();

/** Draws `table` at the largest step that fits `frame`; at full size when none does. Trying the steps stops a
 *  slide that is under way, so a table that only gave its names some room (`data-room`, in px, lit-places.ts)
 *  is left as it is. `explained`: an explanation speaks of the table, so more is given up for its columns.
 *  `holdTitle` holds the title to the room there is, which changes as the box takes in side room or gives it back. */
export function fitTable(
  frame: HTMLElement,
  table: HTMLElement,
  explained = false,
  holdTitle?: () => void
) {
  const box = table.closest<HTMLElement>("[data-ink-figure]");
  const now = () => ({
    frame: frame.clientWidth,
    table: frame.scrollWidth - Number(table.dataset.room ?? 0),
    room: box?.clientWidth ?? 0,
    explained,
  });
  const [was, is] = [fitted.get(frame), now()];
  if (
    was &&
    was.frame === is.frame &&
    was.room === is.room &&
    was.explained === explained &&
    Math.abs(was.table - is.table) <= 1
  )
    return;
  // fitted anew, the names of the rows give that room back: held on to, it would keep the table too wide
  if (table.dataset.room !== undefined) {
    table.querySelector<HTMLElement>("tbody tr > :first-child")?.style.removeProperty("min-width");
    delete table.dataset.room;
  }
  const alone = box?.querySelectorAll("table").length === 1;
  if (alone && box.dataset.tableWide !== undefined) {
    delete box.dataset.tableWide;
    holdTitle?.();
  }
  chooseCorner(frame, table, []);
  if (explained && !fits(frame)) {
    // the box takes in some of the pane's own side room (pane.module.css), unless a second table shares it
    if (alone) {
      box.dataset.tableWide = "";
      holdTitle?.();
    }
    chooseCorner(frame, table, roomy() ? CLOSE_STEPS : PHONE_CLOSE_STEPS);
    if (!fits(frame)) setStep(table, roomy() ? CLOSE_SWIPE : PHONE_CLOSE_SWIPE);
  }
  fitted.set(frame, now());
}

/** Has a table that took in side room fitted anew though no width has changed. False for any other table. */
export const unfitWide = (frame: HTMLElement) =>
  !!frame.closest("[data-table-wide]") && fitted.delete(frame);

const fits = (frame: HTMLElement) => frame.scrollWidth <= frame.clientWidth + 1;
const roomy = () => !!window.matchMedia?.(ROOMY).matches;

/** The largest step that fits, and where the calculator's table button gets its room. */
function chooseCorner(frame: HTMLElement, table: HTMLElement, more: readonly Step[]) {
  // the last heading gives up the room beside the calculator's button where it stands below the button
  // anyway: that room left the names of the rows one word to a line
  const heading = table.querySelector<HTMLElement>("[data-table-corner-heading]");
  table.style.removeProperty("--table-corner-top");
  if (heading) table.style.setProperty("--table-corner", "var(--table-pad,1rem)");
  chooseStep(frame, table, more, () => !heading || belowButton(heading));
  if (heading && !belowButton(heading)) {
    table.style.removeProperty("--table-corner");
    chooseStep(frame, table, more);
    if (!fits(frame)) {
      // too wide with that room: the button gets its room above the headings instead, which often lets
      // every column show, and in a table that still swipes no heading passes under the button
      table.style.setProperty("--table-corner", "var(--table-pad,1rem)");
      table.style.setProperty("--table-corner-top", `${BUTTON_CORNER}px`);
      chooseStep(frame, table, more);
    }
  }
}

/** The height (px) of the corner that the calculator's table button takes. */
const BUTTON_CORNER = 40;

/** Whether the words of the last heading stand below the calculator's table button. */
function belowButton(heading: HTMLElement) {
  const words = heading.firstElementChild?.getBoundingClientRect();
  return !!words && words.top - heading.getBoundingClientRect().top >= BUTTON_CORNER;
}

function chooseStep(
  frame: HTMLElement,
  table: HTMLElement,
  more: readonly Step[],
  clear = () => true
) {
  const usual = roomy() || !window.matchMedia ? TABLE_STEPS : [TABLE_STEPS[0], ...PHONE_STEPS];
  const steps: readonly Step[] = [...usual, ...more];
  for (const [i, step] of steps.entries()) {
    setStep(table, step);
    if (fits(frame)) return trimSides(table, steps.slice(i), clear);
    if (!window.matchMedia) return;
  }
  setStep(table, TABLE_STEPS[0]);
}

/** Narrower sides at the same size of text, where they spare the table a line of words. */
function trimSides(table: HTMLElement, [first, ...rest]: readonly Step[], clear: () => boolean) {
  let [best, height] = [first, table.offsetHeight];
  for (const step of rest) {
    if (step.text !== first.text) break;
    setStep(table, step);
    if (table.offsetHeight < height - LINE && clear()) [best, height] = [step, table.offsetHeight];
  }
  setStep(table, best);
}

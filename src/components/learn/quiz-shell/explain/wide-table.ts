// A question's table that is too wide for the page, beside its explanation: it slides to the numbers a step is
// about, and holds one of them beside the names of the rows where the others stand too far from it.
import { saysValue, viewOf } from "./lit-places";

/** How the question's tables are fitted now (figures/table-fit.ts): the width in sight, the size of the text, the
 *  room given to the names of the rows (slideTo). A swipe does not change it. */
export const fitOf = (pane: HTMLElement): string =>
  [...pane.querySelectorAll<HTMLElement>('[data-ink-figure] [role="region"]')]
    .map((frame) => {
      const table = frame.querySelector("table");
      return `${frame.clientWidth} ${table?.style.cssText} ${table?.dataset.room}`;
    })
    .join();

/** The headings of the question's table that a step says in so many words, but for that of the names of the rows,
 *  which stay in sight. */
export function headingsSaid(pane: HTMLElement, say: string): Element[] {
  return [
    ...pane.querySelectorAll<HTMLTableCellElement>('[data-ink-figure] thead th[scope="col"]'),
  ].filter((th) => {
    const name = (th.textContent ?? "").trim();
    return th.cellIndex > 0 && name.length > 2 && saysValue(say, name);
  });
}

type Column = { at: number; left: number; right: number };

const columnsOf = (cell: Element): Column[] =>
  [...(cell.parentElement?.children ?? [])].map((c, at) => {
    const { left, right } = c.getBoundingClientRect();
    return { at, left, right };
  });

/** As many of the columns a step needs as there is room for, the first needed first: the last of them that stand
 *  together, and those before them, to be held beside the names of the rows. Null where that shows no more of
 *  them, or leaves too little room to swipe the other columns through. */
function farApart(columns: Column[], needed: readonly number[], seen: number, room: number) {
  const wide = (c: Column) => c.right - c.left;
  const chosen: Column[] = [];
  let left = room - wide(columns[0]);
  for (const at of new Set(needed)) {
    if (wide(columns[at]) > left + 1) continue;
    chosen.push(columns[at]);
    left -= wide(columns[at]);
  }
  if (chosen.length <= seen) return null;
  chosen.sort((a, b) => a.at - b.at);
  let start = chosen.length - 1;
  while (start > 0 && chosen[start - 1].at === chosen[start].at - 1) start--;
  const run = chosen.splice(start);
  const free = room - [columns[0], ...chosen].reduce((sum, c) => sum + wide(c), 0);
  if (chosen.length && Math.max(...columns.slice(1).map(wide)) > free + 1) return null;
  return { held: chosen, from: run[0].left, to: run[run.length - 1].right };
}

/** Holds columns beside the names of the rows, which are `names` px wide. */
function hold(table: Element, held: readonly Column[], names: number) {
  let left = names;
  for (const { at, left: from, right } of held) {
    for (const row of table.querySelectorAll("thead tr, tbody tr")) {
      const cell = row.children[at] as HTMLElement;
      cell.dataset.held = "";
      cell.style.left = `${left}px`;
    }
    left += right - from;
  }
}

/** Lets go of the columns an earlier step held. */
export function letGo(pane: HTMLElement) {
  for (const cell of pane.querySelectorAll<HTMLElement>("[data-ink-figure] [data-held]")) {
    delete cell.dataset.held;
    cell.style.left = "";
  }
}

/** Slides a wide table sideways until the cells a step talks about are in sight: the first of them always,
 *  the others as far as there is room, side by side or held beside the names of the rows. */
export function slideTo(cells: readonly Element[], smooth: boolean) {
  const cell = cells.find(viewOf);
  const table = cell?.closest("table");
  const names = table?.querySelector<HTMLElement>("tbody tr > :first-child");
  // the room an earlier step gave to the names of the rows (below)
  names?.style.removeProperty("min-width");
  delete table?.dataset.room;
  const view = cell && viewOf(cell);
  if (!view) return;
  let [from, to] = [Infinity, -Infinity];
  const needed = cells.filter((other) => viewOf(other)?.frame === view.frame);
  for (const other of needed) {
    const c = other.getBoundingClientRect();
    const [left, right] = [Math.min(from, c.left), Math.max(to, c.right)];
    if (from === Infinity || right - left <= view.right - view.left) [from, to] = [left, right];
  }
  const columns = columnsOf(cell);
  const place = (c: Element) => [...(c.parentElement?.children ?? [])].indexOf(c);
  const inSight = columns.slice(1).filter((c) => c.left >= from - 1 && c.right <= to + 1);
  const places = needed.map(place);
  // a heading over several columns has no one column to hold
  const simple = !table?.querySelector("thead [colspan], tbody [colspan]");
  const far =
    simple && table
      ? farApart(
          columns,
          places,
          inSight.filter((c) => places.includes(c.at)).length,
          view.right - columns[0].left
        )
      : null;
  const names0 = columns[0].right - columns[0].left;
  if (far && table) {
    hold(table, far.held, names0);
    [from, to] = [far.from, far.to];
    view.left = columns[0].right + far.held.reduce((sum, c) => sum + c.right - c.left, 0);
  }
  let by = to > view.right ? to - view.right : from < view.left ? from - view.left : 0;
  // it stops at the edge of a column, never with half of one beside the names of the rows
  if (by >= 0) {
    const edge = columns
      .filter((c) => !far?.held.includes(c))
      .map((c) => c.left - view.left)
      .find((left) => left >= by - 1);
    if (edge !== undefined && edge <= from - view.left + 1) {
      by = edge;
      // at its end a table stops wherever its last column does, and "58,346" would read as "346": the names
      // take the room that is missing
      const { scrollWidth, clientWidth, scrollLeft } = view.frame;
      const missing = by - (scrollWidth - clientWidth - scrollLeft);
      if (table && names && missing > 0) {
        names.style.minWidth = `${names.getBoundingClientRect().width + missing}px`;
        table.dataset.room = String(missing);
        if (far) hold(table, far.held, names0 + missing);
      }
    }
  }
  if (Math.abs(by) > 1) view.frame.scrollBy?.({ left: by, behavior: smooth ? "smooth" : "auto" });
}

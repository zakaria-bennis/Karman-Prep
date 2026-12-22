// Where an explanation's words and numbers are on screen: the quote's own letters in the passage, the
// table's cells, the graph's bars. Read from the page as it is drawn, so the question's own DOM is never
// changed (as the highlighter does, AnnotationLayer.tsx).
import { figureValues, findValue } from "@/lib/explanations/figure-values";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import { findQuote } from "@/lib/explanations/quotes";
import type { LitValue, LitWords } from "@/lib/explanations/view";

export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
  /** A cell in the table's corner takes the corner's own curve. */
  borderRadius?: string;
  /** A bar covers what is painted behind it, so its light is laid over it. */
  over?: boolean;
};

/** Read in this order, so words the question repeats are lit in the passage. */
const BLOCKS = ["passage", "passage-a", "passage-b", "lead", "stem"];

/** Text a reader sees: not a screen reader's, and not typeset math's hidden copy. */
function textNodes(block: Element): Text[] {
  const walker = block.ownerDocument.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(".katex-mathml, .sr-only, [class*='srOnly']")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const out: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

/** The quote's letters in one block of text, or null when they are not there. */
function rangesIn(block: Element, quote: string): Range[] | null {
  const nodes = textNodes(block);
  const spans = findQuote(nodes.map((n) => n.data).join(""), quote);
  if (!spans) return null;
  const at = (offset: number, end: boolean): [Text, number] | null => {
    let left = offset;
    for (const n of nodes) {
      if (left < n.length || (end && left === n.length)) return [n, left];
      left -= n.length;
    }
    return null;
  };
  return spans.flatMap((s) => {
    const from = at(s.start, false);
    const to = at(s.end, true);
    if (!from || !to) return [];
    const range = block.ownerDocument.createRange();
    range.setStart(...from);
    range.setEnd(...to);
    return [range];
  });
}

function boxesOf(pane: HTMLElement, rects: Iterable<DOMRect>): Box[] {
  const o = pane.getBoundingClientRect();
  const lines: Box[] = [];
  for (const r of rects) {
    if (r.width < 1) continue;
    const box = { left: r.left - o.left, top: r.top - o.top, width: r.width, height: r.height };
    // the pieces of one line (a word set apart, a piece of math) are lit as one stroke
    const line = lines.find(
      (l) => Math.abs(l.top - box.top) < 4 && box.left - l.left - l.width < 6
    );
    if (line) line.width = Math.max(line.left + line.width, box.left + box.width) - line.left;
    else lines.push(box);
  }
  return lines;
}

/** The lines a quote covers in this pane; none when it is in the other one. */
export function wordBoxes(pane: HTMLElement, { quote, answer }: LitWords, correct: string): Box[] {
  const blocks = answer
    ? [pane.querySelector(`[data-ink-choice="${CSS.escape(correct)}"] [data-choice-words]`)]
    : BLOCKS.map((b) => pane.querySelector(`[data-ink-block="${b}"]`));
  for (const block of blocks) {
    const ranges = block && rangesIn(block, quote);
    if (ranges?.length)
      return boxesOf(
        pane,
        // a page drawn without layout (a test's) has no places to light
        ranges.flatMap((r) => [...(r.getClientRects?.() ?? [])])
      );
  }
  return [];
}

/** The cell or the bar a number stands in. */
export function valueBoxes(pane: HTMLElement, q: ExplainedQuestion, value: LitValue): Box[] {
  const figure = pane.querySelector("[data-ink-figure]");
  const at = figure && findValue(figureValues(q), value);
  if (!figure || !at) return [];
  if (at.bar) {
    const bar = figure.querySelectorAll(
      `rect[data-part="${CSS.escape(at.bar.series)}"]:not([data-underlay])`
    )[at.bar.index];
    return bar
      ? boxesOf(pane, [bar.getBoundingClientRect()]).map((b) => ({ ...b, over: true }))
      : [];
  }
  if (!at.cell) return [];
  const table = figure.querySelectorAll("table")[at.cell.table];
  const rows = table?.querySelectorAll("tbody tr");
  const cell = rows?.[at.cell.row]?.children[at.cell.column];
  if (!cell) return [];
  const [box] = boxesOf(pane, [cell.getBoundingClientRect()]);
  return box ? [{ ...box, borderRadius: cornerOf(cell, table) }] : [];
}

/** The curve of the table's corner this cell sits in, so its light never pokes past the frame. */
function cornerOf(cell: Element, table: Element): string {
  let frame: Element | null = table;
  while (frame && !parseFloat(getComputedStyle(frame).borderTopLeftRadius))
    frame = frame.matches("[data-ink-figure]") ? null : frame.parentElement;
  if (!frame) return "0px";
  const curve = getComputedStyle(frame).borderTopLeftRadius;
  const f = frame.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  const near = (a: number, b: number) => Math.abs(a - b) < 3;
  const at = (x: boolean, y: boolean) => (x && y ? curve : "0px");
  const [left, right] = [near(c.left, f.left), near(c.right, f.right)];
  const [top, bottom] = [near(c.top, f.top), near(c.bottom, f.bottom)];
  return [at(left, top), at(right, top), at(right, bottom), at(left, bottom)].join(" ");
}

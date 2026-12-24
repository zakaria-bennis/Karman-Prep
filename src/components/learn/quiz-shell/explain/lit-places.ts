// Where an explanation's words and numbers are on screen: the quote's own letters in the passage, the
// table's cells, the graph's bars. Read from the page as it is drawn, so the question's own DOM is never
// changed (as the highlighter does, AnnotationLayer.tsx).
import { figureValues, findValue } from "@/lib/explanations/figure-values";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import { findQuote } from "@/lib/explanations/quotes";
import type { Part } from "@/lib/explanations/guide";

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

function boxesOf(pane: Element, rects: Iterable<DOMRect>): Box[] {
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

type Words = Extract<Part, { words: string }>;
type Value = Extract<Part, { row: string }>;

/** Where a part's words are looked for, first to last. A page that prints a question as one text (the
 *  Mistake Log) has only the first. */
const blocksOf = (where: Words["in"]): string[] => {
  if (/^[A-D]$/.test(where)) return [`[data-ink-choice="${where}"] [data-choice-words]`];
  const first = { text: BLOCKS, text1: ["passage-a"], text2: ["passage-b"], question: ["stem"] }[
    where as "text"
  ];
  return [...first, "passage"].map((b) => `[data-ink-block="${b}"]`);
};

/** The letters a part covers in this pane; none when it is in the other one. */
export function rangesOf(pane: HTMLElement, part: Words): Range[] {
  for (const selector of blocksOf(part.in)) {
    const block = pane.querySelector(selector);
    const ranges = block && rangesIn(block, part.words);
    if (ranges?.length) return ranges;
  }
  return [];
}

/** The lines those letters take up, measured from `from`. */
export const linesOf = (from: Element, ranges: readonly Range[]): Box[] =>
  boxesOf(
    from,
    ranges.flatMap((r) => [...r.getClientRects()])
  );

/** The cell or the bar a number stands in. */
export function valueBoxes(pane: HTMLElement, q: ExplainedQuestion, value: Value): Box[] {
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

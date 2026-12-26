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

/** What is among the words without being seen: a screen reader's notes, typeset math's second copy, and
 *  the button that sends an equation to the calculator. */
const UNSEEN = ".katex-mathml, .sr-only, [class*='srOnly'], [data-transfer-control]";

/** Text a reader sees. */
function textNodes(block: Element): Text[] {
  const walker = block.ownerDocument.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(UNSEEN) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const out: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

/** What holds the line a piece of text stands on: the first thing around it that is not inline. */
function lineOf(text: Text): Element | null {
  let el = text.parentElement?.closest(".katex") ?? text.parentElement;
  while (el && getComputedStyle(el).display.startsWith("inline")) el = el.parentElement;
  return el;
}

/** The quote's letters in one block of text, or null when they are not there. `marked` takes in the mark the
 *  quote ends on ("controversial."), where that mark is what a choice gets wrong. */
export function rangesIn(block: Element, quote: string, marked = false): Range[] | null {
  // an equation or a paragraph is apart from the words after it: "= 169" and "Which", not "169Which"
  let text = "";
  let line: Element | null | undefined;
  const nodes = textNodes(block).map((n) => {
    const own = lineOf(n);
    if (line !== undefined && own !== line) text += "\n";
    line = own;
    const from = text.length;
    text += n.data;
    return { n, from };
  });
  const found = findQuote(text, quote);
  if (!found) return null;
  const mark = marked ? /[.,;:](?=["”]?\s*$)/.exec(quote)?.[0] : undefined;
  const end = found[found.length - 1];
  if (mark && text[end.end] === mark) end.end += 1;
  // pieces with only a space or the passage's own dots between them are one light
  const spans = found.reduce<typeof found>((all, s) => {
    const last = all[all.length - 1];
    if (last && /^[\s.\u2026]*$/.test(text.slice(last.end, s.start))) last.end = s.end;
    else all.push({ ...s });
    return all;
  }, []);
  const at = (offset: number, end: boolean): [Text, number] | null => {
    for (const { n, from } of nodes) {
      const left = offset - from;
      if (left >= 0 && (left < n.length || (end && left === n.length))) return [n, left];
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
    // the pieces of one line (a word set apart, a piece of math, which is lower) are lit as one stroke
    const line = lines.find((l) => sameLine(l, box) && box.left - l.left - l.width < 9);
    if (line) {
      const right = Math.max(line.left + line.width, box.left + box.width);
      const foot = Math.max(line.top + line.height, box.top + box.height);
      line.left = Math.min(line.left, box.left);
      line.top = Math.min(line.top, box.top);
      line.width = right - line.left;
      line.height = foot - line.top;
    } else lines.push(box);
  }
  return lines;
}

/** Two boxes that share more than half of the lower one's height. */
const sameLine = (a: Box, b: Box) =>
  Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) >
  Math.min(a.height, b.height) / 2;

/** The range in pieces, without what stands in it unseen: a hidden note has a size of its own, which
 *  would stretch the light far past the words. */
function seenIn(range: Range): Range[] {
  const root = range.commonAncestorContainer;
  if (!(root instanceof Element)) return [range];
  const out: Range[] = [];
  let rest = range.cloneRange();
  for (const el of root.querySelectorAll(UNSEEN)) {
    if (el.parentElement?.closest(UNSEEN) || !rest.intersectsNode(el)) continue;
    const before = rest.cloneRange();
    before.setEndBefore(el);
    out.push(before);
    rest = rest.cloneRange();
    rest.setStartAfter(el);
  }
  return [...out, rest];
}

/** With the marks that open and close the words, also where a title in italics ends just before the period:
 *  what fades takes its punctuation with it. */
export function withMarks(range: Range): Range {
  const block = range.startContainer.parentElement?.closest("[data-ink-block], [data-ink-choice]");
  if (!block) return range;
  const nodes = textNodes(block);
  const longer = range.cloneRange();
  let k = nodes.indexOf(range.endContainer as Text);
  for (let end = range.endOffset; k >= 0 && k < nodes.length; k++, end = 0) {
    const more = /^(?:[.,:;?!”")\]]|[’'](?!\p{L}))*/u.exec(nodes[k].data.slice(end))![0].length;
    if (more) longer.setEnd(nodes[k], end + more);
    if (end + more < nodes[k].length) break;
  }
  const first = range.startContainer as Text;
  const open = /[“‘"'([]*$/.exec(first.data?.slice(0, range.startOffset) ?? "")![0].length;
  if (open) longer.setStart(first, range.startOffset - open);
  return longer;
}

/** Words that run over two lines, one at a time: the space a line ends on is not lit or crossed out. */
function wordByWord(range: Range): Range[] {
  const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
  const root = range.commonAncestorContainer;
  const block = root instanceof Element ? root : root.parentElement;
  if (tops.size < 2 || !block) return [range];
  return textNodes(block).flatMap((n) => {
    if (!range.intersectsNode(n)) return [];
    const from = n === range.startContainer ? range.startOffset : 0;
    const to = n === range.endContainer ? range.endOffset : n.length;
    return [...n.data.slice(from, to).matchAll(/\S+/g)].map((m) => {
      const word = block.ownerDocument.createRange();
      word.setStart(n, from + m.index);
      word.setEnd(n, from + m.index + m[0].length);
      return word;
    });
  });
}

type Words = Extract<Part, { words: string }>;
type Value = Extract<Part, { row: string }>;

/** Where a part's words are looked for, first to last. A page that prints a question as one text (the
 *  Mistake Log) has only the first. */
const blocksOf = (where: Words["in"]): string[] => {
  if (/^[A-D]$/.test(where)) return [`[data-ink-choice="${where}"] [data-choice-words]`];
  // on a phone the notes and the question are one block, and the goal's words may stand in both
  const asked = where === "question" ? ['[data-ink-block="stem"] h2'] : [];
  const first = { text: BLOCKS, text1: ["passage-a"], text2: ["passage-b"], question: ["stem"] }[
    where as "text"
  ];
  return [...asked, ...[...first, "passage"].map((b) => `[data-ink-block="${b}"]`)];
};

/** The letters a part covers in this pane; none when it is in the other one. `marks`: the choices test
 *  punctuation, so a light in a choice takes in its last mark. */
export function rangesOf(pane: HTMLElement, part: Words, marks = false): Range[] {
  for (const selector of blocksOf(part.in)) {
    const block = pane.querySelector(selector);
    const ranges = block && rangesIn(block, part.words, marks && /^[A-D]$/.test(part.in));
    if (ranges?.length) return ranges;
    // the passage stands in the other pane and has the words: the same words here are not the ones meant
    const other = block ? null : pane.closest("[data-quiz-shell]")?.querySelector(selector);
    if (other && rangesIn(other, part.words)) return [];
  }
  return [];
}

/** The lines those letters take up, measured from `from`. */
export const linesOf = (from: Element, ranges: readonly Range[]): Box[] =>
  boxesOf(
    from,
    ranges
      .flatMap(seenIn)
      .flatMap(wordByWord)
      .flatMap((r) => [...r.getClientRects()])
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
  const cell = cellOf(pane, q, value);
  if (!cell) return [];
  const c = cell.getBoundingClientRect();
  const view = viewOf(cell);
  const left = Math.max(c.left, view?.left ?? c.left);
  const right = Math.min(c.right, view?.right ?? c.right);
  if (right - left < 1) return [];
  const [box] = boxesOf(pane, [new DOMRect(left, c.top, right - left, c.height)]);
  return box ? [{ ...box, borderRadius: cornerOf(cell, cell.closest("table")!) }] : [];
}

/** The square in the graph's legend that stands for the bars this number is one of, and whose bars they are. A lit
 *  bar changes its color, so its square has to change with it. */
export function swatchOf(
  pane: HTMLElement,
  q: ExplainedQuestion,
  value: Value
): { series: string; box: Box } | null {
  const figure = pane.querySelector("[data-ink-figure]");
  const series = figure && findValue(figureValues(q), value)?.bar?.series;
  if (!figure || !series) return null;
  const drawn = [...figure.querySelectorAll("rect[data-part]:not([data-underlay])")];
  const squares = drawn.filter((r) => r.getAttribute("data-part") === "legend");
  const all = [...new Set(drawn.map((r) => r.getAttribute("data-part")))].filter(
    (id) => id !== "legend"
  );
  const square = all.length === squares.length ? squares[all.indexOf(series)] : undefined;
  const [box] = square ? boxesOf(pane, [square.getBoundingClientRect()]) : [];
  return box ? { series, box } : null;
}

/** The cell of the question's table a number stands in. */
export function cellOf(pane: HTMLElement, q: ExplainedQuestion, value: Value): Element | null {
  const figure = pane.querySelector("[data-ink-figure]");
  const at = figure && findValue(figureValues(q), value)?.cell;
  if (!figure || !at) return null;
  const rows = figure.querySelectorAll("table")[at.table]?.querySelectorAll("tbody tr");
  return rows?.[at.row]?.children[at.column] ?? null;
}

/** What is in sight of a table too wide for the page, which is swiped in a frame of its own: from its pinned
 *  first column to the frame's edge. Null for a table that shows whole, and for the pinned column. */
export function viewOf(cell: Element): { frame: HTMLElement; left: number; right: number } | null {
  const frame = cell.closest<HTMLElement>('[role="region"]');
  const pinned = cell.parentElement?.firstElementChild;
  if (!frame || !pinned || pinned === cell || frame.scrollWidth <= frame.clientWidth + 1)
    return null;
  return {
    frame,
    left: pinned.getBoundingClientRect().right,
    right: frame.getBoundingClientRect().right,
  };
}

/** Whether a step says this number of the table: "1,670" and "{1:\\(1670\\)}" are the same one, 5 and 50 are not. */
export function saysValue(say: string, value: string): boolean {
  const plain = (s: string) =>
    s
      .replace(/\{\w+:/g, " ")
      .replace(/\\[()]|[\\${}%,]/g, "")
      .replace(/[\u2212\u2013]/g, "-")
      .trim()
      .toLowerCase();
  const [all, one] = [plain(say), plain(value)];
  if (!one) return false;
  for (let i = all.indexOf(one); i >= 0; i = all.indexOf(one, i + 1)) {
    const [before, after] = [all.slice(0, i), all.slice(i + one.length)];
    if (!/[\p{L}\p{N}]$|\d\.$/u.test(before) && !/^(?:[\p{L}\p{N}]|\.\d)/u.test(after)) return true;
  }
  return false;
}

/** Slides a wide table sideways until the cells a step talks about are in sight: the first of them always,
 *  the others as far as there is room. */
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
  for (const other of cells) {
    if (viewOf(other)?.frame !== view.frame) continue;
    const c = other.getBoundingClientRect();
    const [left, right] = [Math.min(from, c.left), Math.max(to, c.right)];
    if (from === Infinity || right - left <= view.right - view.left) [from, to] = [left, right];
  }
  let by = to > view.right ? to - view.right : from < view.left ? from - view.left : 0;
  // it stops at the edge of a column, never with half of one beside the names of the rows
  if (by >= 0) {
    const row = [...(cell.parentElement?.children ?? [])].map((c) => c.getBoundingClientRect());
    const edge = row.map((c) => c.left - view.left).find((left) => left >= by - 1);
    if (edge !== undefined && edge <= from - view.left + 1) {
      by = edge;
      // at its end a table stops wherever its last column does, and "58,346" would read as "346": the names
      // take the room that is missing
      const { scrollWidth, clientWidth, scrollLeft } = view.frame;
      const missing = by - (scrollWidth - clientWidth - scrollLeft);
      if (table && names && missing > 0) {
        names.style.minWidth = `${names.getBoundingClientRect().width + missing}px`;
        table.dataset.room = String(missing);
      }
    }
  }
  if (Math.abs(by) > 1) view.frame.scrollBy?.({ left: by, behavior: smooth ? "smooth" : "auto" });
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

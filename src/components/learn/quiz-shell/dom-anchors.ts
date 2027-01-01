import { blockOf, lettersIn, wordsOf } from "@/lib/quiz/annotations/blocks";
import type { AnchorHit, AnchorLayout } from "@/lib/quiz/ink/anchor";

/** Blank space in a pane: `__pane:<pane name>`, so it resolves only in its own pane. */
export const paneBlock = (pane: HTMLElement) => `__pane:${pane.dataset.quizPane ?? ""}`;

function px(el: Element): number {
  return parseFloat(getComputedStyle(el).fontSize) || 16;
}

/** Character offset of (node, offset) inside a block, counting every text node in order. */
export function charOffsetIn(block: Element, node: Node, offset: number): number {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let total = 0;
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (t === node) return total + offset;
    total += t.textContent?.length ?? 0;
  }
  return total;
}

/** Where one character of a text node is drawn, or null when it takes no room (whitespace the
 *  browser collapsed away). */
function charBox(node: Text, at: number): DOMRect | null {
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, Math.min(at + 1, node.length));
  const r = range.getClientRects()[0] ?? range.getBoundingClientRect();
  return r.width || r.height ? r : null;
}

/** The box a character offset is drawn at, and which of its edges the offset is. The offset just
 *  past the block's last character (where the browser puts the caret for a point beside or under
 *  the last line) is the right edge of the last character drawn. Without it a stroke begun there
 *  was stored against a character that could never be found, and vanished as the pointer lifted. */
function locateChar(
  block: Element,
  offset: number
): { node: Text; box: DOMRect; edge: "left" | "right" } | null {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let total = 0;
  for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
    const len = t.textContent?.length ?? 0;
    if (offset < total + len) {
      const box = charBox(t, offset - total);
      return box && { node: t, box, edge: "left" };
    }
    total += len;
    nodes.push(t);
  }
  if (offset !== total) return null;
  for (let i = nodes.length - 1; i >= 0; i--)
    for (let at = nodes[i].length - 1; at >= 0; at--) {
      const box = charBox(nodes[i], at);
      if (box) return { node: nodes[i], box, edge: "right" };
    }
  return null;
}

/** What an engine figure draws (its lines and shapes, not its words), in viewBox units. The engine
 *  lays a figure out again for a narrow pane (boxForWidth), so its viewBox is no fixed ruler; the
 *  shapes themselves are. Null for any other drawing. */
function drawnBox(svg: SVGSVGElement): { x: number; y: number; w: number; h: number } | null {
  if (!svg.hasAttribute("data-figure-view")) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const el of svg.querySelectorAll<SVGGraphicsElement>("path[data-part], rect[data-part]")) {
    const b = el.getBBox?.();
    if (!b || (!b.width && !b.height)) continue;
    left = Math.min(left, b.x);
    top = Math.min(top, b.y);
    right = Math.max(right, b.x + b.width);
    bottom = Math.max(bottom, b.y + b.height);
  }
  return right > left && bottom > top
    ? { x: left, y: top, w: right - left, h: bottom - top }
    : null;
}

/** An engine figure's marks are kept in hundredths of what it draws. */
const DRAWN = 100;

/** Live anchor positions in this pane's content coordinates (spec: Anchoring). */
export function createDomLayout(pane: HTMLElement): AnchorLayout {
  const origin = () => pane.getBoundingClientRect();
  const find = (selector: string) => pane.querySelector(selector);
  return {
    width: pane.offsetWidth,
    figure(id) {
      const svg = find(`[data-ink-figure="${CSS.escape(id)}"] svg`) as SVGSVGElement | null;
      const vb = svg?.viewBox?.baseVal;
      if (!svg || !vb || !vb.width || !vb.height) return null;
      const r = svg.getBoundingClientRect();
      const o = origin();
      let scaleX = r.width / vb.width;
      let scaleY = r.height / vb.height;
      // A drawing keeps its shape: in a box of another shape (the narrow pane beside the open
      // calculator) it is centered with room to spare. Marks follow the drawing, not its box.
      if (svg.getAttribute("preserveAspectRatio") !== "none")
        scaleX = scaleY = Math.min(scaleX, scaleY);
      const left = r.left - o.left + (r.width - vb.width * scaleX) / 2 - vb.x * scaleX;
      const top = r.top - o.top + (r.height - vb.height * scaleY) / 2 - vb.y * scaleY;
      const drawn = drawnBox(svg);
      if (!drawn) return { left, top, scaleX, scaleY };
      return {
        left: left + drawn.x * scaleX,
        top: top + drawn.y * scaleY,
        scaleX: (drawn.w * scaleX) / DRAWN,
        scaleY: (drawn.h * scaleY) / DRAWN,
      };
    },
    char(blockId, offset) {
      const found = blockOf(pane, blockId);
      const split = found && found.block.getAttribute("data-ink-block") !== blockId;
      // one letter is in one of the two panes, never in both
      if (!found || offset < found.from) return null;
      if (split && offset >= lettersIn(found.block)) return null;
      const hit = locateChar(found.block, offset - found.from);
      if (!hit) return null;
      const o = origin();
      return {
        left: hit.box[hit.edge] - o.left,
        top: hit.box.top - o.top,
        em: px(hit.node.parentElement ?? found.block),
      };
    },
    choice(letter) {
      const el = find(`[data-ink-choice="${CSS.escape(letter)}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const o = origin();
      return { left: r.left - o.left, top: r.top - o.top, em: px(el) };
    },
    block(blockId) {
      const el = blockId.startsWith("__pane:")
        ? blockId === paneBlock(pane)
          ? pane
          : null
        : // the passage has no block of its own on one page: it is where the whole begins
          (find(`[data-ink-block="${CSS.escape(blockId)}"]`) ??
          (blockId === "lead" ? blockOf(pane, "stem")?.block : null));
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const o = origin();
      return { left: r.left - o.left, top: r.top - o.top, em: px(el) };
    },
  };
}

type CaretDoc = Document & {
  caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null;
  caretRangeFromPoint?(x: number, y: number): Range | null;
};

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const doc = document as CaretDoc;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    return p && { node: p.offsetNode, offset: p.offset };
  }
  const r = doc.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, offset: r.startOffset } : null;
}

/** What a stroke starting at (clientX, clientY) on `target` attaches to. */
export function hitTest(
  pane: HTMLElement,
  target: Element,
  clientX: number,
  clientY: number
): AnchorHit {
  const figure = target.closest("[data-ink-figure]");
  if (figure && pane.contains(figure) && figure.querySelector("svg")?.viewBox?.baseVal?.width)
    return { kind: "figure", figureId: figure.getAttribute("data-ink-figure")! };
  const choice = target.closest("[data-ink-choice]");
  if (choice && pane.contains(choice))
    return { kind: "choice", letter: choice.getAttribute("data-ink-choice")! };
  const block = target.closest("[data-ink-block]");
  if (block && pane.contains(block)) {
    const blockId = block.getAttribute("data-ink-block")!;
    if (target.closest(".katex")) return { kind: "block", blockId };
    const caret = caretAt(clientX, clientY);
    if (caret && caret.node.nodeType === Node.TEXT_NODE && block.contains(caret.node)) {
      if (caret.node.parentElement?.closest(".katex")) return { kind: "block", blockId };
      return letterAt(block, caret.node, caret.offset);
    }
    return { kind: "block", blockId };
  }
  // Beside the words, or between them: it goes along with the nearest words (or answer, or drawing), so it
  // keeps its place among them when the pane gets another width.
  const near = caretAt(clientX, clientY)?.node;
  const by = near && (near instanceof Element ? near : near.parentElement);
  if (by && pane.contains(by) && !by.closest(".katex")) {
    const answer = by.closest("[data-ink-choice]");
    if (answer) return { kind: "choice", letter: answer.getAttribute("data-ink-choice")! };
    const words = by.closest("[data-ink-block]");
    const caret = caretAt(clientX, clientY)!;
    if (words && caret.node.nodeType === Node.TEXT_NODE)
      return letterAt(words, caret.node, caret.offset);
  }
  return { kind: "block", blockId: paneBlock(pane) };
}

/** A letter of a block, counted as in the question's whole text. Past the last letter of a passage that
 *  stands apart it is that last letter: one more would be the first of the question. */
function letterAt(block: Element, node: Node, offset: number): AnchorHit {
  const { id, from } = wordsOf(block);
  const at = charOffsetIn(block, node, offset);
  const last = block.getAttribute("data-ink-block") !== id ? lettersIn(block) - 1 : at;
  return { kind: "text", blockId: id, charOffset: from + Math.max(0, Math.min(at, last)) };
}

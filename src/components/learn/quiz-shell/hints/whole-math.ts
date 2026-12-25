// A fraction or a root is lit as one piece. Its parts stand on lines of their own, so lighting letter by
// letter (../explain/lit-places.ts) would draw the hint's gold line through the middle of a fraction.
import type { Box } from "../explain/lit-places";

const STACK = ".katex-html .mfrac, .katex-html .sqrt";
const SEEN = /[^\s\u200b\u2060]/;

function lettersOf(el: Element): Text[] {
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode())
    if (SEEN.test((n as Text).data)) out.push(n as Text);
  return out;
}

/** The fractions and roots that these ranges hold from their first letter to their last. */
export function stacksIn(ranges: readonly Range[]): Element[] {
  const found = ranges.flatMap((range) => {
    const around = range.commonAncestorContainer;
    const root = around instanceof Element ? around : around.parentElement;
    if (!root) return [];
    // the light may be one letter group inside a fraction: then that fraction is around it, not in it
    const all = [...root.querySelectorAll(STACK)];
    for (let up = root.closest(STACK); up; up = up.parentElement?.closest(STACK) ?? null)
      all.push(up);
    return all.filter((el) => {
      const letters = lettersOf(el);
      const last = letters[letters.length - 1];
      return (
        !!last &&
        range.comparePoint(letters[0], 0) === 0 &&
        range.comparePoint(last, last.length) === 0
      );
    });
  });
  return found.filter((el) => !found.some((other) => other !== el && other.contains(el)));
}

/** What such a piece takes up, measured from `pane`: its letters, and the root's own sign. */
export function boxOfStack(pane: Element, el: Element): Box {
  const from = pane.getBoundingClientRect();
  const range = el.ownerDocument.createRange();
  const rects = [
    ...lettersOf(el).flatMap((t) => {
      range.selectNodeContents(t);
      return [...range.getClientRects()];
    }),
    ...[...el.querySelectorAll("svg")].map((s) => {
      // the sign is drawn far wider than the root and cut off by what holds it
      const sign = s.getBoundingClientRect();
      const cut = (s.parentElement ?? s).getBoundingClientRect();
      return new DOMRect(sign.left, sign.top, Math.min(sign.width, cut.width), sign.height);
    }),
  ];
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  return {
    left: left - from.left,
    top: top - from.top,
    width: Math.max(...rects.map((r) => r.right)) - left,
    height: Math.max(...rects.map((r) => r.bottom)) - top,
  };
}

/** On one line (half of the lower one's height is shared), and beside or over each other. */
const together = (a: Box, b: Box) =>
  Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) >
    Math.min(a.height, b.height) / 2 &&
  Math.max(a.left, b.left) - Math.min(a.left + a.width, b.left + b.width) < 9;

const around = (a: Box, b: Box): Box => {
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  return {
    left,
    top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  };
};

/** Thinner than this is a lone comma or a letter's edge, and is not lit. */
const THIN = 7;

/** The lit lines, with each stack and what stands beside it on its line made one. A stack is lit however
 *  thin: a small fraction in an exponent is what the hint speaks of. */
export function wholeMath(lines: readonly Box[], stacks: readonly Box[]): Box[] {
  let all = lines.map((box) => ({ box, math: false }));
  for (const stack of stacks) {
    let whole = stack;
    let at = all.length;
    for (let i = all.findIndex((l) => together(whole, l.box)); i >= 0; ) {
      whole = around(whole, all[i].box);
      at = Math.min(at, i);
      all = all.filter((_, k) => k !== i);
      i = all.findIndex((l) => together(whole, l.box));
    }
    all.splice(at, 0, { box: whole, math: true });
  }
  return all.filter((l) => l.math || l.box.width > THIN).map((l) => l.box);
}

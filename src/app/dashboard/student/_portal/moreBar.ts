// The phone's bar as a carousel (founder, 2026-11-18). The bar is one strip: the plan's five, ending
// in More, and then what the five have no room for, ending in the profile picture (Account). Pressing
// More slides the strip along: the first four leave at the left, More is carried to the left end, and
// the rest come in from the right. Pressing More again turns it all back. So the second set holds at
// most four pictures beside More.
import { cellCss } from "@/components/portal-kit/navForms";
import type { Page } from "./plans";

export type Slot = { x: number; w: number };
export type Share = { k: number; n: number };

/** The whole strip, in order: the bar's own (More last), the tucked pages, then Account. */
export const strip = (bar: readonly Page[], tucked: readonly Page[]): Page[] => [
  ...bar,
  ...tucked,
  "account",
];

/** What is in view: the bar's own, or More and everything after it. */
export const inView = (bar: readonly Page[], tucked: readonly Page[], turned: boolean): Page[] =>
  turned ? ["more", ...tucked, "account"] : [...bar];

/** Where every picture of the strip sits, as shares of the bar: `n` pictures share its width, so a
 *  picture is 1/n of it wide, and it sits `k` of its own widths from the bar's left end. The first set
 *  shares the width evenly; so does the second, however many it holds. Pictures out of view keep
 *  their place in the strip, just past the edge they left by. Every place is a whole number of the
 *  picture's own widths, so the server can draw it in percentages before the bar is measured. */
export function shares(first: number, second: number, turned: boolean): Share[] {
  const more = first - 1;
  return Array.from({ length: first + second - 1 }, (_, i) => {
    if (i < more) return { k: turned ? i - more : i, n: first };
    if (i === more) return turned ? { k: 0, n: second } : { k: more, n: first };
    const j = i - more;
    return turned ? { k: j, n: second } : { k: more + j, n: first };
  });
}

/** A share as CSS: its offset (a translate, in its own widths) and its width (of the bar). For the
 *  server's page only: once the bar is measured, `slots` places it, since an offset in its own widths
 *  bends while those widths change. */
export const asCss = ({ k, n }: Share) => cellCss(k, n);

/** The same places in a bar `width` wide, in pixels: for the lens, which a finger drags. */
export function slots(first: number, second: number, width: number, turned: boolean): Slot[] {
  return shares(first, second, turned).map(({ k, n }) => ({ x: (k * width) / n, w: width / n }));
}

/** How long each picture waits before it moves, so the strip reads as one thing being pushed: the
 *  side that leaves goes first and the side that arrives follows it in. Seconds. */
export function waits(first: number, second: number, turned: boolean): number[] {
  const more = first - 1;
  return Array.from({ length: first + second - 1 }, (_, i) => {
    if (i === more) return 0.03;
    if (i < more) return turned ? i * 0.018 : 0.03 + (more - 1 - i) * 0.026;
    const j = i - more;
    return turned ? 0.03 + j * 0.026 : (second - 1 - j) * 0.018;
  });
}

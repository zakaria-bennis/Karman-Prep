/* A question's text as its letters stand on the screen, for the checks of what a guide or a hint lights. */
import katex from "katex";
import { splitMathText } from "../../src/components/learn/math-segments";

/** The letters a student's page holds: typeset math is drawn in its own order ("5/2" as 2 over 5), so
 *  words that are in the stored text may still have nothing to light. */
export function drawn(text: string, math: boolean): string {
  return splitMathText(text, math, true, true, math)
    .map((s) => {
      if (!("latex" in s)) return s.value;
      const html = katex.renderToString(s.latex, { throwOnError: false, strict: false });
      const letters = html
        .replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
      // an equation on a line of its own is apart from the next, as on the page (lit-places.ts)
      return s.kind === "block" ? `\n${letters}\n` : letters;
    })
    .join("");
}

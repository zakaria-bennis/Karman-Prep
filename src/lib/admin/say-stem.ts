// A question's words with its math written out, for a screen reader: the math as it is drawn is hidden from
// the name of a link, which then read "Triangle is similar to triangle" (the admin sweep, 2027-01-01).
import { splitMathText } from "@/components/learn/math-segments";
import { plainMath } from "@/lib/calculator-transfer/describe";

export const sayStem = (text: string) =>
  splitMathText(text, false, true, true)
    .map((s) => (s.kind === "text" ? s.value : ` ${plainMath(s.latex)} `))
    .join("")
    .replace(/\s+([,.;:?!)])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

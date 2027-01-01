// A question's words as they are read out, its math written out.
import { splitMathText } from "@/components/learn/math-segments";
import { plainMath } from "@/lib/calculator-transfer/describe";

export const spoken = (text: string): string =>
  splitMathText(text, false, true, true)
    .map((x) => (x.kind === "text" ? x.value : plainMath(x.latex)))
    .join("");

/*
 * A guide written out as plain text. Every question keeps its plain text too
 * (quiz_questions.explanation_text): the tutor under a question reads it, a search finds it, and a screen
 * that does not know the parts still shows it. Letters are the question's own.
 */
import { uncolored } from "./guide";
import type { WrittenGuide } from "./guide-schema";

/** A step's work is TeX, or words with math inside. A new row that opens on a bracket ("\\\\(1, 5)") is TeX. */
export const holdsWords = (math: string) => /(?:^|[^\\])\\\(/.test(math);
export const work = (math: string) => (holdsWords(math) ? uncolored(math) : `\\(${math}\\)`);

export function guideText(g: WrittenGuide, answer: string): string {
  const typed = !/^[A-D]$/.test(answer);
  return [
    g.steps
      .map((s, i) =>
        [`${i + 1}.`, s.lead && `${s.lead}.`, uncolored(s.say), s.math && work(s.math)]
          .filter(Boolean)
          .join(" ")
      )
      .join("\n"),
    typed ? `The answer is ${answer}.` : `The answer is choice ${answer}.`,
    g.wrong.length
      ? `Why the others are wrong:\n${g.wrong
          .map((w) => `• ${typed ? w.answer : `Choice ${w.answer}`}: ${uncolored(w.say)}`)
          .join("\n")}`
      : null,
    `Tip: ${g.next}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

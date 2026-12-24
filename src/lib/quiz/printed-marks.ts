// How a question is printed, never how it is stored (the final pass on rendering, founder 2026-12-24): the
// bank mixes straight and curly marks, and a line could end between the two halves of a species' name. Each
// change swaps one character for one, so a student's highlights stay on the words they were put on.

/** "Hall's" and "said" with curly marks, also right after a title in italics. Left alone: feet and inches after a number (5'10"), and f'(x). Markup is
 *  shown as it is typed. */
function curlyMarks(text: string): string {
  return text
    .replace(/(?<=\p{L}\p{L})'|(?<=\p{L})'(?=\p{L})|^'(?=\s|s\b)/gu, "’")
    .replace(/(^|[\s([—–])"(?=[\p{L}\p{N}“‘[])/gu, "$1“")
    .replace(/(?<=[\p{L}.,;:!?…)\]’])"/gu, "”");
}

const UNITS = "(?:cm|mm|km|ft|kg|mg|mL|m|g|L)(?![\\p{L}\\p{N}])";
const AFTER_NUMBER = new RegExp(`(?<=\\d) (?=${UNITS})`, "gu");
/** " cm" right after a typeset number. */
export const UNIT_AFTER = new RegExp(`^ ${UNITS}`, "u");

/** What never breaks over two lines: "P. ohioensis", "et al.", "choice B", "8 cm". */
const wholeNames = (text: string): string =>
  text
    .replace(/(?<![\p{L}\p{N}.])(\p{Lu}\.) (?=\p{Ll}{3})/gu, "$1\u00a0")
    .replace(AFTER_NUMBER, "\u00a0")
    .replace(/\bet al\b/g, "et\u00a0al")
    .replace(/\b([Cc]hoice) (?=[A-D]\b)/g, "$1\u00a0");

export function printedMarks(text: string): string {
  return wholeNames(/['"]/.test(text) && !/<\/?[a-z]/i.test(text) ? curlyMarks(text) : text);
}

/** An explanation sets in italics what its question does: the titles and the names of species. */
export function italicsOf(question: readonly (string | null | undefined)[]): string[] {
  const found = question.flatMap((t) =>
    [...(t ?? "").matchAll(/(?:<i>|\[\[i\]\])([^<[]+)(?:<\/i>|\[\[\/i\]\])/g)].map((m) =>
      m[1].trim()
    )
  );
  return [...new Set(found)]
    .filter((t) => /^\p{Lu}/u.test(t) && t.length > 2)
    .sort((a, b) => b.length - a.length);
}

export function withItalics(text: string, names: readonly string[]): string {
  if (!names.length) return text;
  const any = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return text
    .split(/(\\\([\s\S]*?\\\))/)
    .map((piece, i) =>
      i % 2
        ? piece
        : piece.replace(
            new RegExp(`(?<![\\p{L}\\p{N}])(?:${any})(?![\\p{L}\\p{N}])`, "gu"),
            "<i>$&</i>"
          )
    )
    .join("");
}

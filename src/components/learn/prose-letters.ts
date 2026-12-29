// The bank writes some variables as math ("$x$-axis") and some as plain words ("x-axis", "the value of x"),
// so one question showed an x in two kinds of letter. In a math question the plain ones are drawn with the
// math's own italic letter. Only how they look changes: the text itself stays as it is, so a student's
// highlights and the calculator's buttons stay on their places.

/** Letters that are variables wherever they stand alone; any other letter only when the text's own math uses it. */
const ALWAYS = "xyz";
/** A letter on its own: not in a word or an abbreviation, nor the unit of a number ("5 m", "(m)"). A number may
 *  stand right against it ("4y"), and a word may follow its hyphen ("y-intercept"). The article is told from the
 *  letter a by what follows: "a and b", "a is". */
const ALONE =
  /(?<![\p{L}_'’.<\/\\{-]|\d\p{L}?[ \u00a0])(?:xy(?=-(?:plane|coordinate))|a(?=(?:,|,? (?:and|or|to)) [b-z](?!\p{L})| (?:is|[=≠<>+−]) )|[b-hj-z])(?![\p{L}\p{N}_'’{}>]|\.\p{L})/gu;

/** The single letters in a text's math, commands and words in \text left out. */
export function mathLetters(latex: readonly string[]): ReadonlySet<string> {
  const found = new Set<string>();
  for (const piece of latex) {
    const bare = piece.replace(/\\text[a-z]*\{[^{}]*\}/g, " ").replace(/\\[a-zA-Z]+/g, " ");
    for (const letter of bare.match(/[a-z]/g) ?? []) found.add(letter);
  }
  return found;
}

/** The text in pieces: every second one is a variable. */
export function proseLetters(text: string, known: ReadonlySet<string>): string[] {
  const out: string[] = [];
  let from = 0;
  for (const m of text.matchAll(ALONE)) {
    const [letters] = m;
    const at = m.index;
    const isUnit =
      text[at - 1] === "(" && text[at + 1] === ")" && !/[fgh]$/.test(text.slice(0, at - 1));
    const against = /\d/.test(text[at - 1] ?? "");
    const isVariable = letters.length > 1 || ALWAYS.includes(letters);
    if (!isVariable && (isUnit || against || !known.has(letters))) continue;
    out.push(text.slice(from, at), letters);
    from = at + letters.length;
  }
  out.push(text.slice(from));
  return out;
}

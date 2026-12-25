// How a long choice is quoted in a step's list on the phone: the lit words, and enough of the words around them
// to be read as what the choice says. Bare lit words mislead ("… equal to that in the sample …": what is?).
import { printedLength } from "./choice-words";

/** Without the marks of italics, which are stored in two ways: <i>…</i> and [[i]]…[[/i]]. */
const bare = (text: string) => text.replace(/<[^>]*>|\[\[\/?\w+\]\]/g, "");

const REVERSES =
  /(?<![\p{L}\p{N}])(?:not|never|no|nor|neither|cannot|without|unlike|unless|except|rather than|instead of|nothing|none|hardly|barely|fail(?:s|ed)?|(?<!\ba )few|\p{L}+n[’']t)(?![\p{L}\p{N}’'])/iu;

/** The end of the words left out before a quoted piece, from a "not" that belongs to the piece: "… did not
 *  account for [the goods]". Without them the quote would say the opposite of the choice. */
export function reversal(gap: string): string {
  const clause =
    bare(gap)
      .split(/[,;:.!?\u2014]/)
      .at(-1) ?? "";
  const near = clause.match(/(?:\S+\s+){0,8}\S*$/)?.[0] ?? "";
  const from = /[$\\]/.test(near) ? -1 : near.search(REVERSES);
  // "Instructions Not Included" is a title; a sentence, a line of verse or a quotation may begin with "Not"
  const title =
    from > 0 && /^\p{Lu}/u.test(near.slice(from)) && !/[/“"‘]\s*$/.test(near.slice(0, from));
  return from < 0 || title ? "" : near.slice(from);
}

type Span = { start: number; end: number };

const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);
/** Math is never cut, so a stretch that holds some is kept whole or left out. */
const holdsMath = (text: string) => /[$\\]/.test(text);
const DOTS = "\u2026";
/** A stretch this short is said: dots would take as much room. */
const SHORT = 24;

/** As many whole words of the text as fit, from its end or its start, and never past the end of a sentence. */
function near(text: string, room: number, side: "end" | "start"): string {
  if (printedLength(text) <= room + SHORT / 2) return text;
  if (holdsMath(text)) return "";
  const words = text.match(/\s*\S+\s*/g) ?? [];
  if (side === "end") words.reverse();
  let all = "";
  for (const word of words) {
    if (side === "end" && /[.!?][”"’]?\s+$/.test(word) && !/\b\p{Lu}\.\s+$/u.test(word)) break;
    if (all.length + word.length > room) break;
    all = side === "end" ? word + all : all + word;
  }
  return all;
}

/** Words that promise more: a row that is cut does not end on one of them. */
const LOOSE =
  /[\s,;:]+(?:an?|the|this|that|these|those|which|who|whose|when|where|while|whereas|than|as|and|or|but|if|because|since|although|though|of|to|in|on|at|by|for|from|with|into|about|between|under|over|its|their|his|her|is|are|was|were|be|been|has|have|had|any|some|not)$/i;

function tidy(words: string): string {
  let all = words.trimEnd().replace(/[,;:]$/, "");
  while (LOOSE.test(all)) all = all.replace(LOOSE, "");
  return all;
}

/** What is printed around the lit pieces of a choice: before each one, and after the last. A row gets about
 *  `most` signs; the words before the first piece come first, since they say what the choice is about. */
export function around(choice: string, pieces: readonly Span[], most = 110) {
  const gaps = pieces.slice(1).map((p, i) => bare(choice.slice(pieces[i].end, p.start)));
  const said = gaps.map((gap) => {
    if (!hasWords(gap)) return gap || " ";
    if (printedLength(gap) <= SHORT) return gap;
    const kept = reversal(gap);
    return `\u00a0${DOTS} ${kept}`;
  });
  const front = bare(choice.slice(0, pieces[0].start));
  const back = bare(choice.slice(pieces.at(-1)!.end));
  const lit = pieces.reduce((n, p) => n + printedLength(bare(choice.slice(p.start, p.end))), 0);
  const room = Math.max(0, most - lit - said.reduce((n, s) => n + s.length, 0));
  const after = near(back, room - near(front, Math.ceil(room * 0.6), "end").length, "start");
  const least = reversal(front);
  const fits = near(front, room - after.length, "end");
  const before = fits.length < least.length ? least : fits;
  const cutBefore = hasWords(front.slice(0, front.length - before.length));
  const cutAfter = hasWords(back.slice(after.length));
  // two pieces that stand far apart: what room is left goes to the words between them
  let left = room - before.length - after.length;
  const between = said.map((words, i) => {
    if (!words.includes(DOTS) || left <= SHORT / 2) return words;
    const more = near(gaps[i], left, "start");
    left -= more.length;
    return more === gaps[i] ? more : `${tidy(more)}${words}`;
  });
  return {
    before: [`${cutBefore ? `${DOTS}\u00a0` : ""}${before.trimStart()}`, ...between],
    after: cutAfter ? `${tidy(after)}\u00a0${DOTS}` : after,
  };
}

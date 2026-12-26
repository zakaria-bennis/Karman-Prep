// How a long choice is quoted in a step's list on the phone: the lit words, and enough of the words around them
// to be read as what the choice says. Bare lit words mislead ("… equal to that in the sample …": what is?).
import { printedLength } from "./choice-words";

/** Without the marks of italics, which are stored in two ways: <i>…</i> and [[i]]…[[/i]]. */
const bare = (text: string) => text.replace(/<[^>]*>|\[\[\/?\w+\]\]/g, "");

const REVERSES =
  /(?<![\p{L}\p{N}])(?:not|never|no|nor|neither|cannot|without|unlike|unless|except|rather than|instead of|nothing|none|hardly|barely|fail(?:s|ed)?|(?:avoid|lack|prevent|reject|refute|contradict|den(?:y|ie))(?:s|d|ed|ing)?|(?<!\ba )few|\p{L}+n[’']t)(?![\p{L}\p{N}’'])/iu;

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

const EDGE = "[\\s\"\u201C\u201D'\u2018\u2019.,;:]+";
const LEAD = new RegExp(`^${EDGE}`);
const TAIL = new RegExp(`${EDGE}$`);

/** The lit words with only those marks at their edges that stand inside the lit stretch of the choice. The marks
 *  just outside are printed with the words around it, and a mark in both prints twice ("reflection.\u201D.\u201D"). */
export function edged(words: string, choice: string, { start, end }: Span): string {
  const own = bare(choice.slice(start, end));
  const inner = words.replace(LEAD, "").replace(TAIL, "");
  return `${own.match(LEAD)?.[0] ?? ""}${inner}${own.match(TAIL)?.[0] ?? ""}`;
}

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
  let taken = 0;
  for (const word of words) {
    if (side === "end" && /[.!?][”"’]?\s+$/.test(word) && !/\b\p{Lu}\.\s+$/u.test(word)) break;
    if (all.length + word.length > room) break;
    all = side === "end" ? word + all : all + word;
    taken++;
  }
  // a name is not cut in two: "X. laevis" keeps its initial, "Gerald Eo" its first word
  for (let more = 0; side === "end" && all && more < 3 && taken < words.length; more++, taken++) {
    const word = words[taken];
    if (
      !/^\p{Lu}\.\s+$/u.test(word) &&
      !(/^\p{Lu}/u.test(all) && /^\p{Lu}[\p{L}’-]*\s+$/u.test(word))
    )
      break;
    all = word + all;
  }
  return all;
}

/** Words that promise more: a row that is cut does not end on one of them. "These canals cannot …" would even
 *  read as a denial. */
const LOOSE = new RegExp(
  `[\\s,;:]+(?:${[
    "an?|the|this|that|these|those|its|their|his|her|our|your|my|any|some|no|each|every|such|both|either|neither",
    "which|who|whose|what|when|where|why|how|whether|while|whereas|than|as|and|or|nor|but|if|because|since",
    "although|though|unless|until|then|so|rather|more|most|less|very|also|only|even",
    "of|to|in|on|at|by|for|from|with|without|into|about|between|under|over|during|after|before|among|against",
    "through|like|is|are|was|were|be|been|has|have|had|do|does|did|can|could|may|might|must|will|would|shall",
    "should|not|cannot|\\p{L}+n[’']t|he|she|they|we|there",
  ].join("|")})$`,
  "iu"
);

function tidy(words: string): string {
  let all = words.trimEnd().replace(/[,;:]$/, "");
  while (LOOSE.test(all)) all = all.replace(LOOSE, "");
  return all;
}

/** The start of a stretch, cut off at `words`. A "not" that comes right after the cut stays in, with what it denies:
 *  "Goodall likely \u2026" would say the opposite of "Goodall likely does not share the view". */
function cutAt(words: string, all: string): string {
  const kept = tidy(words);
  const next = all.slice(kept.length).match(/^(?:\s+[^\s,;:.!?\u2014]+){1,4}/)?.[0] ?? "";
  const not = holdsMath(next) ? null : REVERSES.exec(next);
  if (!kept || !not) return kept;
  let whole = kept + next.slice(0, not.index + not[0].length);
  for (const word of all.slice(whole.length).match(/\s*\S+/g) ?? []) {
    if (holdsMath(word)) break;
    whole += word;
    if (/[,;:.!?][\u201D"]?$/.test(word) || tidy(whole) === whole) break;
  }
  return whole.replace(/[,;:]$/, "");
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
  const cut = hasWords(back.slice(after.length)) ? cutAt(after, back) : null;
  const more = cut !== null && hasWords(back.slice(cut.length));
  // two pieces that stand far apart: what room is left goes to the words between them
  let left = room - before.length - after.length;
  const between = said.map((words, i) => {
    if (!words.includes(DOTS) || left <= SHORT / 2) return words;
    const more = near(gaps[i], left, "start");
    left -= more.length;
    return more === gaps[i] ? more : `${cutAt(more, gaps[i])}${words}`;
  });
  return {
    before: [`${cutBefore ? `${DOTS}\u00a0` : ""}${before.trimStart()}`, ...between],
    after: cut === null ? after : more ? `${cut}\u00a0${DOTS}` : back,
  };
}

// How a long choice is quoted in a step's list on the phone: the lit words, and enough of the words around them
// to be read as what the choice says. Bare lit words mislead ("… equal to that in the sample …": what is?).
import { printedLength, tidy } from "./choice-words";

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
  return from < 0 || title || answered(gap) !== null ? "" : near.slice(from);
}

/** "is sold not at A, B, or C but [at D]": what stands before the "not", which the lit
 *  words do not share. Null where no "but" answers a "not". */
function answered(gap: string): string | null {
  const denied = /[$\\]/.test(gap) ? null : /\bnot\b[^.!?;]*\sbut(?: rather)?\s+$/.exec(gap);
  return denied && gap.slice(0, denied.index);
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

/** The first words of a long choice, with dots for the rest. Never cut inside a piece of math or a tag,
 *  nor right before a "not" or an "unless". */
export function opening(choice: string, most = 90): string {
  if (printedLength(choice) <= most + 12) return choice;
  let all = "";
  for (const word of choice.split(/(?<=\s)/)) {
    all += word;
    const open = (a: RegExp, b: RegExp) =>
      (all.match(a)?.length ?? 0) > (all.match(b)?.length ?? 0) ||
      (a.source === b.source && (all.match(a)?.length ?? 0) % 2 > 0);
    const inside =
      open(/\\\(/g, /\\\)/g) ||
      open(/<\w[^>]*>/g, /<\/\w+>/g) ||
      open(/\[\[\w+\]\]/g, /\[\[\/\w+\]\]/g) ||
      open(/\$/g, /\$/g) ||
      /<[^>]*$/.test(all);
    if (printedLength(all) >= most && !inside) break;
  }
  return all.trimEnd() === choice.trimEnd()
    ? choice
    : `${cutAt(all.trimEnd().replace(/\.$/, ""), choice)}\u00a0…`;
}

/** The mark that closes a quotation right after a lit piece, with the period or comma in front of it. */
const closing = (gap: string) => gap.match(/^[.,;:]?["\u201D]/)?.[0] ?? "";

/** What is printed around the lit pieces of a choice: before each one, and after the last. A row gets about
 *  `most` signs; the words before the first piece come first, since they say what the choice is about. */
export function around(choice: string, pieces: readonly Span[], most = 110) {
  const gaps = pieces.slice(1).map((p, i) => bare(choice.slice(pieces[i].end, p.start)));
  const said = gaps.map((gap) => {
    if (!hasWords(gap)) return gap || " ";
    if (printedLength(gap) <= SHORT) return gap;
    const kept = reversal(gap);
    // two quotations do not read as one: the first keeps its closing mark, the second its opening mark
    return `${closing(gap)}\u00a0${DOTS} ${kept || (gap.match(/["\u201C]$/)?.[0] ?? "")}`;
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
    if (more === gaps[i]) return more;
    const first = answered(gaps[i]);
    const start = first === null ? cutAt(more, gaps[i]) : tidy(more.slice(0, first.length));
    return `${start}${start ? words.slice(closing(gaps[i]).length) : words}`;
  });
  return {
    before: [`${cutBefore ? `${DOTS}\u00a0` : ""}${before.trimStart()}`, ...between],
    after: cut === null ? after : more ? `${cut}\u00a0${DOTS}` : back,
  };
}

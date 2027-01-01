// A lesson's text cut up for the player: into runs (plain words, math, blanks, with their bold, underline
// and italic), then into words, so each word can move on its own when a mark drops in beside it. Pure.

export type Run = {
  kind: "text" | "math" | "blank";
  value: string;
  b: boolean;
  u: boolean;
  i: boolean;
};

const TOKEN = /(\$[^$]+\$)|(\*\*)|(<\/?u>)|(<\/?i>)|(_{3,})/g;

/** Splits text into runs of plain text, math and blanks, each carrying its bold, underline and italic. */
export function runsOf(text: string): Run[] {
  const runs: Run[] = [];
  let b = false;
  let u = false;
  let i = false;
  let at = 0;
  const push = (kind: Run["kind"], value: string) => value && runs.push({ kind, value, b, u, i });
  for (const m of text.matchAll(TOKEN)) {
    push("text", text.slice(at, m.index));
    at = m.index! + m[0].length;
    if (m[1]) push("math", m[1].slice(1, -1));
    else if (m[2]) b = !b;
    else if (m[3]) u = m[3] === "<u>";
    else if (m[4]) i = m[4] === "<i>";
    else push("blank", m[5]);
  }
  push("text", text.slice(at));
  return runs;
}

/** Plain words for a screen reader: math as written, marks dropped. */
export function plainOf(text: string): string {
  return runsOf(text)
    .map((r) => (r.kind === "blank" ? "blank" : r.value))
    .join("");
}

/** A word: its runs, and where the gap is among them, if the gap is inside it. */
export interface Word {
  runs: Run[];
  /** The gap comes before this run (runs.length: after the last one). */
  gap?: number;
  /** A new paragraph starts here. */
  para?: boolean;
  /** Stands right against the word before it, with no space. */
  tight?: boolean;
}

/** Text as words. `[]` marks the gap. */
export function wordsOf(text: string): Word[] {
  const words: Word[] = [];
  let open: Word | null = null;
  let para = false;
  const word = () => {
    if (!open) {
      open = { runs: [], ...(para && words.length ? { para: true } : {}) };
      para = false;
      words.push(open);
    }
    return open;
  };
  for (const run of runsOf(text)) {
    if (run.kind !== "text") {
      word().runs.push(run);
      continue;
    }
    for (const bit of run.value.split(/(\s+|\[\])/)) {
      if (bit === "") continue;
      if (/^\s+$/.test(bit)) {
        open = null;
        if (/\n\s*\n/.test(bit)) para = true;
      } else if (bit === "[]") {
        const w = word();
        w.gap = w.runs.length;
      } else word().runs.push({ ...run, value: bit });
    }
  }
  return words;
}

/** The same word with a capital first letter, or a small one. */
export function cased(word: Word, up: boolean): Word {
  const k = word.runs.findIndex((r) => r.kind === "text" && /[a-z]/i.test(r.value));
  if (k < 0) return word;
  const change = (s: string) =>
    s.replace(/[a-z]/i, (c) => (up ? c.toUpperCase() : c.toLowerCase()));
  return {
    ...word,
    runs: word.runs.map((r, i) => (i === k ? { ...r, value: change(r.value) } : r)),
  };
}

/** A `place` text: its words, and the words a mark belongs after. */
export function placesOf(text: string): { words: Word[]; after: number[] } {
  const after: number[] = [];
  let n = -1;
  for (const bit of text.split(/(\s+)/)) {
    if (!bit.trim()) continue;
    n++;
    if (bit.endsWith("^")) after.push(n);
  }
  return { words: wordsOf(text.replaceAll("^", "")), after };
}

/** One thing to tap: a word, or a piece of several. */
export interface Piece {
  words: Word[];
  /** It is what the step asks for. */
  right: boolean;
  /** What stands right against it, outside its braces: it stays when the piece is changed. */
  tail: string;
}

/** A `tap` text cut into what can be tapped. */
export function piecesOf(text: string): Piece[] {
  if (text.includes(" / "))
    return text.split(" / ").map((bit) => {
      const own = bit.match(/^\s*\{[\s\S]*\}([.,;:?!]*)\s*$/);
      return { words: wordsOf(bit.replace(/[{}]/g, "")), right: !!own, tail: own?.[1] ?? "" };
    });
  // word by word: a right piece may hold several words
  const out: Piece[] = [];
  for (const bit of text.split(/(\{[^}]*\}[^\s{]*)/)) {
    if (!bit.trim()) continue;
    if (bit.startsWith("{")) {
      const tail = bit.slice(bit.indexOf("}") + 1);
      out.push({ words: wordsOf(bit.replace(/[{}]/g, "")), right: true, tail });
    } else for (const w of wordsOf(bit)) out.push({ words: [w], right: false, tail: "" });
  }
  return out;
}

/** 0 to n-1 in an order that looks mixed and is always the same for the same text: the places of choices, of which the
 *  first is right. Any order may come out. Never the order they came in would put the right one of two always second. */
export function scattered(n: number, seed: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const out = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The same for pieces that stand in the right order: never the order they came in, when there are two or more. */
export function mixed(n: number, seed: string): number[] {
  const out = scattered(n, seed);
  if (n > 1 && out.every((v, i) => v === i)) out.push(out.shift()!);
  return out;
}

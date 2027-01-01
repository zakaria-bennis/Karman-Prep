// Live words: which written words (src/lib/marketing/site-copy.ts) may be changed from the Page
// Studio without a deploy, how a clicked text is matched to its place in the copy, how new words are
// checked, and how a live change is laid over the written words. Pure functions: no database, no
// React, so the visitor's page, the studio's actions and the tests share them.
import {
  FILLED_END,
  FILLED_START,
  type CopySection,
  type ParsedCopy,
} from "@/lib/marketing/site-copy-format";

/** One place in the copy: a label of a numbered section, and within a list the item (and, for
 *  "left = right" items, the part). -1 means the whole value, or the whole item. */
export interface Slot {
  section: number;
  label: string;
  item: number;
  part: number;
}

/** A change that is live: the words it shows, and the written words it was made over. */
export interface LiveChange extends Slot {
  id: string;
  /** The written words in site-copy.ts when the change was made. If the code's words differ now,
   *  the code wins and the change is out of date. */
  codeText: string;
  newText: string;
}

export const slotKey = (s: Slot) => `${s.section}|${s.label}|${s.item}|${s.part}`;

/**
 * The pages whose words may change live: each is drawn on every visit (`dynamic = "force-dynamic"`)
 * and waits for the live words before it draws (`await liveWords()`). `shown` is every section the
 * page shows, so a clicked text is matched against all of them (and refused when two match); `live`
 * is the sections that may change. A section shown on any page built once (About, Research, Schools,
 * Tutors, the private tutoring start page) or read outside a page (the chat assistant reads the FAQ)
 * is never live: those visitors would keep the old words. Guarded by slots-pages.test.ts.
 */
export const LIVE_PAGES: Record<string, { shown: readonly number[]; live: readonly number[] }> = {
  "/": { shown: [1, 6, 9, 10, 12, 13, 14], live: [1, 12, 13] },
  "/program": { shown: [21, 22, 23, 24, 27, 29], live: [21, 22, 23, 27, 29] },
  "/private-tutoring": { shown: [31, 32, 33, 36], live: [31] },
  "/pricing": { shown: [33, 58], live: [58] },
};

/** Other pages that draw a live section, and so wait for the live words too. */
export const ALSO_DRAWS_LIVE: Record<string, readonly number[]> = {
  "/billing": [58],
  "/faq": [13],
};

const LEGAL_PATHS = ["/privacy", "/terms", "/cookies", "/refunds"];
const GUARANTEE_SECTIONS = [8, 10, 24, 51, 52, 53, 55, 56];
const CLAIM_SECTIONS = [9, 14];

/** Words that make a promise, a price or a results claim: nobody changes these live. "Official" is
 *  here because a practice test is never called official (CLAUDE.md), and "free" and "complimentary"
 *  because they are prices (reviewer, 2026-12-17). */
const CLAIM_WORDS =
  /\b(guarantee\w*|refund\w*|money back|money comes back|your money|promise\w*|points?|average\w*|gain\w*|percent|testimonial\w*|official\w*|free|complimentary)\b|%/i;

/** Slots nobody changes live, as section|label|item|part. */
const CLOSED_SLOTS: Record<string, string> = {
  // the line that asks visitors to keep private things out of the question box
  "13|note|-1|-1":
    "This line asks visitors to leave out personal details, so it changes through Claude.",
};

/**
 * What only the founder may put live (reviewer, 2026-12-17). A helper is refused on these, with
 * REASONS.founderOnly; the founder is not.
 *   - whole sections: what the Program is (22), the value table (29) and the Pricing page (58);
 *   - single slots: who the tutors are and what they have done (12), the assistant's promise that a
 *     person replies (13), the countdown's units (21), and the parent portal picture with its sample name (23);
 *   - any slot whose words describe a plan's contents, a time or an amount in words, or hold a figure.
 */
export const FOUNDER_ONLY_SECTIONS = [22, 29, 58];
const FOUNDER_ONLY_SLOTS = [
  "12|headline|-1|-1",
  "12|credentials|*|*", // who the tutors are, and what each line says they have done
  "13|busy|-1|-1",
  "13|broke|-1|-1",
  "21|clock|*|-1", // the countdown's units: "days" made "weeks" would move the deadline
  "23|*|*|*", // the parent portal picture: its headline and what its made-up student shows
];
const PROMISE_WORDS =
  /\b(every|each|daily|weekly|monthly|a (day|week|month)|days|weeks|months|years|hours|minutes|one|two|three|four|five|six|seven|eight|nine|ten|twice|once|first|last|deadline|closes?|renew\w*|billed|due|priority|unlimited|included|includes|scholarship\w*|wins?|seat|reply|replies|person)\b/i;

const slotMatches = (pattern: string, slot: Slot) => {
  const [section, label, item, part] = pattern.split("|");
  return (
    Number(section) === slot.section &&
    (label === "*" || label === slot.label) &&
    (item === "*" || Number(item) === slot.item) &&
    (part === "*" || Number(part) === slot.part)
  );
};

export const REASONS = {
  legal: "Legal pages change only through Claude.",
  guarantee:
    "The guarantee's words change only through Claude, so every one of them stays checked.",
  claims: "Results and testimonials change only through Claude.",
  builtOnce:
    "This page is built once when the site is published, so its words change through Claude.",
  notInCopy: "These words aren't in the site's word list, so they change through Claude.",
  ambiguous:
    "These words appear in more than one place on this page, so it isn't clear which to change. Ask Claude.",
  sharedSection:
    "These words are also on a page that is built once, so they change through Claude.",
  filled:
    "These words hold a price, a date or a number from the offer, so they change through Claude.",
  token: "These words fill in a date or a name by themselves, so they change through Claude.",
  claimWords: "These words make a guarantee or a results claim, so they change through Claude.",
  site: "The header, menu and footer are on every page, so they change through Claude.",
  outOfDate: "These words changed since the note was made. Look at the page again and retype them.",
  founderOnly:
    "These words say what a plan includes, when, or how much, so only Zakaria can put them live.",
} as const;

/** Whitespace folded, as the studio folds an element's text (src/lib/page-studio/dom.ts squash). */
export const squash = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();

/** "/program/?x=1#y" -> "/program" */
export function pagePath(path: string): string {
  const p = path.split(/[?#]/)[0].replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

/* ---------- reading and writing one slot ---------- */

const splitItems = (v: string) =>
  v
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
const splitParts = (v: string) => v.split(" = ").map((x) => x.trim());

/** The words in one slot of a label's value, or undefined when the slot isn't there. */
export function slotText(
  value: string | undefined,
  item: number,
  part: number
): string | undefined {
  if (value === undefined) return undefined;
  const items = item < 0 ? [value.trim()] : splitItems(value);
  const one = items[item < 0 ? 0 : item];
  if (one === undefined) return undefined;
  if (part < 0) return one;
  return splitParts(one)[part];
}

/** The label's value with one slot's words replaced (unchanged when the slot isn't there). */
export function withSlot(value: string, item: number, part: number, text: string): string {
  const items = item < 0 ? [value.trim()] : splitItems(value);
  const i = item < 0 ? 0 : item;
  if (items[i] === undefined) return value;
  if (part < 0) items[i] = text;
  else {
    const parts = splitParts(items[i]);
    if (parts[part] === undefined) return value;
    parts[part] = text;
    items[i] = parts.join(" = ");
  }
  return item < 0 ? items[0] : items.join(" | ");
}

/** Every slot of one section, read from the marked copy (so a ${...} value stays visible). A label
 *  whose marked and written words split differently (a filled value that is empty, or holds a
 *  "|") is treated as filled, so its slots are locked. */
export function slotsOf(
  n: number,
  marked: CopySection,
  written: CopySection
): (Slot & { marked: string })[] {
  const out: (Slot & { marked: string })[] = [];
  for (const [label, value] of Object.entries(marked)) {
    const isList = value.includes("|");
    const items = isList ? splitItems(value) : [value.trim()];
    const plain = written[label] ?? "";
    const plainItems = isList ? splitItems(plain) : [plain.trim()];
    const aligned =
      items.length === plainItems.length &&
      items.every((it, i) => splitParts(it).length === splitParts(plainItems[i]).length);
    items.forEach((it, i) => {
      const item = isList ? i : -1;
      const parts = splitParts(it);
      const mark = (m: string) => (aligned ? m : FILLED_START + m);
      if (parts.length === 1) out.push({ section: n, label, item, part: -1, marked: mark(it) });
      else parts.forEach((p, j) => out.push({ section: n, label, item, part: j, marked: mark(p) }));
    });
  }
  return out;
}

/* ---------- what may change ---------- */

/** Why a page's words can't change live, or null when they can. */
export function pageLock(path: string): string | null {
  const p = pagePath(path);
  if (LEGAL_PATHS.includes(p)) return REASONS.legal;
  if (p === "/guarantee") return REASONS.guarantee;
  if (!LIVE_PAGES[p]) return REASONS.builtOnce;
  return null;
}

/** Why one slot can't change live, or null when it can. */
export function slotLock(slot: Slot, markedText: string, writtenText: string): string | null {
  if (GUARANTEE_SECTIONS.includes(slot.section)) return REASONS.guarantee;
  if (CLAIM_SECTIONS.includes(slot.section)) return REASONS.claims;
  const livesSomewhere = Object.values(LIVE_PAGES).some((p) => p.live.includes(slot.section));
  if (!livesSomewhere) return REASONS.sharedSection;
  if (markedText.includes(FILLED_START) || markedText.includes(FILLED_END)) return REASONS.filled;
  if (/\{[^}]*\}/.test(writtenText)) return REASONS.token;
  if (CLAIM_WORDS.test(writtenText)) return REASONS.claimWords;
  const closed = CLOSED_SLOTS[slotKey(slot)];
  if (closed) return closed;
  return null;
}

/** Why a helper (not the founder) can't put these words live, or null when she can. */
export function helperLock(slot: Slot, writtenText: string, newText: string): string | null {
  if (FOUNDER_ONLY_SECTIONS.includes(slot.section)) return REASONS.founderOnly;
  if (FOUNDER_ONLY_SLOTS.some((p) => slotMatches(p, slot))) return REASONS.founderOnly;
  if (PROMISE_WORDS.test(writtenText) || PROMISE_WORDS.test(newText)) return REASONS.founderOnly;
  if (/\d/.test(writtenText)) return REASONS.founderOnly; // a figure, even a sample one

  return null;
}

/** About 1.4 times the written words, so the layout holds. */
export const maxLength = (original: string) => Math.max(12, Math.ceil(original.length * 1.4));

/** Why new words can't go live, or null when they can. `current` is what the slot shows now. */
export function wordsLock(newText: string, written: string, current: string): string | null {
  const t = squash(newText);
  if (!t) return "Write the new words first. A place on the page can't be left empty.";
  if (t === squash(current)) return "These are already the words on the page.";
  const max = maxLength(written);
  if (t.length > max) return `Keep it to ${max} characters or fewer, so the page's layout holds.`;
  if (/[—–―‒]|--/.test(t)) return "No long dashes. Use a comma, a colon or a full stop.";
  // what cannot be seen, such as a zero-width space pasted with the words
  if (/[\p{Cf}\p{Co}\u{115f}\u{1160}\u{2800}\u{3164}\u{ffa0}]/u.test(t))
    return "There is a hidden sign in these words. Type them here instead of pasting them.";
  if (/[·•‧⋅]/.test(t)) return "No middle dots.";
  if (/[<>{}|$\\`\u0000-\u001f\u007f]| = /.test(t))
    return "Plain words only: no < > { } | $ or = signs.";
  if (/\d/.test(t)) return "Numbers change through Claude, so every figure stays checked.";
  if (CLAIM_WORDS.test(t))
    return 'Words about the guarantee, refunds, prices or results, and the word "official", change through Claude.';
  return null;
}

/* ---------- matching a clicked text to its slot ---------- */

export type Found =
  | { ok: true; slot: Slot; written: string; current: string }
  | { ok: false; reason: string };

/**
 * The one slot on this page whose words, as the page shows them now (written, or a live change),
 * are the clicked text after whitespace folding. Every section the page shows is searched, the
 * header and footer included, and two matches are refused: it isn't clear which was meant.
 */
export function findSlot(
  path: string,
  clicked: string,
  written: ParsedCopy,
  marked: ParsedCopy,
  live: readonly LiveChange[]
): Found {
  const page = pageLock(path);
  if (page) return { ok: false, reason: page };
  const want = squash(clicked);
  if (!want) return { ok: false, reason: REASONS.notInCopy };
  const { shown, live: liveHere } = LIVE_PAGES[pagePath(path)];
  const liveByKey = new Map(live.map((c) => [slotKey(c), c]));

  type Hit = { slot: Slot; marked: string; written: string; current: string };
  const hits: Hit[] = [];
  for (const n of shown) {
    for (const s of slotsOf(n, marked.sections[n] ?? {}, written.sections[n] ?? {})) {
      const w = slotText(written.sections[n]?.[s.label], s.item, s.part) ?? "";
      const change = liveByKey.get(slotKey(s));
      const current = change && change.codeText === w ? change.newText : w;
      if (squash(current) === want) hits.push({ slot: s, marked: s.marked, written: w, current });
    }
  }
  const siteHit = Object.values(written.site).some((v) =>
    [v, ...splitItems(v), ...splitItems(v).flatMap(splitParts)].some((x) => squash(x) === want)
  );

  if (hits.length + (siteHit ? 1 : 0) > 1) return { ok: false, reason: REASONS.ambiguous };
  if (siteHit) return { ok: false, reason: REASONS.site };
  if (hits.length === 0) return { ok: false, reason: REASONS.notInCopy };
  const h = hits[0];
  const slot: Slot = {
    section: h.slot.section,
    label: h.slot.label,
    item: h.slot.item,
    part: h.slot.part,
  };
  const lock =
    slotLock(slot, h.marked, h.written) ??
    (liveHere.includes(slot.section) ? null : REASONS.sharedSection);
  if (lock) return { ok: false, reason: lock };
  return { ok: true, slot, written: h.written, current: h.current };
}

/* ---------- laying live changes over the written words ---------- */

/** True while the code's words are still the ones the change was made over. */
export const isCurrent = (c: LiveChange, written: CopySection) =>
  slotText(written[c.label], c.item, c.part) === c.codeText;

/**
 * One section's words with its live changes laid over them. A change is skipped (the written words
 * show) when the code's words changed since it was made, or when it fails the checks new words get.
 */
export function applyLive(written: CopySection, changes: readonly LiveChange[]): CopySection {
  let out: CopySection | null = null;
  for (const c of changes) {
    if (!isCurrent(c, written)) continue;
    if (wordsLock(c.newText, c.codeText, c.codeText)) continue;
    out ??= { ...written };
    out[c.label] = withSlot(out[c.label], c.item, c.part, squash(c.newText));
  }
  return out ?? written;
}

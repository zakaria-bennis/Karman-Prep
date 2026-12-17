// How site-copy.ts is read: split out of site-copy.ts to keep it under the 700-line limit.

/** "a | b | c" -> ["a", "b", "c"] */
export function list(s: string | undefined): string[] {
  return (s ?? "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
}

/** "a = b | c = d" -> [["a", "b"], ["c", "d"]] */
export function pairs(s: string | undefined): [string, string][] {
  return list(s).map((x) => {
    const [a, ...b] = x.split(" = ");
    return [a.trim(), b.join(" = ").trim()];
  });
}

export type CopySection = Record<string, string>;

/** The copy, split into numbered sections and the "## Site" words. */
export interface ParsedCopy {
  sections: Record<number, CopySection>;
  site: CopySection;
}

export function parseCopy(text: string): ParsedCopy {
  const sections: Record<number, CopySection> = {};
  const site: CopySection = {};
  let cur: CopySection | null = null;
  for (const raw of text.split("\n")) {
    const h2 = raw.match(/^##\s+(\d+|Site)\b/);
    if (h2) {
      cur = h2[1] === "Site" ? null : (sections[Number(h2[1])] = {});
      continue;
    }
    const kv = raw.match(/^\s*([a-z ]+):\s*(.*)$/i);
    if (!kv) continue;
    (cur ?? site)[kv[1].trim().toLowerCase()] = kv[2].trim();
  }
  return { sections, site };
}

/** Where a ${...} value starts and ends in the marked copy (never in the written words). */
export const FILLED_START = "\u0001";
export const FILLED_END = "\u0002";

/**
 * The tag on site-copy.ts's words. `text` is exactly what the untagged template gave; `marked` is
 * the same text with every ${...} value wrapped in FILLED_START and FILLED_END, so the words that
 * hold a price, a date or a number from offer.ts can be told apart from the plain written words
 * (src/lib/live-words/slots.ts locks them).
 */
export function copyWithFills(
  strings: TemplateStringsArray,
  ...values: unknown[]
): { text: string; marked: string } {
  let text = strings[0];
  let marked = strings[0];
  values.forEach((v, i) => {
    text += String(v) + strings[i + 1];
    marked += FILLED_START + String(v) + FILLED_END + strings[i + 1];
  });
  return { text, marked };
}

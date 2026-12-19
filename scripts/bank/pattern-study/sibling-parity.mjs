// Pattern study (2026-11-29): does each sibling keep its parent's measurable shape? Prints, per sibling,
// words vs parent words, sentence count, colons/semicolons, and capitalized names (a rough proxy for a
// named source). Siblings in blind rounds came out shorter and dropped the parent's source and evidence
// sentence. Usage: node sibling-parity.mjs <parents.jsonl> <siblings.jsonl>  (exit 1 if any sibling is off)
import { readFileSync } from "node:fs";
const rd = (f) =>
  readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
const [pf, sf] = process.argv.slice(2);
const P = rd(pf);
const S = rd(sf);
const stem = (t) => String(t).split(/\n\n(?=Which choice|What|Based on)/)[0];
const shape = (t) => {
  const s = stem(t);
  const words = (s.match(/[A-Za-z0-9'’-]+/g) || []).length;
  const sentences = (s.match(/[.!?](\s|$)/g) || []).length;
  const colons = (s.match(/[:;]/g) || []).length;
  const names = (s.match(/(?<![.!?]\s|^)\b[A-Z][a-z]{2,}/g) || []).length;
  return { words, sentences, colons, names };
};
let bad = 0;
for (const s of S) {
  const p = P[s.parent - 1];
  if (!p) continue;
  const a = shape(p.question);
  const b = shape(s.question_text);
  const off = [];
  if (Math.abs(b.words - a.words) > Math.max(4, 0.1 * a.words))
    off.push(`words ${b.words} vs ${a.words}`);
  if (b.sentences !== a.sentences) off.push(`sentences ${b.sentences} vs ${a.sentences}`);
  if (a.colons > 0 && b.colons === 0) off.push("parent has a colon/semicolon, sibling none");
  if (a.names >= 2 && b.names < Math.ceil(a.names / 2)) off.push(`names ${b.names} vs ${a.names}`);
  if (off.length) bad++;
  console.log(`parent ${s.parent} sib ${s.sib}: ${off.length ? "OFF " + off.join("; ") : "ok"}`);
}
process.exit(bad ? 1 : 0);

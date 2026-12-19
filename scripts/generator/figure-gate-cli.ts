/*
 * Run the FIGURE gate (figure-gate.ts) over a file of drafts against their real sources.
 *   npx tsx scripts/generator/figure-gate-cli.ts <drafts.jsonl> <reals.jsonl> <out.jsonl>
 * drafts: { slot, source, question_text, choices: [{ letter, text }], figure_spec }
 * reals:  { id, question_text, choices: [{ text }], figure_spec }
 * Writes one line per draft: { slot, pass, why[] } and prints counts only (no question text).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { figureGate } from "./figure-gate";

const [draftsF, realsF, outF] = process.argv.slice(2);
if (!draftsF || !realsF || !outF)
  throw new Error("usage: figure-gate-cli.ts <drafts.jsonl> <reals.jsonl> <out.jsonl>");
const rd = (f: string) =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
type Q = {
  slot?: string;
  id?: string;
  source?: string;
  question_text: string;
  choices?: { text?: string }[];
  figure_spec?: unknown;
};
const reals = new Map((rd(realsF) as Q[]).map((r) => [r.id!, r]));
const text = (q: Q) => [q.question_text, ...(q.choices ?? []).map((c) => c.text ?? "")].join(" ");
const out = (rd(draftsF) as Q[]).map((d) => {
  const s = reals.get(String(d.source));
  if (!s) return { slot: d.slot, pass: false, why: ["source not found"] };
  if (d.figure_spec == null) return { slot: d.slot, pass: false, why: ["no figure_spec"] };
  const why = figureGate({
    text: text(d),
    spec: d.figure_spec,
    sourceText: text(s),
    sourceSpec: s.figure_spec,
  });
  return { slot: d.slot, pass: why.length === 0, why };
});
writeFileSync(outF, out.map((o) => JSON.stringify(o)).join("\n") + "\n");
console.log(`figure gate: ${out.filter((o) => o.pass).length} of ${out.length} pass; ${outF}`);

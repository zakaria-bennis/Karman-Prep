/*
 * Run the structure-changed code check (frame-check.ts) over a file of drafts.
 *   npx tsx scripts/generator/frame-check-cli.ts <skill72> <drafts.jsonl> <reals.jsonl> <out.jsonl>
 * drafts: { slot, source, frame_from, change, question_text, figure_spec? }
 * reals:  { id, pool, origin, skill72, question_text }
 * Writes one line per draft: { slot, pass, ask, why[] } and prints counts only (no question text).
 * With --pairs instead of a drafts file, prints how many (A, B) pairs each change type could use.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { askOf, frameProblems, type FrameDraft, type FrameReal } from "./frame-check";

const [skill, draftsF, realsF, outF] = process.argv.slice(2);
if (!skill || !draftsF || !realsF)
  throw new Error(
    "usage: frame-check-cli.ts <skill72> <drafts.jsonl|--pairs> <reals.jsonl> [out.jsonl]"
  );
const rd = (f: string) =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const reals = new Map((rd(realsF) as FrameReal[]).map((r) => [r.id, r]));

if (draftsF === "--pairs") {
  const pool = [...reals.values()].filter(
    (r) =>
      r.origin === "original" &&
      r.pool === "practice" &&
      (Array.isArray(r.skill72) ? r.skill72.includes(skill) : r.skill72 === skill)
  );
  const asks: Record<string, number> = {};
  for (const r of pool) asks[askOf(r.question_text)] = (asks[askOf(r.question_text)] ?? 0) + 1;
  let same = 0;
  let other = 0;
  for (const a of pool)
    for (const b of pool) {
      if (a.id === b.id) continue;
      if (askOf(a.question_text) === askOf(b.question_text)) same++;
      else other++;
    }
  console.log(
    JSON.stringify({
      practice_originals: pool.length,
      asks,
      ordered_pairs_same_ask: same,
      ordered_pairs_other_ask: other,
    })
  );
  process.exit(0);
}
if (!outF) throw new Error("out.jsonl is required");
const out = (rd(draftsF) as FrameDraft[]).map((d) => {
  const why = frameProblems(d, skill, reals);
  return { slot: d.slot, pass: why.length === 0, ask: askOf(d.question_text), why };
});
writeFileSync(outF, out.map((o) => JSON.stringify(o)).join("\n") + "\n");
const failed = out.filter((o) => !o.pass);
console.log(`frame check: ${out.length - failed.length} pass, ${failed.length} fail`);
for (const f of failed) console.log(`  ${f.slot}: ${f.why.join("; ")}`);

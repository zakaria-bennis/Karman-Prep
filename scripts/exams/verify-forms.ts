/*
 * Read only. The stored exams as they are now, checked against the rules (src/lib/exams/rebuild.ts): per
 * exam, Reading and Writing and Math modules out of the real order, modules with a block outside its
 * range or typed answers outside the range; any question or family twice; the held check (held
 * questions exactly the exams' questions); and the Practice plan's set (5,000, none held). Run after a
 * rebuild to print the "after" table from the database itself.
 *
 *   npx tsx --env-file=.env.local scripts/exams/verify-forms.ts
 *   ... --pool <file.json>   reuse a pool saved by build-forms.ts
 *
 * Prints ids and counts only.
 */
import { readFileSync } from "node:fs";
import { checkModules, duplicateProblems, type ModuleCheck } from "@/lib/exams/rebuild";
import type { EngineItem } from "@/lib/sat-engine/params";
import { attachTypes, familiesOf, loadPool, poolWithMeta, type PoolItem } from "./bank-pool";
import { heldAndPractice, heldProblems, readStored } from "./forms-store";

const args = process.argv.slice(2);
const poolFile = args.includes("--pool") ? args[args.indexOf("--pool") + 1] : null;

async function main() {
  const raw = poolFile
    ? (JSON.parse(readFileSync(poolFile, "utf8")) as Omit<PoolItem, "confirmed" | "original">[])
    : await loadPool();
  const pool = await attachTypes((await poolWithMeta(raw)).pool);
  const byId = new Map<string, EngineItem>(pool.map((item) => [item.id, item]));
  const stored = await readStored();
  const checks = checkModules(stored.items, byId);
  const forms = [...new Set(stored.items.map((r) => r.form))].sort((a, b) => a - b);
  const count = (list: readonly ModuleCheck[], f: (c: ModuleCheck) => boolean) =>
    list.filter(f).length;

  console.log(`stored: ${forms.length} exams, ${stored.items.length} questions`);
  console.log(
    "exam | RW out of order | Math out of order | block outside range | typed outside | problems"
  );
  for (const form of forms) {
    const mine = checks.filter((c) => c.form === form);
    console.log(
      `${form} | ${count(mine, (c) => c.section === "reading" && c.outOfOrder > 0)} of 3 | ${count(mine, (c) => c.section === "math" && c.outOfOrder > 0)} of 3 | ${count(mine, (c) => c.outsideRange.length > 0)} | ${count(mine, (c) => c.problems.some((p) => p.endsWith("typed answers")))} | ${mine.reduce((n, c) => n + c.problems.length, 0)}`
    );
  }
  const reading = checks.filter((c) => c.section === "reading");
  const math = checks.filter((c) => c.section === "math");
  console.log(
    `total: RW out of order ${count(reading, (c) => c.outOfOrder > 0)} of ${reading.length}; Math out of order ${count(math, (c) => c.outOfOrder > 0)} of ${math.length}; block outside range ${count(checks, (c) => c.outsideRange.length > 0)}; typed outside ${count(math, (c) => c.problems.some((p) => p.endsWith("typed answers")))}`
  );

  // An exam built before the skill list grew (2026-12-25) was put in order by the skills of its day. 16 of
  // its questions now belong to another Reading and Writing block and 27 to another Math domain, so its
  // modules can be reported here. What a student sits has not changed, and scoring does not read the tag.
  console.log(
    "exams built before 2026-12-25 follow the older skill list: see the note in this file"
  );

  const families = await familiesOf(stored.items.map((r) => r.question_id));
  const duplicates = duplicateProblems(stored.items, (id) => families.get(id));
  console.log(`questions or families twice: ${duplicates.length}`);
  for (const d of duplicates.slice(0, 20)) console.log(`  ${d}`);

  const { held, practice } = await heldAndPractice();
  const odd = heldProblems(stored, held);
  console.log(
    `held check: ${held.length} held, ${stored.items.length} in the exams; ${odd.length ? odd.join("; ") : "they match"}`
  );
  const heldIds = new Set(held.map((r) => r.id));
  console.log(
    `Practice plan's set: ${practice.length} marked, ${practice.filter((id) => heldIds.has(id)).length} of them held for an exam`
  );
  const open = stored.sittings.filter((s) => s.completedAt === null);
  console.log(
    `sittings: ${stored.sittings.length} (${open.length} in progress: ${open.map((s) => `${s.id} on exam ${s.form}`).join(", ") || "none"})`
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

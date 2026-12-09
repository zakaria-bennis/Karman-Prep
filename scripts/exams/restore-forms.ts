/*
 * Puts back the exams a build-forms.ts --write changed, exactly as its backup saved them: each exam's
 * questions in order, the questions they hold ('test' scored, 'tryout' trial; the questions the write
 * brought in go back to 'practice'), and the Practice plan's set.
 *
 *   npx tsx --env-file=.env.local scripts/exams/restore-forms.ts scripts/exams/out/backup-forms-<time>.json          # report only
 *   npx tsx --env-file=.env.local scripts/exams/restore-forms.ts scripts/exams/out/backup-forms-<time>.json --write  # restore
 *   ... --forms 1-20   choose the exams (default: the ones the write changed, "touched" in the backup)
 *   ... --write-via-cli   restore through `supabase db query -f` (live: its API stops a call after 8 s)
 *
 * Only the chosen exams are put back, so an exam the write did not change (the placement exam while a
 * student is sitting it) never blocks an undo. One database step (public.exam_forms_replace): all of it
 * or none of it; it refuses while a chosen exam has a sitting in progress. Finished sittings keep their
 * results and answers. Prints ids and counts only.
 */
import { readFileSync } from "node:fs";
import type { FormItemRow } from "@/lib/exams/rebuild";
import {
  heldAndPractice,
  heldProblems,
  readStored,
  replaceForms,
  replaceFormsViaCli,
} from "./forms-store";

type Backup = {
  at: string;
  touched?: number[];
  forms: { form: number; level: string; seed: string; report: unknown; built_at?: string }[];
  items: FormItemRow[];
  pools: { id: string; pool: string }[];
  practicePlan: string[];
};

const args = process.argv.slice(2);
const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--forms");
const viaCli = args.includes("--write-via-cli");
const write = args.includes("--write") || viaCli;
const formsArg = args.includes("--forms") ? args[args.indexOf("--forms") + 1] : null;

/** "1-20", "3,5,99" or "1-20,99" to exam numbers. */
function parseForms(text: string): number[] {
  const out = new Set<number>();
  for (const part of text.split(",")) {
    const [a, b] = part.split("-").map((n) => Number(n.trim()));
    if (!Number.isInteger(a) || (b !== undefined && !Number.isInteger(b)))
      throw new Error(`--forms: "${text}" is not a list of exam numbers`);
    for (let n = a; n <= (b ?? a); n++) out.add(n);
  }
  return [...out].sort((x, y) => x - y);
}

async function main() {
  if (!file)
    throw new Error("usage: restore-forms.ts <backup-forms-….json> [--forms 1-20] [--write]");
  const backup = JSON.parse(readFileSync(file, "utf8")) as Backup;
  if (!Array.isArray(backup.forms) || !Array.isArray(backup.items) || !backup.forms.length)
    throw new Error("not a build-forms backup: no forms or items");
  const chosen = formsArg
    ? parseForms(formsArg)
    : (backup.touched ?? backup.forms.map((f) => f.form));
  const missing = chosen.filter((form) => !backup.forms.some((f) => f.form === form));
  if (missing.length) throw new Error(`the backup holds no exam ${missing.join(", ")}`);
  const forms = backup.forms.filter((f) => chosen.includes(f.form));
  const items = backup.items.filter((row) => chosen.includes(row.form));

  const stored = await readStored();
  const slot = (r: FormItemRow) =>
    `${r.form}|${r.section}|${r.module}|${r.position}|${r.question_id}|${r.trial}`;
  const saved = new Set(items.map(slot));
  console.log(
    `backup of ${backup.at}: putting back exams ${chosen.join(", ")} (${items.length} questions) and the Practice plan's set (${backup.practicePlan.length})`
  );
  for (const form of chosen) {
    const current = stored.items.filter((r) => r.form === form);
    const same = current.filter((r) => saved.has(slot(r))).length;
    const want = items.filter((r) => r.form === form).length;
    console.log(
      `  exam ${form}: ${same} of ${want} questions already in place, ${current.length - same} would be removed`
    );
  }
  const { held } = await heldAndPractice();
  const odd = heldProblems(stored, held);
  console.log(
    `  held check: ${held.length} held, ${stored.items.length} in the stored exams; ${odd.length ? odd.join("; ") : "they match"}`
  );
  const busy = stored.sittings.filter((s) => s.completedAt === null && chosen.includes(s.form));
  for (const s of busy) console.log(`  sitting ${s.id} is in progress on exam ${s.form}`);
  if (!write) {
    console.log("report only; add --write to restore");
    return;
  }
  if (busy.length) throw new Error("refused: a chosen exam has a sitting in progress");
  const heads = forms.map(({ form, level, seed, report, built_at }) => ({
    form,
    level,
    seed,
    report,
    built_at,
  }));
  if (viaCli) {
    await replaceFormsViaCli(stored, heads, items, backup.practicePlan);
    console.log(`restored ${heads.length} exams, ${items.length} questions`);
    return;
  }
  const result = await replaceForms(heads, items, backup.practicePlan);
  console.log(`restored ${result.forms} exams, ${result.items} questions`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

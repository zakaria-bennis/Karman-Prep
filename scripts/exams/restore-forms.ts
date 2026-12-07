/*
 * Puts the stored exams back exactly as a backup made by build-forms.ts --write saved them: every exam in
 * the backup with its questions in order, the questions they hold ('test' scored, 'tryout' trial, any
 * other held question back to 'practice'), and the Practice plan's set.
 *
 *   npx tsx --env-file=.env.local scripts/exams/restore-forms.ts scripts/exams/out/backup-forms-<time>.json          # report only
 *   npx tsx --env-file=.env.local scripts/exams/restore-forms.ts scripts/exams/out/backup-forms-<time>.json --write  # restore
 *
 * One database step (public.exam_forms_replace): all of it or none of it. It refuses while any exam in
 * the backup has a sitting in progress. Finished sittings keep their results and answers. An exam built
 * after the backup and not in it is left as it is. Prints ids and counts only.
 */
import { readFileSync } from "node:fs";
import type { FormItemRow } from "@/lib/exams/rebuild";
import { db } from "./bank-pool";

type Backup = {
  at: string;
  forms: { form: number; level: string; seed: string; report: unknown }[];
  items: FormItemRow[];
  pools: { id: string; pool: string }[];
  practicePlan: string[];
};

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const write = args.includes("--write");

async function readAll<T>(table: string, columns: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let query = db.from(table as never).select(columns);
    for (const column of order.split(",")) query = query.order(column as never);
    const { data, error } = await query.range(from, from + 999);
    if (error) throw new Error(`${table} could not be read: ${error.message}`);
    out.push(...((data ?? []) as unknown as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function main() {
  if (!file) throw new Error("usage: restore-forms.ts <backup-forms-….json> [--write]");
  const backup = JSON.parse(readFileSync(file, "utf8")) as Backup;
  if (!Array.isArray(backup.forms) || !Array.isArray(backup.items) || !backup.forms.length)
    throw new Error("not a build-forms backup: no forms or items");
  const forms = backup.forms.map((f) => f.form);
  if (backup.items.some((row) => !forms.includes(row.form)))
    throw new Error("the backup names questions of an exam it does not hold");

  const now = await readAll<FormItemRow>(
    "exam_form_items",
    "form, section, module, position, question_id, trial",
    "form,section,module,position"
  );
  const sittings = await readAll<{ id: string; form: number; completed_at: string | null }>(
    "exam_sittings",
    "id, form, completed_at",
    "started_at"
  );
  const slot = (r: FormItemRow) =>
    `${r.form}|${r.section}|${r.module}|${r.position}|${r.question_id}|${r.trial}`;
  const saved = new Set(backup.items.map(slot));
  console.log(
    `backup of ${backup.at}: ${forms.length} exams, ${backup.items.length} questions, ${backup.pools.length} held, ${backup.practicePlan.length} in the Practice plan's set`
  );
  for (const form of forms) {
    const current = now.filter((r) => r.form === form);
    const same = current.filter((r) => saved.has(slot(r))).length;
    const want = backup.items.filter((r) => r.form === form).length;
    console.log(
      `  exam ${form}: ${same} of ${want} questions already in place, ${current.length - same} would be removed`
    );
  }
  const busy = sittings.filter((s) => s.completed_at === null && forms.includes(s.form));
  for (const s of busy) console.log(`  sitting ${s.id} is in progress on exam ${s.form}`);
  if (!write) {
    console.log("report only; add --write to restore");
    return;
  }
  if (busy.length) throw new Error("refused: an exam in the backup has a sitting in progress");
  const { data, error } = await db.rpc(
    "exam_forms_replace" as never,
    {
      p_forms: backup.forms.map(({ form, level, seed, report }) => ({ form, level, seed, report })),
      p_items: backup.items,
      p_practice_plan: backup.practicePlan,
    } as never
  );
  if (error) throw new Error(`nothing was restored: ${error.message}`);
  console.log(`restored: ${JSON.stringify(data)}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

/*
 * The stored exams on the database side, shared by build-forms.ts and restore-forms.ts: reading them
 * and every sitting, the held check, the backup, and the one-step swap (public.exam_forms_replace,
 * migration 20261206090000), through the API or, for the live database, through the Supabase CLI
 * (no 8-second limit; first live attempt timed out through the API, 2026-12-07). Never run in the app.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import type { FormItemRow, SittingState } from "@/lib/exams/rebuild";
import { replaceFormsSql, type FormHead } from "@/lib/exams/replace-sql";
import type { FormLevel } from "@/lib/sat-engine/blueprint";
import { db } from "./bank-pool";
import { runSqlFile } from "./sql-cli";

const OUT = path.join(process.cwd(), "scripts/exams/out");

export type Stored = {
  forms: { form: number; level: string; seed: string; report: unknown; built_at: string }[];
  items: FormItemRow[];
  sittings: (SittingState & { id: string; startedAt: string })[];
};

/** The stored exams and every sitting (read only). */
export async function readStored(): Promise<Stored> {
  const forms = await all<Stored["forms"][number]>(
    "exam_forms",
    "form, level, seed, report, built_at",
    "form"
  );
  const items = await all<FormItemRow>(
    "exam_form_items",
    "form, section, module, position, question_id, trial",
    "form,section,module,position"
  );
  const sittings = await all<{
    id: string;
    form: number;
    started_at: string;
    completed_at: string | null;
  }>("exam_sittings", "id, form, started_at, completed_at", "started_at");
  return {
    forms,
    items,
    sittings: sittings.map((s) => ({
      id: s.id,
      form: s.form,
      startedAt: s.started_at,
      completedAt: s.completed_at,
    })),
  };
}

/** A read that may hit the live database's 8-second limit: tried up to three times. */
export async function read<T>(
  label: string,
  once: () => PromiseLike<{ data: T | null; error: { message: string } | null }>
) {
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await once();
    if (!error) return data;
    if (attempt >= 3 || !/timeout/i.test(error.message))
      throw new Error(`${label} could not be read: ${error.message}`);
    console.log(`  ${label}: read timed out, trying again (${attempt + 1} of 3)`);
  }
}

/** Every held question's pool and the Practice plan's set, read only (for the backup). */
export async function heldAndPractice() {
  const held: { id: string; pool: string }[] = [];
  const practice: string[] = [];
  for (let from = 0; ; from += 1000) {
    const data = await read("held questions", () =>
      db
        .from("quiz_questions")
        .select("id, pool")
        .in("pool" as never, ["test", "tryout"] as never)
        .order("id")
        .range(from, from + 999)
    );
    held.push(...((data ?? []) as unknown as { id: string; pool: string }[]));
    if (!data || data.length < 1000) break;
  }
  for (let from = 0; ; from += 1000) {
    const data = await read("the Practice plan's set", () =>
      db
        .from("quiz_questions")
        .select("id")
        .eq("practice_plan" as never, true as never)
        .order("id")
        .range(from, from + 999)
    );
    practice.push(...((data ?? []) as unknown as { id: string }[]).map((row) => row.id));
    if (!data || data.length < 1000) break;
  }
  return { held, practice };
}

/**
 * Saves every stored exam, the held questions' pools and the Practice plan's set before a write, so
 * scripts/exams/restore-forms.ts can put them back exactly.
 */
export async function backup(
  stored: Stored,
  label: string,
  touched: readonly number[],
  { held, practice }: Awaited<ReturnType<typeof heldAndPractice>>
): Promise<string> {
  const at = new Date().toISOString();
  const file = path.join(OUT, `backup-forms-${at.replace(/[:.]/g, "-")}.json`);
  writeFileSync(
    file,
    JSON.stringify({
      at,
      note: `Every stored exam, held pools and the Practice plan's set before build-forms.ts ${label}. Restore: scripts/exams/restore-forms.ts <this file> --write (puts back the exams in "touched")`,
      touched,
      forms: stored.forms,
      items: stored.items,
      pools: held,
      practicePlan: practice,
    })
  );
  console.log(
    `backup: ${file} (${stored.forms.length} exams, ${stored.items.length} questions, ${held.length} held, ${practice.length} in the Practice plan's set)`
  );
  return file;
}

/**
 * The questions held today ('test' or 'tryout') must be exactly the stored exams' questions, each in the
 * right pool ('tryout' for trial). Anything else means something other than the exams holds questions,
 * and a write would not know what to give back: the write stops.
 */
export function heldProblems(
  stored: Stored,
  held: readonly { id: string; pool: string }[]
): string[] {
  const pools = new Map(held.map((row) => [row.id, row.pool]));
  const inExams = new Set(stored.items.map((row) => row.question_id));
  const wrong = stored.items.filter(
    (row) => pools.get(row.question_id) !== (row.trial ? "tryout" : "test")
  );
  const extra = held.filter((row) => !inExams.has(row.id));
  const problems: string[] = [];
  if (held.length !== stored.items.length)
    problems.push(`${held.length} questions held, ${stored.items.length} in the stored exams`);
  if (wrong.length)
    problems.push(
      `${wrong.length} exam questions not held in the right pool: ${wrong
        .slice(0, 10)
        .map((r) => r.question_id)
        .join(" ")}`
    );
  if (extra.length)
    problems.push(
      `${extra.length} questions held by no exam: ${extra
        .slice(0, 10)
        .map((r) => r.id)
        .join(" ")}`
    );
  return problems;
}

/** Prints the held check in a report-only run too (read only). */
export async function reportHeld(stored: Stored) {
  const { held } = await heldAndPractice();
  const problems = heldProblems(stored, held);
  console.log(
    `  held check: ${held.length} held, ${stored.items.length} in the stored exams; ${problems.length ? problems.join("; ") : "they match"}`
  );
}

/**
 * Writes: checks what is held, saves the backup, swaps the exams in one step, then re-picks the
 * Practice plan's set. Says "done" only when all of it has run.
 */
export async function commit(
  stored: Stored,
  label: string,
  forms: { form: number; level: FormLevel; seed: string; report: unknown }[],
  items: readonly FormItemRow[],
  via: "api" | "cli" = "api"
) {
  const saved = await heldAndPractice();
  const problems = heldProblems(stored, saved.held);
  console.log(`held check: ${saved.held.length} held, ${stored.items.length} in the stored exams`);
  if (problems.length) throw new Error(`refused, nothing written: ${problems.join("; ")}`);
  const file = await backup(
    stored,
    label,
    forms.map((f) => f.form),
    saved
  );
  if (via === "cli") await replaceFormsViaCli(stored, forms, items);
  else await replaceForms(forms, items);
  console.log("re-picking the Practice plan's set (mark-practice-plan.ts --write)…");
  const run = spawnSync("npx", ["tsx", "scripts/exams/mark-practice-plan.ts", "--write"], {
    stdio: "inherit",
    env: process.env,
  });
  if (run.status !== 0)
    throw new Error(
      `the exams are written, but the Practice plan's set was not re-picked: run scripts/exams/mark-practice-plan.ts --write now (undo everything: restore-forms.ts ${file} --write)`
    );
  console.log(`done. Backup: ${file}`);
}

/**
 * Replaces the given exams in one database step (public.exam_forms_replace); refused while in use.
 * `practicePlan` (restore only) sets the Practice plan's set to exactly those ids in the same step.
 */
export async function replaceForms(
  forms: { form: number; level: string; seed: string; report: unknown; built_at?: string }[],
  items: readonly FormItemRow[],
  practicePlan?: readonly string[]
) {
  const { data, error } = await db.rpc(
    "exam_forms_replace" as never,
    {
      p_forms: forms,
      p_items: items,
      ...(practicePlan ? { p_practice_plan: practicePlan } : {}),
    } as never
  );
  if (error) throw new Error(`the exams were not changed: ${error.message}`);
  console.log(`stored: ${JSON.stringify(data)}`);
  return data as { forms: number; items: number; held: number; released: number };
}

const slot = (r: FormItemRow) =>
  `${r.form}|${r.section}|${r.module}|${r.position}|${r.question_id}|${r.trial}`;

/**
 * Reads the database after a swap to learn what happened, whatever the CLI printed: "written" when the
 * named exams hold exactly the new questions, "unchanged" when they still hold the old ones, otherwise
 * "other" (stop and look).
 */
export async function swapOutcome(
  before: Stored,
  forms: readonly number[],
  items: readonly FormItemRow[]
): Promise<"written" | "unchanged" | "other"> {
  const now = await readStored();
  const of = (rows: readonly FormItemRow[]) =>
    rows
      .filter((r) => forms.includes(r.form))
      .map(slot)
      .sort()
      .join("\n");
  const current = of(now.items);
  if (current === of(items)) return "written";
  if (current === of(before.items)) return "unchanged";
  return "other";
}

/**
 * The same one-step swap as replaceForms, run as one SQL call through the Supabase CLI. Then reads the
 * database to learn whether it committed: written, nothing changed (throws), or something else (throws:
 * stop, do not rerun).
 */
export async function replaceFormsViaCli(
  before: Stored,
  forms: FormHead[],
  items: readonly FormItemRow[],
  practicePlan?: readonly string[]
) {
  const sql = replaceFormsSql(forms, items, practicePlan);
  console.log(`swap through the CLI: ${forms.length} exams, ${items.length} questions…`);
  const run = runSqlFile(sql, "exam-forms-replace");
  console.log(
    `  CLI: exit ${run.status ?? "none"}${run.timedOut ? " (stopped waiting)" : ""} after ${Math.round(run.ms / 1000)} s; file ${run.file}`
  );
  const printed = `${run.stdout}\n${run.stderr}`.trim();
  if (printed) console.log(`  CLI printed: ${printed.slice(0, 1500)}`);
  const outcome = await swapOutcome(
    before,
    forms.map((f) => f.form),
    items
  );
  console.log(`  database after the swap: ${outcome}`);
  if (outcome === "unchanged")
    throw new Error(
      run.timedOut
        ? "STOP: the CLI did not answer and the exams read back unchanged; the call may still be running: read again in a few minutes before doing anything"
        : "the exams were not changed (read back from the database)"
    );
  if (outcome === "other")
    throw new Error(
      "STOP: the exams hold neither the old nor the new questions; look before doing anything"
    );
}

/** Every row of a table, read a thousand at a time (the API returns no more in one go). */
export async function all<T>(table: string, columns: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const data = await read(table, () => {
      let query = db.from(table as never).select(columns);
      for (const column of order.split(",")) query = query.order(column as never);
      return query.range(from, from + 999);
    });
    out.push(...((data ?? []) as unknown as T[]));
    if (!data || data.length < 1000) return out;
  }
}

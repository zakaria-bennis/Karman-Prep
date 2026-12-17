/*
 * The one SQL call that swaps exams, as a file for `supabase db query -f` (scripts/exams/forms-store.ts,
 * --write-via-cli). Through the API a call stops after 8 seconds; the swap takes longer on the live
 * database (first attempt, 2026-12-07), so it goes through the CLI, which has no such limit.
 *
 * The file is ONE statement, a single call of public.exam_forms_replace, so the swap is one transaction:
 * all of it or none of it. The CLI refuses a file with several statements ("cannot insert multiple
 * commands into a prepared statement", local test 2026-12-07), so no `set` line can go first: on live
 * the CLI's connection has statement_timeout 2min (read 2026-12-07), and that bounds the call. The
 * payloads are dollar-quoted JSON, refused if the quote could close early; the Practice plan's ids
 * (restore only) must all be uuids.
 */
import type { FormItemRow } from "./rebuild";

export type FormHead = {
  form: number;
  level: string;
  seed: string;
  report: unknown;
  built_at?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `text` between dollar quotes tagged `tag`, refused when it holds the closing quote. */
function dollar(tag: string, text: string): string {
  const quote = `$${tag}$`;
  if (text.includes(quote))
    throw new Error(`the payload holds ${quote}; refusing to build the SQL`);
  return `${quote}${text}${quote}`;
}

export function replaceFormsSql(
  forms: readonly FormHead[],
  items: readonly FormItemRow[],
  practicePlan?: readonly string[]
): string {
  if (!forms.length) throw new Error("no exams to replace");
  const named = new Set(forms.map((f) => f.form));
  if (items.some((row) => !named.has(row.form)))
    throw new Error("an item names an exam that is not being replaced");
  if (items.some((row) => !UUID.test(row.question_id)))
    throw new Error("an item's question id is not a uuid");
  const args = [
    `${dollar("exam_forms", JSON.stringify(forms))}::jsonb`,
    `${dollar("exam_items", JSON.stringify(items))}::jsonb`,
  ];
  if (practicePlan) {
    const bad = practicePlan.find((id) => !UUID.test(id));
    if (bad !== undefined) throw new Error("a Practice plan id is not a uuid");
    args.push(`'{${practicePlan.join(",")}}'::uuid[]`);
  }
  return `select public.exam_forms_replace(\n  ${args.join(",\n  ")}\n) as result;\n`;
}

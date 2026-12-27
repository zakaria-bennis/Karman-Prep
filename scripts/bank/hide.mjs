// Takes broken live questions off the site through the admin's own flag path (import_status =
// needs_review makes is_live false; the admin's accept action brings them back). Keeps the old rows,
// changes no words and no key. The founder allows this without asking, and gets the list.
// Usage: node scripts/bank/hide.mjs <hide.json: [{id, why}]> <backup-dir> [--write]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "./db.mjs";

const [file, backup] = process.argv.slice(2);
const write = process.argv.includes("--write");
if (!backup) throw new Error("usage: hide.mjs <hide.json> <backup-dir> [--write]");
const list = JSON.parse(readFileSync(file, "utf8"));
const { data: rows, error } = await db
  .from("quiz_questions")
  .select("*")
  .in(
    "id",
    list.map((l) => l.id)
  );
if (error) throw new Error(error.message);
for (const { id, why } of list) {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`${id}: not in the bank`);
  console.log(id.slice(0, 8), row.is_live ? "live" : "hidden already", "|", why);
}
if (write) {
  const kept = join(backup, "before.json");
  if (existsSync(kept)) throw new Error(`${kept} is there already: name a fresh folder`);
  mkdirSync(backup, { recursive: true });
  writeFileSync(kept, JSON.stringify(rows, null, 1));
  for (const { id, why } of list) {
    const { data, error: failed } = await db
      .from("quiz_questions")
      .update({
        import_status: "needs_review",
        import_flag_type: "partial_emit",
        import_flag_reason: `bank 2026-12-24: ${why}`.slice(0, 480),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("is_live", true)
      .select("id, is_live");
    if (failed) throw new Error(failed.message);
    console.log(id.slice(0, 8), data[0]?.is_live === false ? "hidden" : "NOT hidden");
  }
}

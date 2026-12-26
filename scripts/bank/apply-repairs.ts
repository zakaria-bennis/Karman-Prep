/*
 * Writes approved repairs to the question bank (founder, 2026-12-24: "Yep, repair them", for the
 * 13 he was shown). Reads all-repairs.json, takes only the questions named, and only their repairs
 * of the kinds named. Saves the rows as they were, changes nothing unless every old text stands
 * exactly once where the repair says, guards each write on the old value, and reads each one back.
 *
 *   npx tsx scripts/bank/apply-repairs.ts <all-repairs.json> <kind,kind> <backup-dir> <id8,id8,...> [--write]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";

type Json = Record<string, unknown>;
type Repair = {
  id: string;
  kind: string;
  field: string;
  old: unknown;
  new: unknown;
  sure: boolean;
};

const [file, kindList, backup, idList] = process.argv.slice(2);
const write = process.argv.includes("--write");
if (!idList || idList.startsWith("--")) throw new Error("usage: see the top of this file");
for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim().replace(/^(['"])(.*)\1$/, "$2");
}
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);
const FIELDS = [
  "passage",
  "passage_intro",
  "question_text",
  "figure_spec",
  "figure_table_data",
  "figure_kind",
];
const empty = (v: unknown) => v === null || v === undefined || v === "";

/** Puts one repair on a copy of the row; throws when the old value is not there exactly once. */
function put(row: Json, r: Repair) {
  const path = [...r.field.matchAll(/([^.[\]]+)|\[(\d+)\]/g)].map((m) => m[1] ?? Number(m[2]));
  if (!FIELDS.includes(String(path[0])))
    throw new Error(`${r.id} ${r.field}: not a field of this tool`);
  let at = row as Record<string | number, unknown>;
  for (const k of path.slice(0, -1)) at = at[k] as typeof at;
  const last = path[path.length - 1];
  const now = at[last];
  if (typeof now === "string" && typeof r.old === "string" && r.old) {
    if (now.split(r.old).length !== 2)
      throw new Error(`${r.id} ${r.field}: old words not there once`);
    at[last] = now.replace(r.old, () => String(r.new));
  } else {
    if (!isDeepStrictEqual(now, r.old) && !(empty(now) && empty(r.old)))
      throw new Error(`${r.id} ${r.field}: the stored value is another one`);
    if (r.new === null && path.length > 1) delete at[last];
    else at[last] = r.new;
  }
}

async function main() {
  const kinds = kindList.split(",");
  const all = (JSON.parse(readFileSync(file, "utf8")) as { repairs: Repair[] }).repairs;
  const picked = idList.split(",").map((short) => {
    const rs = all.filter((r) => r.id.startsWith(short) && kinds.includes(r.kind));
    if (!rs.length || new Set(rs.map((r) => r.id)).size !== 1)
      throw new Error(`${short}: no repairs`);
    if (rs.some((r) => !r.sure)) throw new Error(`${short}: a repair is not sure`);
    return { id: rs[0].id, rs };
  });
  const { data, error } = await db
    .from("quiz_questions")
    .select("*")
    .in(
      "id",
      picked.map((p) => p.id)
    );
  if (error) throw new Error(error.message);
  const rows = new Map((data as Json[]).map((r) => [String(r.id), r]));
  const plan = picked.map(({ id, rs }) => {
    const before = rows.get(id);
    if (!before) throw new Error(`${id}: not in the bank`);
    const after = structuredClone(before);
    for (const r of rs) put(after, r);
    const changed = FIELDS.filter((f) => !isDeepStrictEqual(before[f], after[f]));
    return { id, before, after, changed };
  });
  for (const p of plan)
    console.log(p.id.slice(0, 8), "live:", p.before.is_live, p.changed.join(" "));
  if (!write) return console.log(`dry run: ${plan.length} questions fit; nothing written`);
  const kept = join(backup, "before.json");
  if (existsSync(kept)) throw new Error(`${kept} is there already: name a fresh folder`);
  mkdirSync(backup, { recursive: true });
  writeFileSync(
    kept,
    JSON.stringify(
      plan.map((p) => p.before),
      null,
      1
    )
  );
  for (const p of plan) {
    const values = Object.fromEntries(p.changed.map((f) => [f, p.after[f]]));
    const { data: got, error: failed } = await db
      .from("quiz_questions")
      .update(values)
      .eq("id", p.id)
      .eq("question_text", p.before.question_text as string)
      .select(FIELDS.join(","));
    const read = got?.[0] as unknown as Json | undefined;
    if (failed || !read || !p.changed.every((f) => isDeepStrictEqual(read[f], p.after[f])))
      throw new Error(`${p.id}: not written as meant. ${failed?.message ?? ""} Old rows: ${kept}`);
    console.log(p.id.slice(0, 8), "written and read back");
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

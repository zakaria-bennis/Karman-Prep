/*
 * Fixes job: READ ONLY. Reads the live row (with answer choices and the answer-key entry) of every
 * question in items.json into <KARMAN_BANK_DATA>/fixes/.live/<id>.json (git-ignored).
 *   npx tsx --env-file=<env> scripts/bank/fixes/live.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const F = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "fixes"
);
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
const items = JSON.parse(readFileSync(`${F}/items.json`, "utf8"));
const ids = [
  ...new Set<string>([
    ...items.typos.map((t: { id: string }) => t.id),
    ...items.dupes.flatMap((d: { a: string; b: string }) => [d.a, d.b]),
    ...items.noblank.map((t: { id: string }) => t.id),
  ]),
];
(async () => {
  mkdirSync(`${F}/.live`, { recursive: true });
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const [{ data: qs, error: e1 }, { data: ks, error: e2 }, { data: sk, error: e3 }] =
      await Promise.all([
        db.from("quiz_questions").select("*, answer_choices(*)").in("id", chunk),
        db
          .from("answer_key_entries")
          .select("id, question_id, raw_model_response")
          .in("question_id", chunk),
        db.from("question_skills72").select("*").in("question_id", chunk),
      ]);
    if (e1 || e2 || e3) throw new Error((e1 ?? e2 ?? e3)!.message);
    for (const q of qs ?? []) {
      const keys = (ks ?? []).filter((k) => k.question_id === q.id);
      if (keys.length > 1) throw new Error(`${q.id}: ${keys.length} key entries`);
      q.answer_choices.sort((a: { letter: string }, b: { letter: string }) =>
        a.letter.localeCompare(b.letter)
      );
      writeFileSync(
        `${F}/.live/${q.id}.json`,
        JSON.stringify(
          {
            ...q,
            key_entry: keys[0] ?? null,
            skill72: (sk ?? []).find((s) => s.question_id === q.id) ?? null,
          },
          null,
          1
        )
      );
    }
  }
  console.log(JSON.stringify({ ids: ids.length }));
})();

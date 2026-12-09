/*
 * Release check (2026-12-03): do the question counts the site claims hold against the live bank?
 * Read only. Counts live, publish-ready, original (not generated) questions in the practice pool,
 * as offer.ts's QUESTION_BANK comment counts them, and compares each to the number the site states.
 * Exits 1 when the bank is below a claim, so it can sit in front of a release.
 *   npx tsx scripts/bank/check-question-claims.ts
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local. Never prints a key.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";

for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim().replace(/^(['"])(.*)\1$/, "$2");
}

const PUBLISH_READY = ["publish_ready", "publish_ready_with_verified_repair"];

async function main(): Promise<void> {
  const { createAdminClient } = await import("../../src/lib/supabase/server");
  const { QUESTION_BANK } = await import("../../src/lib/marketing/offer");
  const { questionClaimGaps } = await import("../../src/lib/marketing/question-claims");
  // The generated types lack the bank's newer columns (pool, origin, practice_plan), as in
  // src/lib/generator/switch.ts.
  const db = createAdminClient() as unknown as SupabaseClient;

  const count = async (practicePlan?: boolean) => {
    let q = db
      .from("quiz_questions")
      .select("id", { count: "exact", head: true })
      .eq("is_live", true)
      .in("publish_status", PUBLISH_READY)
      .eq("pool", "practice")
      .neq("origin", "generated");
    if (practicePlan !== undefined) q = q.eq("practice_plan", practicePlan);
    const { count: n, error } = await q;
    if (error) throw new Error(`quiz_questions: ${error.message}`);
    return n ?? 0;
  };
  const [practiceSet, allPractice] = await Promise.all([count(true), count()]);

  const gaps = questionClaimGaps(QUESTION_BANK, { practiceSet, allPractice });
  console.log(`Practice set (live): ${practiceSet}`);
  console.log(`All original practice questions (live): ${allPractice}`);
  for (const g of gaps)
    console.log(`${g.ok ? "ok  " : "LOW "} ${g.claim}: claims ${g.claimed}, has ${g.live}`);
  if (gaps.some((g) => !g.ok)) {
    console.error(
      "The site claims more questions than the live bank holds. Fix the claim or the bank first."
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`✗ ${err?.message ?? err}`);
  process.exitCode = 1;
});

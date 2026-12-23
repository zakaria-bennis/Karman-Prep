// "Is the site up?", for the check that runs outside it every half hour (.github/workflows/site-up.yml): 200
// when the Worker and its database both answer, 503 when the database does not. It says nothing else. The
// answer is kept for 15 seconds, so asking it over and over costs the database nothing.
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const KEEP_MS = 15_000;
const WAIT_MS = 5_000;
let last: { at: number; ok: boolean } | null = null;

async function databaseAnswers(): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from("users")
      .select("id")
      .limit(1)
      .abortSignal(AbortSignal.timeout(WAIT_MS));
    return !error;
  } catch {
    return false;
  }
}

export async function GET() {
  if (!last || Date.now() - last.at > KEEP_MS)
    last = { ok: await databaseAnswers(), at: Date.now() };
  return NextResponse.json(
    { ok: last.ok },
    { status: last.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}

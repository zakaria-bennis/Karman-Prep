// The student's settings row (student_settings: prefs, welcomed_at), read once per page load and shared:
// the student layout starts it the moment it knows who is signed in, beside the account read, for the
// light or dark it puts on the page before the loading frame paints (StudentModeScript.tsx); the page
// (load.ts) reads the same answer for everything else. Found by the Clerk id through the account it
// belongs to, so it needs no account read first. A failed read is no row, as before.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/server";

export type StudentSettings = {
  prefs: Record<string, unknown> | null;
  welcomed_at: string | null;
} | null;

export const studentSettings = cache(async (clerkId: string): Promise<StudentSettings> => {
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const r = await db
      .from("student_settings")
      .select("prefs, welcomed_at, users!inner(clerk_id)")
      .eq("users.clerk_id", clerkId)
      .maybeSingle();
    const row = r.data as { prefs?: unknown; welcomed_at?: unknown } | null;
    if (r.error || !row) return null;
    return {
      prefs: (row.prefs as Record<string, unknown> | null) ?? null,
      welcomed_at: (row.welcomed_at as string | null) ?? null,
    };
  } catch {
    return null;
  }
});

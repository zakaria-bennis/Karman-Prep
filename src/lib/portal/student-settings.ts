// The student's settings row (student_settings: prefs, welcomed_at), read once per page load and shared:
// the student layout reads it for the light or dark it puts on the page before the first paint
// (StudentModeScript.tsx), the page (load.ts) for everything else. A failed read is no row, as before.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/server";

export type StudentSettings = {
  prefs: Record<string, unknown> | null;
  welcomed_at: string | null;
} | null;

export const studentSettings = cache(async (userId: string): Promise<StudentSettings> => {
  const db = createAdminClient() as unknown as SupabaseClient;
  return db
    .from("student_settings")
    .select("prefs, welcomed_at")
    .eq("user_id", userId)
    .maybeSingle()
    .then(
      (r) => (r.data as StudentSettings) ?? null,
      () => null
    );
});

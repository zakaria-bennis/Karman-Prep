// Where a tutor stands with the tour of their portal. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { TutorData } from "./types";

/** Where the tutor stands with the tour. A read that fails says done: no welcome on a guess. */
export async function tourState(userId: string): Promise<TutorData["tour"]> {
  try {
    const { data, error } = await (createAdminClient() as unknown as SupabaseClient)
      .from("tutor_settings")
      .select("tour_offered_at, tour_seen_at")
      .eq("tutor_user_id", userId)
      .maybeSingle();
    if (error) return "done";
    const row = data as { tour_offered_at?: string | null; tour_seen_at?: string | null } | null;
    return row?.tour_seen_at ? "done" : row?.tour_offered_at ? "offered" : "new";
  } catch {
    return "done";
  }
}

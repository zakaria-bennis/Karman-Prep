// Server only. Accounts the quiz does not guard against screenshots (public.quiz_guard_off; founder,
// 2026-12-18: his own account, so he can send pictures of questions). Read on the server and handed
// to the quiz, so nothing a browser sends can turn the guard off. A failed read keeps the guard on.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

export async function quizGuardOff(clerkId: string): Promise<boolean> {
  try {
    const { data, error } = await (createAdminClient() as unknown as SupabaseClient)
      .from("quiz_guard_off")
      .select("user_id")
      .eq("user_id", clerkId)
      .maybeSingle();
    return !error && data !== null;
  } catch {
    return false;
  }
}

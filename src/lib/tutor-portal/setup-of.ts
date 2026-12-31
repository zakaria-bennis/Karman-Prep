// What a Karman tutor has still to set up. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { TutorSetup } from "./types";

/** The two things a Karman tutor sets up once: where students book, and where pay goes. */
export async function setupOf(userId: string): Promise<TutorSetup | null> {
  const { data } = await (createAdminClient() as unknown as SupabaseClient)
    .from("users")
    .select("cal_connected_at, cal_event_type_id, stripe_payouts_enabled")
    .eq("id", userId)
    .maybeSingle()
    .then(
      (r) => r,
      () => ({ data: null })
    );
  const me = data as {
    cal_connected_at: string | null;
    cal_event_type_id: number | null;
    stripe_payouts_enabled: boolean | null;
  } | null;
  return me
    ? {
        calendar: !!me.cal_connected_at && me.cal_event_type_id !== null,
        payouts: !!me.stripe_payouts_enabled,
      }
    : null;
}

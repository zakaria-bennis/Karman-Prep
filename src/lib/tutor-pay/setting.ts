import "server-only";
/*
 * Whether a tutor's pay waits for the admin's approval. The admin changes it at any time in Money,
 * Tutor pay; it is kept in tutor_pay_settings (one row). Read fresh on every use: it decides what
 * money a tutor can move. When it cannot be read, it counts as ON, so pay never moves unapproved by
 * accident.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

const db = () => createAdminClient() as unknown as SupabaseClient;

export async function payNeedsApproval(): Promise<boolean> {
  try {
    const { data, error } = await db()
      .from("tutor_pay_settings")
      .select("needs_approval")
      .eq("id", true)
      .maybeSingle();
    if (error || !data) return true;
    return (data as { needs_approval?: unknown }).needs_approval !== false;
  } catch {
    return true;
  }
}

/** The caller has already checked that the viewer is an admin. */
export async function setPayNeedsApproval(on: boolean, by: string): Promise<void> {
  const { error } = await db()
    .from("tutor_pay_settings")
    .upsert({ id: true, needs_approval: on, updated_by: by, updated_at: new Date().toISOString() });
  if (error) throw new Error("The setting could not be saved");
}

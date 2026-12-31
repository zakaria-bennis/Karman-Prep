/*
 * The mobile number a buyer gives with a payment, kept on their own account (users.phone), so the founder can
 * call every family who paid without looking in Stripe (2026-12-30). The number typed on our page wins; the one
 * a wallet sent is only kept when there is none. Never holds up a payment. Server only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dialPhone, okPhone } from "@/lib/marketing/lead-rules";
import { createAdminClient } from "@/lib/supabase/server";

export async function keepPhone(
  clerkId: string | null | undefined,
  phone: string | null | undefined,
  typed = false
): Promise<void> {
  if (!clerkId || !phone || !okPhone(phone)) return;
  try {
    const save = (createAdminClient() as unknown as SupabaseClient)
      .from("users")
      .update({ phone: dialPhone(phone) })
      .eq("clerk_id", clerkId);
    const { error } = await (typed ? save : save.is("phone", null));
    if (error) console.error("[checkout] the phone was not kept", error.message);
  } catch (e) {
    console.error("[checkout] the phone was not kept", e);
  }
}

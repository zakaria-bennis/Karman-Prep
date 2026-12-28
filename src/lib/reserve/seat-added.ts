import { createAdminClient } from "@/lib/supabase/server";

/** Whether the seat's plan was ever written to this account by its checkout, taken back since or not. */
export async function seatAdded(clerkUserId: string, ref: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("plan_grants")
    .select("id")
    .eq("user_id", clerkUserId)
    .eq("source", "purchase")
    .eq("source_ref", ref)
    .limit(1);
  if (error) throw new Error(`the seat's plan could not be read: ${error.message}`);
  return !!data?.length;
}

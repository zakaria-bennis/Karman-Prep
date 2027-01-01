import "server-only";
/* A student's own name, only to take it out of what they typed before the AI reads it. A name that cannot be
 * read is no reason not to answer. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedAdmin } from "@/lib/school/db";
import type { Cast } from "./names";

export async function namesOf(
  clerkId: string,
  db: () => SupabaseClient = untypedAdmin
): Promise<Cast> {
  try {
    const { data } = await db()
      .from("users")
      .select("first_name, last_name")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    const one = data as { first_name: string | null; last_name: string | null } | null;
    return { S1: [one?.first_name, one?.last_name] };
  } catch {
    return {};
  }
}

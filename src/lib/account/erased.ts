import type { UntypedAdmin } from "@/lib/school/db";

// A person whose data was deleted (erase.ts) leaves an empty row behind for their old payments. This is the
// address on it, so nothing is ever mailed to it and no list shows it.
export const ERASED_DOMAIN = "@deleted.invalid";
/** For a query: `.not(...NOT_ERASED)` leaves those rows out. */
export const NOT_ERASED = ["email", "like", `%${ERASED_DOMAIN}`] as const;
/** Whether the student who holds a seat was deleted: its link opens nothing any more. Throws when it cannot be read. */
export async function holderErased(db: UntypedAdmin, clerkId: string | null): Promise<boolean> {
  if (!clerkId) return false;
  const { data, error } = await db
    .from("users")
    .select("email")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw new Error(`the seat's student: ${error.message}`);
  return isErased(data?.email);
}
export const isErased = (email: string | null | undefined) => !!email?.endsWith(ERASED_DOMAIN);

// A seat's parents ask its student to connect (parent/invites.ts). Server only.
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { stillOpen } from "@/lib/parent/closed";
import { createAdminClient } from "@/lib/supabase/server";
import type { Reservation } from "./types";

/** The account's own id, or null. */
export const userIdOf = async (clerkId: string) =>
  (await createAdminClient().from("users").select("id").eq("clerk_id", clerkId).maybeSingle()).data
    ?.id ?? null;

/** A seat's parent asks its student to connect. Links nothing and shows the parent nothing: the
 *  student answers in Settings. Never fails the seat. */
export async function askStudent(studentUserId: string, parentUserId: string) {
  try {
    const { askToConnect } = await import("@/lib/parent/invites");
    const outcome = await askToConnect(studentUserId, parentUserId);
    console.warn(`[reserve] parent asked to connect: ${outcome}`);
  } catch (e) {
    console.error("[reserve] asking the student to connect failed", e);
  }
}

/** Once the student's account holds the seat: each parent already on the seat asks to connect.
 *  Never fails the claim. */
export async function askForParents(r: Reservation, clerkUserId: string) {
  try {
    const studentId = await ensureUserRow(clerkUserId);
    if (!studentId) return;
    // Clerk not answering: every parent on the seat, as it stands
    const parents = await stillOpen(r.parent_clerk_ids).catch(() => r.parent_clerk_ids);
    for (const parent of parents) {
      const parentId = await userIdOf(parent);
      if (parentId) await askStudent(studentId, parentId);
    }
  } catch (e) {
    console.error("[reserve] asking for the parents failed", e);
  }
}

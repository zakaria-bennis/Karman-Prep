"use server";

// Deletes one student or parent for good, from their page. The email is typed again and checked here, so the
// wrong person is never deleted by one press.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CannotErase, erasePerson } from "@/lib/account/erase";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb } from "@/lib/admin/portal/db";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import type { PersonActionResult } from "./actions";

const schema = z.object({
  userId: z.string().uuid("That person was not found."),
  email: z.string().trim().toLowerCase().min(1, "Type their email to confirm."),
});

export async function deletePerson(input: unknown): Promise<PersonActionResult> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  const { userId, email } = v.data;
  try {
    const admin = await requireAdmin();
    const { data: who, error } = await adb()
      .from("users")
      .select("email")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!who || String(who.email).toLowerCase() !== email)
      return { ok: false, error: "That is not this person's email." };
    const { signInGone } = await erasePerson(userId);
    await logAdmin(admin, "person deleted", `erased:${userId}`, "Deleted a person and their data");
    revalidatePath("/admin", "layout");
    return signInGone
      ? { ok: true, message: "Deleted." }
      : {
          ok: false,
          error:
            "Their data is deleted, but their sign-in is still there. Delete it in Clerk, under Users.",
        };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof CannotErase) return { ok: false, error: err.message };
    console.error("[admin/people] delete", err instanceof Error ? err.message : err);
    return { ok: false, error: "It stopped before the end. Press Delete again to finish it." };
  }
}

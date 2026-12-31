import "server-only";
// Gives a school someone to run it: a person with an account is its admin at once; anyone else is emailed an
// invite, and is its admin the first time they sign in with that email (lib/school/access.ts).
import { adminDb } from "@/lib/admin/plans";
import type { AdminUser } from "@/lib/auth/admin-guard";
import { sendInviteEmail } from "@/lib/school/email";
import { saveInvite } from "@/lib/school/invites";
import { tellRole } from "@/lib/school/member-news";

/** What to tell the founder, or null when it could not be written. */
export async function addAdmin(
  school: { id: string; name: string },
  email: string,
  userId: string | null,
  by: AdminUser
): Promise<string | null> {
  if (userId) {
    const { error } = await adminDb()
      .from("school_members")
      .upsert(
        { school_id: school.id, user_id: userId, role: "admin" },
        { onConflict: "school_id,user_id" }
      );
    if (error) console.error("[schools] admin not added:", error.message);
    if (error) return null;
    await tellRole(userId, { from: "Karman support", school, admin: true });
    return `${email} runs it. They open it at karmanprep.com/school.`;
  }
  const saved = await saveInvite({
    schoolId: school.id,
    email,
    role: "admin",
    byUserId: by.userId,
  });
  if (!saved) return null;
  const sent = await sendInviteEmail(email, {
    from: "Karman support",
    school: school.name,
    role: saved.role,
  });
  return sent
    ? `We emailed ${email} an invite.`
    : `The invite is saved, but its email did not go out. Tell ${email} to sign up at karmanprep.com/school with that email.`;
}

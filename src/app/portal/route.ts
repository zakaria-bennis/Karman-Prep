// "Go to your portal": one address that sends a signed-in visitor to the portal for their kind of
// account (student, parent, tutor, school), and anyone else to sign in and then back here.
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeAuth } from "@/lib/auth/dev-auth";
import { AccountReadError } from "@/lib/auth/account-read";
import { portalFor } from "@/lib/auth/portal-home";
import { twice } from "@/lib/db/twice";
import { INVITE_COOKIE, rememberedInvitePath } from "@/lib/parent/invite-resume";
import { viewStudentInvite } from "@/lib/parent/student-invites";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url), 307);
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) return to("/auth/sign-in?redirect_url=/portal");
  // a parent's invite this browser opened before signing up or in: back to it, once
  // (src/lib/parent/invite-resume.ts)
  const remembered = request.cookies.get(INVITE_COOKIE)?.value;
  if (remembered !== undefined) {
    // One that is over is forgotten: its page was seen, and every way on from it came back to it
    const path = rememberedInvitePath(remembered);
    const over =
      !path ||
      (await viewStudentInvite(remembered).then(
        ({ state }) => state !== "open",
        () => false
      ));
    const res = to(over ? "/portal" : path);
    res.cookies.delete(INVITE_COOKIE);
    return res;
  }
  // An admin viewing as someone whose role cannot be read (the one case this throws): the student
  // portal, whose layout reads again and shows the error screen with Try again if it still cannot. A
  // throw here would be a bare 500 page (a route has no error screen).
  const effective = await resolveEffectiveClerkId(realUserId).catch((error: unknown) => {
    if (error instanceof AccountReadError) return null;
    throw error;
  });
  if (!effective) return to(portalFor({ role: null, schoolMember: false }));
  const { clerkId } = effective;
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data: user, error: unread } = await db
    .from("users")
    .select("id, role, email, onboarding_completed_at")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  // a new account nobody has asked yet: a student or a parent? (a failed read is not "new")
  if (!user && !unread) return to("/onboarding");
  let schoolMember = false;
  if (user?.id) {
    // read once more when it fails: a dropped read would send a teacher to the student portal
    const members = await twice(async () => {
      const { count, error } = await db
        .from("school_members")
        .select("school_id", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (error) throw error;
      return count ?? 0;
    }).catch(() => 0);
    schoolMember = members > 0;
  }
  // A teacher invited to a school becomes a member the first time they open /school, which checks the
  // invite against their verified email (src/lib/school/access.ts). Until then an open, unexpired
  // invite sends a BRAND-NEW account there, so a new teacher's first sign-in lands on their classes:
  // one that has not finished student onboarding and holds no plan grant and no subscription. An
  // established student or paying account keeps its own portal whatever invite names its email (a
  // typo, a mistake) and can still accept through the invite email's own link. Pressing "Go to your
  // portal" therefore accepts a real, unexpired invite for a new account. Any failed read: no move.
  if (
    !schoolMember &&
    user?.email &&
    !user.onboarding_completed_at &&
    !["parent", "tutor", "affiliate_tutor"].includes(user.role)
  ) {
    const head = { count: "exact" as const, head: true };
    const [invites, taken, grants, subs] = await Promise.all([
      db
        .from("school_invites")
        .select("id", head)
        .ilike("email", String(user.email).replace(/[\\%_]/g, "\\$&"))
        .is("accepted_at", null)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString()),
      db.from("school_invites").select("id", head).eq("accepted_user_id", user.id),
      db.from("plan_grants").select("user_id", head).eq("user_id", clerkId).is("revoked_at", null),
      db.from("subscriptions").select("user_id", head).eq("user_id", clerkId),
    ]);
    // one who took up an invite and was taken off the school since: /school says so (school/no-school)
    if (taken.count) return to("/school");
    schoolMember =
      !invites.error &&
      !grants.error &&
      !subs.error &&
      (invites.count ?? 0) > 0 &&
      grants.count === 0 &&
      subs.count === 0;
  }
  return to(portalFor({ role: user?.role ?? null, schoolMember }));
}

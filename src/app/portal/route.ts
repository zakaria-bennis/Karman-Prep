// "Go to your portal": one address that sends a signed-in visitor to the portal for their kind of
// account (student, parent, tutor, school), and anyone else to sign in and then back here.
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeAuth } from "@/lib/auth/dev-auth";
import { AccountReadError } from "@/lib/auth/account-read";
import { portalFor } from "@/lib/auth/portal-home";
import { INVITE_COOKIE, rememberedInvitePath } from "@/lib/parent/invite-resume";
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
    const res = to(rememberedInvitePath(remembered) ?? "/portal");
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
  const { data: user } = await db
    .from("users")
    .select("id, role, email")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  let schoolMember = false;
  if (user?.id) {
    const { count } = await db
      .from("school_members")
      .select("school_id", { count: "exact", head: true })
      .eq("user_id", user.id);
    schoolMember = (count ?? 0) > 0;
  }
  // a teacher invited to a school becomes a member the first time they open /school, which checks
  // the invite against their verified email (src/lib/school/access.ts); until then their open invite
  // is what sends them there, so a new teacher's first sign-in lands on their classes
  if (!schoolMember && user?.email && !["parent", "tutor", "affiliate_tutor"].includes(user.role)) {
    const { count } = await db
      .from("school_invites")
      .select("id", { count: "exact", head: true })
      .ilike("email", String(user.email).replace(/[\\%_]/g, "\\$&"))
      .is("accepted_at", null)
      .is("revoked_at", null);
    schoolMember = (count ?? 0) > 0;
  }
  return to(portalFor({ role: user?.role ?? null, schoolMember }));
}

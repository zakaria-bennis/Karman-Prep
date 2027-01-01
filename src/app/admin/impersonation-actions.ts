"use server";

// ============================================================
// Server Actions — admin "View as" impersonation.
//
// Two flavors:
//   1. actionSetImpersonation(role)      — generic "view as
//      tutor / student / parent" with a synthetic identity. The
//      admin sees the default dashboard shell with no real data.
//   2. actionImpersonateUser(targetId)   — granular "impersonate
//      THIS user" (audit issue #17). The admin sees the target's
//      real dashboard with their real data, so they can reproduce
//      a bug report without temporarily editing the user's row.
//
// Both set httpOnly cookies that `resolveEffectiveRole` /
// `resolveEffectiveClerkId` read. Only the REAL admin role can
// call these.
//
// Every start and stop is recorded in admin_view_as_log (who viewed whom, when).
//
// Impersonation is intentionally READ-ONLY: server actions
// (mutations) keep using the real `auth().userId`, so any click
// the admin makes while impersonated writes to the admin's own
// row, never to the target's. The cookie only affects what the
// admin SEES.
// ============================================================

import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { PORTALS } from "@/lib/auth/portal-home";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import {
  clearViewAs,
  readViewAs,
  recordViewAs as record,
  setViewAs,
  type ViewAsRole,
} from "@/lib/admin/impersonation-cookies";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { impersonateUserInputSchema, setImpersonationInputSchema } from "./schemas";

async function guardRealAdmin(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId) throw new Error("Not authenticated");
  const real = await fetchUserRole(userId);
  if (real !== "admin") throw new Error("Admin role required");
  return userId;
}

type ImpersonateRole = ViewAsRole;

function landingFor(role: ImpersonateRole): string {
  if (role === "tutor") return PORTALS.tutor;
  if (role === "parent") return PORTALS.parent;
  return PORTALS.student;
}

/** Whether they run or teach at a school that is open: the school's portal is theirs, whatever their account's role
 *  is (one kept as a tutor landed on Karman's own tutor portal). */
async function atSchool(userId: string): Promise<boolean> {
  const { data } = await untypedAdmin()
    .from("school_members")
    .select("school:schools!school_members_school_id_fkey (closed_at)")
    .eq("user_id", userId);
  type School = { closed_at: string | null };
  return ((data ?? []) as { school: School | School[] | null }[])
    .flatMap((m) => m.school ?? [])
    .some((s) => !s.closed_at);
}

export async function actionSetImpersonation(role: ImpersonateRole) {
  setImpersonationInputSchema.parse({ role });
  const admin = await guardRealAdmin();
  if (!(await record(admin, "start", { role })))
    throw new Error("Viewing as someone could not be recorded, so it did not start.");
  // No account id: clears any granular impersonation so the two modes don't stack.
  await setViewAs(role, null);
  redirect(landingFor(role));
}

/** Granular impersonation — admin sees the target user's actual
 *  dashboard with their real data. Sets BOTH the role cookie
 *  (so layouts that gate on role still work) and the user-id
 *  cookie (so reads return the target's rows). */
export async function actionImpersonateUser(userId: string) {
  impersonateUserInputSchema.parse({ userId });
  const admin = await guardRealAdmin();

  const supabase = createAdminClient();
  const { data: target } = await supabase
    .from("users")
    .select("id, role")
    .eq("id", userId)
    .maybeSingle();
  if (!target) throw new Error("Target user not found");
  if (target.role === "admin") throw new Error("Cannot impersonate another admin");

  const role = target.role as ImpersonateRole;
  if (!(await record(admin, "start", { userId: target.id as string, role })))
    throw new Error("Viewing as someone could not be recorded, so it did not start.");
  await setViewAs(role, target.id as string);
  redirect(
    role !== "parent" && (await atSchool(target.id as string)) ? PORTALS.school : landingFor(role)
  );
}

export async function actionClearImpersonation() {
  const admin = await guardRealAdmin();
  const now = await readViewAs();
  await record(admin, "stop", { userId: now?.userId ?? null, role: now?.role ?? null });
  await clearViewAs();
  // back to the person he came from; a role with no person is picked in Settings
  redirect(now?.userId ? `/admin/people/${now.userId}` : "/admin/settings#view-as");
}

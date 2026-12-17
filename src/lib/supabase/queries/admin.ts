// ============================================================
// Supabase queries — Admin role checks + impersonation
//
// `fetchUserRole`             — raw role from the DB.
// `resolveEffectiveRole`      — role the app should treat the
//   caller as. Same as fetchUserRole, except an admin may set an
//   impersonation cookie to preview the UI as a different role.
//   Non-admins can never impersonate.
// `resolveEffectiveClerkId`   — clerk id the app should treat the
//   caller as for READ purposes when the admin is impersonating a
//   specific user (audit issue #17). Returns the real clerk id
//   for everyone else.
//
// IMPORTANT: only page-level READS should call
// `resolveEffectiveClerkId`. Server actions (mutations) keep
// using the real `auth().userId` so we don't accidentally write
// to the impersonated user's data. Impersonation is a debugging
// lens — it lets the admin reproduce a student's bug report
// without temporarily editing their data.
// ============================================================

import { cache } from "react";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/server";
import { AccountReadError, readAccount } from "@/lib/auth/account-read";

export type AppRole = "student" | "tutor" | "admin" | "parent" | "affiliate_tutor";

/** Cookie name used by the admin "View as <role>" tool. */
export const IMPERSONATE_COOKIE = "karman_impersonate_role";

/** Cookie name used by the admin "Impersonate this user" tool —
 *  stores the target users.id (UUID), not their clerk_id. */
export const IMPERSONATE_USER_COOKIE = "karman_impersonate_user_id";

/** Read once per request: the layout, the page and the actions a page calls all ask (React's
 *  cache() is per request on the server, and does nothing outside one). */
export const fetchUserRole = cache(async (clerkId: string): Promise<AppRole | null> => {
  const supabase = createAdminClient();
  // a read that fails twice throws: null means "no account", never "could not read it"
  const data = await readAccount<{ role: string | null }>(() =>
    supabase.from("users").select("role").eq("clerk_id", clerkId).maybeSingle()
  );
  return (data?.role as AppRole | null) ?? null;
});

/** The caller's users.id and role in ONE read (the chat polls asked for each separately, two reads of
 *  the same row every 5 seconds: CHAT-POLL-COST note, 2026-12-07). Null when the Clerk user was never
 *  synced. Once per request, like fetchUserRole. */
export const fetchUserIdAndRole = cache(
  async (clerkId: string): Promise<{ id: string; role: AppRole | null } | null> => {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, role")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (error) throw error;
    if (!data?.id) return null;
    return { id: data.id as string, role: (data.role as AppRole | null) ?? null };
  }
);

/**
 * Resolve the role the caller should be treated as for rendering.
 *
 * - Reads the real role from users.role.
 * - If the real role is 'admin' AND there's a valid impersonation
 *   cookie set, returns the impersonated role instead.
 * - Anyone else gets their real role verbatim.
 *
 * Use this in layouts to gate access. Use fetchUserRole only
 * when you need the *actual* DB role (e.g. inside the admin
 * console itself when you want to check "am I really admin?").
 */
export async function resolveEffectiveRole(clerkId: string): Promise<AppRole | null> {
  const real = await fetchUserRole(clerkId);
  if (real !== "admin") {
    // a Page Studio helper looking at a portal as one of the sample accounts (helperLens below)
    const lens = await helperLens(clerkId);
    return lens ? (lens.role as AppRole) : real;
  }

  const cookieStore = await cookies();
  const override = cookieStore.get(IMPERSONATE_COOKIE)?.value as AppRole | undefined;
  if (override && ["student", "tutor", "parent"].includes(override)) {
    return override;
  }
  return real;
}

export async function requireRole(clerkId: string, allowed: AppRole[]): Promise<boolean> {
  const role = await resolveEffectiveRole(clerkId);
  return role !== null && allowed.includes(role);
}

export interface EffectiveUser {
  /** Clerk id the page should use for `clerk_id = ?` filters and
   *  any `user_id = ?` joins that store the clerk id directly. */
  clerkId: string;
  /** True when the caller is a real admin impersonating someone
   *  else. Pages can use this to surface a banner or change the
   *  copy ("you're viewing Jane's progress"). */
  isImpersonating: boolean;
  /** The real admin's clerk id (only set when isImpersonating).
   *  Useful for audit logging. */
  realClerkId: string | null;
}

/**
 * Resolve the clerk id the caller should be treated as for READ
 * purposes. When a real admin sets the impersonate-user cookie,
 * this returns the target user's clerk id so the page renders
 * their dashboard with their real data (audit issue #17).
 *
 * Falls back to the real clerk id in every other case:
 *   - non-admin caller
 *   - admin with no impersonation cookie
 *   - cookie points to a non-existent user
 *   - cookie points to an admin (cannot impersonate other admins)
 *
 * Mutations (server actions) MUST NOT call this — they should
 * use the real `auth().userId` so writes go to the admin's row
 * and not the impersonated student's.
 */
/**
 * Pure decision function for resolveEffectiveClerkId. Extracted from
 * the I/O wrapper so the branching logic can be unit-tested without
 * mocking next/headers + Supabase. The wrapper below feeds in
 * realRole + targetUserId + target row from the actual DB/cookie.
 *
 * Returns the EffectiveUser the page should treat the caller as.
 */
export function chooseEffectiveClerkId(input: {
  realClerkId: string;
  realRole: AppRole | null;
  targetUserId: string | undefined;
  target: { clerk_id: string; role: string } | null;
  /** The caller is a Page Studio helper right now (src/lib/page-studio/access.ts). */
  helper?: boolean;
}): EffectiveUser {
  const noImpersonation: EffectiveUser = {
    clerkId: input.realClerkId,
    isImpersonating: false,
    realClerkId: null,
  };

  // Only real admins can impersonate, and Page Studio helpers the fixed sample accounts.
  const helper = input.realRole !== "admin" && input.helper === true;
  if (input.realRole !== "admin" && !helper) return noImpersonation;
  // No cookie set → real admin viewing their own surfaces.
  if (!input.targetUserId) return noImpersonation;
  // Cookie points to a non-existent user OR to another admin
  // (admins can't impersonate admins — would expose another admin's
  // mailbox / dashboard surfaces).
  if (!input.target || input.target.role === "admin") return noImpersonation;
  // A helper sees the portals only as the sample accounts (clerk ids dev_seed_…), never a real one.
  if (helper && !input.target.clerk_id.startsWith(SAMPLE_PREFIX)) return noImpersonation;

  return {
    clerkId: input.target.clerk_id,
    isImpersonating: true,
    realClerkId: input.realClerkId,
  };
}

export async function resolveEffectiveClerkId(realClerkId: string): Promise<EffectiveUser> {
  const realRole = await fetchUserRole(realClerkId).catch(async (error: unknown) => {
    if (!(error instanceof AccountReadError)) throw error;
    // With a "view as" cookie (only admins carry one) the failure stands: the error screen, or the
    // action's own refusal. Treated as themselves, an admin pressing a control on a page drawn while
    // viewing as a student would write to their own account instead of being refused (PR 514 review).
    if ((await cookies()).get(IMPERSONATE_USER_COOKIE)?.value) throw error;
    // Without one nobody is viewing as anyone, whatever their role: the visitor is themselves and the
    // page's own reads decide, as before 2026-12-09, so this function's 29 callers do not start throwing.
    return null;
  });
  // Fast-path: non-admin callers can't impersonate, skip cookie + DB hop. The one exception is a
  // Page Studio helper with a "view as" cookie, checked only when that cookie is there.
  if (realRole !== "admin") {
    const lens = await helperLens(realClerkId);
    return chooseEffectiveClerkId({
      realClerkId,
      realRole,
      targetUserId: lens?.targetUserId,
      target: lens?.target ?? null,
      helper: Boolean(lens),
    });
  }

  const cookieStore = await cookies();
  const targetUserId = cookieStore.get(IMPERSONATE_USER_COOKIE)?.value;
  if (!targetUserId) {
    return chooseEffectiveClerkId({ realClerkId, realRole, targetUserId: undefined, target: null });
  }

  const supabase = createAdminClient();
  const { data: target } = await supabase
    .from("users")
    .select("clerk_id, role")
    .eq("id", targetUserId)
    .maybeSingle();

  return chooseEffectiveClerkId({
    realClerkId,
    realRole,
    targetUserId,
    target: target as { clerk_id: string; role: string } | null,
  });
}

/** The sample accounts' clerk ids (scripts/seed-dev.mjs): the only accounts a helper may view as. */
const SAMPLE_PREFIX = "dev_seed_";

/**
 * A Page Studio helper (founder, 2026-12-17) sees the student, parent and tutor portals as one of the
 * fixed sample accounts, read only, exactly as an admin's "view as" does. Null unless the caller
 * carries the "view as one account" cookie, is a helper right now (invite live, not removed), and the
 * cookie names a sample account that is not an admin and is linked to no real account. Costs nothing
 * for anyone without the cookie.
 */
async function helperLens(clerkId: string): Promise<{
  role: string;
  targetUserId: string;
  target: { clerk_id: string; role: string };
} | null> {
  let targetUserId: string | undefined;
  try {
    targetUserId = (await cookies()).get(IMPERSONATE_USER_COOKIE)?.value;
  } catch {
    return null; // outside a request (a script): nobody is viewing as anyone
  }
  if (!targetUserId) return null;
  const { isActiveHelper } = await import("@/lib/page-studio/access");
  if (!(await isActiveHelper(clerkId))) return null;
  const { data } = await createAdminClient()
    .from("users")
    .select("clerk_id, role")
    .eq("id", targetUserId)
    .maybeSingle();
  const target = data as { clerk_id: string; role: string | null } | null;
  if (!target?.role || target.role === "admin" || !target.clerk_id.startsWith(SAMPLE_PREFIX))
    return null;
  // a sample linked to a real account (a sample parent of a real student) would show that person
  const { linkedToRealAccount } = await import("@/lib/page-studio/store");
  if (await linkedToRealAccount(targetUserId)) return null;
  return {
    role: target.role,
    targetUserId,
    target: { clerk_id: target.clerk_id, role: target.role },
  };
}

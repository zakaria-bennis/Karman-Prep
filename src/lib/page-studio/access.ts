import "server-only";

// Who may use the Page Studio (/studio): an admin, or a helper the founder invited (founder,
// 2026-12-17: his sister reviews the site from home). A helper is one account bound to one private
// link (page_studio_helpers): single use, 14 days, removable at once. Every check reads the table
// again, so a removed or expired helper is refused on the very next request. A helper is never an
// admin: requireAdmin() (src/lib/auth/admin-guard.ts) still refuses them everywhere else.
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeAuth } from "@/lib/auth/dev-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { hashToken } from "./token";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type StudioUser =
  | { kind: "admin"; clerkId: string; userId: string; name: string }
  | { kind: "helper"; clerkId: string; userId: string; name: string; helperId: string };

export class StudioAccessError extends Error {
  constructor(message = "Studio access required") {
    super(message);
    this.name = "StudioAccessError";
  }
}

/** The helper record that gives this account the studio right now, or null. */
export async function activeHelperByUserId(
  userId: string
): Promise<{ id: string; first_name: string; expires_at: string } | null> {
  const { data, error } = await db()
    .from("page_studio_helpers")
    .select("id, first_name, expires_at")
    .eq("user_id", userId)
    .is("removed_at", null)
    .not("claimed_at", "is", null)
    .gt("expires_at", new Date().toISOString())
    .order("expires_at", { ascending: false })
    .limit(1);
  if (error) throw new Error(`helper read failed: ${error.message}`);
  return ((data ?? [])[0] as { id: string; first_name: string; expires_at: string }) ?? null;
}

/** Whether this Clerk account is a studio helper right now (for the "view as" lens). */
export async function isActiveHelper(clerkId: string): Promise<boolean> {
  const { data } = await db().from("users").select("id").eq("clerk_id", clerkId).maybeSingle();
  const id = (data as { id?: string } | null)?.id;
  if (!id) return false;
  try {
    return Boolean(await activeHelperByUserId(id));
  } catch {
    return false;
  }
}

/** The signed-in admin or helper. Throws StudioAccessError for anyone else. */
export async function requireStudioUser(): Promise<StudioUser> {
  const { userId: clerkId } = await safeAuth();
  if (!clerkId) throw new StudioAccessError("Not signed in");
  const { data } = await db()
    .from("users")
    .select("id, role, first_name")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const row = data as { id: string; role: string | null; first_name: string | null } | null;
  if (!row) throw new StudioAccessError();
  if (row.role === "admin")
    return { kind: "admin", clerkId, userId: row.id, name: row.first_name?.trim() || "Founder" };
  const helper = await activeHelperByUserId(row.id);
  if (!helper) throw new StudioAccessError();
  return { kind: "helper", clerkId, userId: row.id, name: helper.first_name, helperId: helper.id };
}

export async function studioUserOrNull(): Promise<StudioUser | null> {
  try {
    return await requireStudioUser();
  } catch {
    return null;
  }
}

// ── Invites ──────────────────────────────────────────────

export const INVITE_DAYS = 14;

export interface HelperRow {
  id: string;
  firstName: string;
  createdAt: string;
  expiresAt: string;
  claimedAt: string | null;
  removedAt: string | null;
}

export async function createInvite(
  createdBy: string,
  firstName: string,
  token: string
): Promise<HelperRow> {
  const expires = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db()
    .from("page_studio_helpers")
    .insert({
      created_by: createdBy,
      first_name: firstName,
      token_hash: await hashToken(token),
      expires_at: expires,
    })
    .select("id, first_name, created_at, expires_at, claimed_at, removed_at")
    .single();
  if (error) throw new Error(`invite save failed: ${error.message}`);
  return toHelper(data as RawHelper);
}

type RawHelper = {
  id: string;
  first_name: string;
  created_at: string;
  expires_at: string;
  claimed_at: string | null;
  removed_at: string | null;
};

const toHelper = (r: RawHelper): HelperRow => ({
  id: r.id,
  firstName: r.first_name,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  claimedAt: r.claimed_at,
  removedAt: r.removed_at,
});

/** Every helper not removed, newest first (for the founder's list). */
export async function listHelpers(): Promise<HelperRow[]> {
  const { data, error } = await db()
    .from("page_studio_helpers")
    .select("id, first_name, created_at, expires_at, claimed_at, removed_at")
    .is("removed_at", null)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`helpers read failed: ${error.message}`);
  return ((data ?? []) as RawHelper[]).map(toHelper);
}

/** Takes a helper's access away at once (the link stops working too). */
export async function removeHelper(id: string): Promise<boolean> {
  const { data, error } = await db()
    .from("page_studio_helpers")
    .update({ removed_at: new Date().toISOString() })
    .eq("id", id)
    .is("removed_at", null)
    .select("id");
  if (error) throw new Error(`helper remove failed: ${error.message}`);
  return Boolean(data?.length);
}

export type InviteState =
  | { state: "open"; firstName: string }
  | { state: "mine"; firstName: string }
  | { state: "used" | "expired" | "removed" | "unknown" };

/** What a link is, for the account opening it. Reads only. */
export async function inviteState(token: string, userId: string | null): Promise<InviteState> {
  const { data } = await db()
    .from("page_studio_helpers")
    .select("first_name, expires_at, claimed_at, user_id, removed_at")
    .eq("token_hash", await hashToken(token))
    .maybeSingle();
  const r = data as {
    first_name: string;
    expires_at: string;
    claimed_at: string | null;
    user_id: string | null;
    removed_at: string | null;
  } | null;
  if (!r) return { state: "unknown" };
  if (r.removed_at) return { state: "removed" };
  if (r.claimed_at) {
    if (userId && r.user_id === userId && Date.parse(r.expires_at) > Date.now())
      return { state: "mine", firstName: r.first_name };
    return { state: r.user_id === userId ? "expired" : "used" };
  }
  if (Date.parse(r.expires_at) <= Date.now()) return { state: "expired" };
  return { state: "open", firstName: r.first_name };
}

/** Binds an open link to this account, once: the update only matches an unused, live link. */
export async function claimInvite(token: string, userId: string): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await db()
    .from("page_studio_helpers")
    .update({ claimed_at: now, user_id: userId })
    .eq("token_hash", await hashToken(token))
    .is("claimed_at", null)
    .is("removed_at", null)
    .gt("expires_at", now)
    .select("id");
  if (error) throw new Error(`invite claim failed: ${error.message}`);
  return Boolean(data?.length);
}

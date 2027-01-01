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

/** A word change a helper has live on the site, for the founder's list (undo from there). */
export interface HelperLiveWord {
  id: string;
  pagePath: string;
  newText: string;
  replacedText: string;
}

export interface HelperRow {
  id: string;
  firstName: string;
  createdAt: string;
  expiresAt: string;
  claimedAt: string | null;
  removedAt: string | null;
  /** The account that claimed the link, for the founder only (null until claimed). */
  account: { name: string; email: string } | null;
  liveWords: HelperLiveWord[];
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
    .select("id, first_name, created_at, expires_at, claimed_at, removed_at, user_id")
    .single();
  if (error) throw new Error(`invite save failed: ${error.message}`);
  return toHelper(data as RawHelper, null, []);
}

type RawHelper = {
  id: string;
  first_name: string;
  created_at: string;
  expires_at: string;
  claimed_at: string | null;
  removed_at: string | null;
  user_id: string | null;
};

const toHelper = (
  r: RawHelper,
  account: HelperRow["account"],
  liveWords: HelperLiveWord[]
): HelperRow => ({
  id: r.id,
  firstName: r.first_name,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  claimedAt: r.claimed_at,
  removedAt: r.removed_at,
  account,
  liveWords,
});

/** The words each of these accounts has live on the site now, by account id. */
async function liveWordsBy(userIds: string[]): Promise<Map<string, HelperLiveWord[]>> {
  const out = new Map<string, HelperLiveWord[]>();
  if (!userIds.length) return out;
  const { data, error } = await db()
    .from("site_word_overrides" as never)
    .select("id, page_path, new_text, replaced_text, author_id")
    .eq("status", "live")
    .in("author_id", userIds)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw new Error(`helpers' live words read failed: ${error.message}`);
  for (const r of (data ?? []) as {
    id: string;
    page_path: string;
    new_text: string;
    replaced_text: string;
    author_id: string;
  }[]) {
    const word = {
      id: r.id,
      pagePath: r.page_path,
      newText: r.new_text,
      replacedText: r.replaced_text,
    };
    out.set(r.author_id, [...(out.get(r.author_id) ?? []), word]);
  }
  return out;
}

/** The words this helper has live on the site now (the founder's remove step lists them). */
/** The account that claimed a helper's link, or null if nobody has. */
export async function helperUserId(helperId: string): Promise<string | null> {
  const { data } = await db()
    .from("page_studio_helpers")
    .select("user_id")
    .eq("id", helperId)
    .maybeSingle();
  return (data as { user_id: string | null } | null)?.user_id ?? null;
}

export async function helperLiveWords(helperId: string): Promise<HelperLiveWord[]> {
  const userId = await helperUserId(helperId);
  if (!userId) return [];
  return (await liveWordsBy([userId])).get(userId) ?? [];
}

/**
 * The founder's list, newest first: every helper not removed, and any removed helper who still has
 * words live (so he can still take them off). Each claimed link shows the account that claimed it:
 * its name and email, for the founder only (the action that calls this is admin-only).
 */
export async function listHelpers(): Promise<HelperRow[]> {
  const { data, error } = await db()
    .from("page_studio_helpers")
    .select("id, first_name, created_at, expires_at, claimed_at, removed_at, user_id")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`helpers read failed: ${error.message}`);
  const rows = (data ?? []) as RawHelper[];
  const ids = [...new Set(rows.map((r) => r.user_id).filter((x): x is string => Boolean(x)))];
  const live = await liveWordsBy(ids);
  const accounts = new Map<string, { name: string; email: string }>();
  if (ids.length) {
    const { data: users, error: usersError } = await db()
      .from("users")
      .select("id, first_name, last_name, email")
      .in("id", ids);
    if (usersError) throw new Error(`helper accounts read failed: ${usersError.message}`);
    for (const u of (users ?? []) as {
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
    }[]) {
      const name = [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
      accounts.set(u.id, { name: name || "No name on the account", email: u.email ?? "" });
    }
  }
  return rows
    .map((r) =>
      toHelper(
        r,
        r.user_id ? (accounts.get(r.user_id) ?? null) : null,
        r.user_id ? (live.get(r.user_id) ?? []) : []
      )
    )
    .filter((h) => !h.removedAt || h.liveWords.length > 0)
    .slice(0, 50);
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
    .select(
      "first_name, expires_at, claimed_at, user_id, removed_at, maker:users!page_studio_helpers_created_by_fkey (role)"
    )
    .eq("token_hash", await hashToken(token))
    .maybeSingle();
  const r = data as {
    first_name: string;
    expires_at: string;
    claimed_at: string | null;
    user_id: string | null;
    removed_at: string | null;
    maker: { role: string } | null;
  } | null;
  if (!r) return { state: "unknown" };
  if (r.removed_at) return { state: "removed" };
  if (r.claimed_at) {
    if (userId && r.user_id === userId && Date.parse(r.expires_at) > Date.now())
      return { state: "mine", firstName: r.first_name };
    return { state: r.user_id === userId ? "expired" : "used" };
  }
  if (Date.parse(r.expires_at) <= Date.now()) return { state: "expired" };
  // an invite is good while the one who made it is an admin
  if (r.maker?.role !== "admin") return { state: "removed" };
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

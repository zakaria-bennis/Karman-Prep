import "server-only";
/*
 * A person's own name, saved the same way for every kind of account: the account's row, then the sign-in
 * company, whose emails greet them by it.
 */
import { clerkClient } from "@clerk/nextjs/server";
import { isDevAuthBypassActive } from "@/lib/auth/dev-auth";
import { namesLink, okName } from "@/lib/marketing/lead-rules";
import { REAL_LAST_NAME, REAL_NAME, refusedName } from "@/lib/moderation/names";
import { portalDb, type Failure } from "@/lib/portal/own-student";
import { nameSchema } from "@/lib/portal/settings-schemas";

export type SavedName = { ok: true; first: string; last: string };

/** Checks a name as typed; the words to show when it is refused. */
export function readName(input: unknown): SavedName | Failure {
  const parsed = nameSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your name." };
  const { first, last } = parsed.data;
  // others read it: a tutor's students and their parents, a student's class
  for (const part of [first, last].filter(Boolean)) {
    if (namesLink(part)) return { ok: false, error: "A name can't be a web address." };
    if (!okName(part)) return { ok: false, error: "Use letters only." };
  }
  if (refusedName(first)) return { ok: false, error: REAL_NAME };
  if (refusedName(last)) return { ok: false, error: REAL_LAST_NAME };
  return { ok: true, first, last };
}

export async function saveName(
  who: { id: string; clerkId: string },
  name: SavedName
): Promise<SavedName | Failure> {
  const { first, last } = name;
  const { error } = await portalDb()
    .from("users")
    .update({ first_name: first, last_name: last || null })
    .eq("id", who.id);
  if (error) {
    console.error("[settings] name save failed:", error.message);
    return { ok: false, error: "That didn't save. Try again in a moment." };
  }
  // the local sign-in bypass has no account at the sign-in company behind it
  if (!isDevAuthBypassActive()) {
    try {
      const clerk = await clerkClient();
      await clerk.users.updateUser(who.clerkId, { firstName: first, lastName: last });
    } catch (e) {
      console.error("[settings] Clerk name update failed:", e instanceof Error ? e.message : e);
    }
  }
  return name;
}

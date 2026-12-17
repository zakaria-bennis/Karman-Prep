"use server";

// Inviting a helper to the Page Studio (founder, 2026-12-17). The founder types a first name and gets
// one private link; only a hash of its secret is kept. The first signed-in account to press "Start"
// on the link is bound to it, and nobody else can use it after that. Removing a helper ends their
// access on their very next click. Inviting, listing and removing are the founder's alone.
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import {
  claimInvite,
  createInvite,
  helperUserId,
  inviteState,
  listHelpers,
  removeHelper,
  type HelperRow,
} from "@/lib/page-studio/access";
import { inviteSchema, removeHelperSchema } from "@/lib/page-studio/schemas";
import { forgetLiveWords } from "@/lib/live-words/load";
import { takeOffAuthorWords } from "@/lib/live-words/store";
import { TOKEN_PATTERN, newToken } from "@/lib/page-studio/token";
import { createAdminClient } from "@/lib/supabase/server";
import { bad, runAdmin, type Result } from "./run";

/** Makes a link for one helper. The link's address is shown once, here, and never stored. */
export async function actionInviteHelper(
  input: unknown
): Promise<Result<{ path: string; helper: HelperRow }>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Type their first name.");
  return runAdmin("invite helper", async (admin) => {
    const token = newToken();
    const helper = await createInvite(admin.userId, parsed.data.firstName, token);
    return { path: `/studio/join/${token}`, helper };
  });
}

export async function actionListHelpers(): Promise<Result<{ helpers: HelperRow[] }>> {
  return runAdmin("list helpers", async () => ({ helpers: await listHelpers() }));
}

/** Removes a helper; with takeOff, every word they have live comes off the site too, in one step,
 *  until nothing of theirs is live (what was there before comes back). Left live, they stay in the founder's list, each with its own undo. */
export async function actionRemoveHelper(
  input: unknown
): Promise<Result<{ removed: boolean; takenOff: number }>> {
  const parsed = removeHelperSchema.safeParse(input);
  if (!parsed.success) return bad("Try that again.");
  return runAdmin("remove helper", async (admin) => {
    const removed = await removeHelper(parsed.data.id);
    let takenOff = 0;
    if (parsed.data.takeOff) {
      // all of it in one database step, until the helper has nothing live anywhere: undoing her
      // newest change may put back her own earlier words, which come off too
      const userId = await helperUserId(parsed.data.id);
      if (userId) takenOff = await takeOffAuthorWords(userId, admin.userId);
      if (takenOff) forgetLiveWords();
    }
    return { removed, takenOff };
  });
}

export type JoinResult = { ok: false; error: string };

/** "Start helping" on the invite page: binds the link to the signed-in account, then opens the
 *  studio. An admin never uses up a helper's link. */
export async function actionJoinStudio(token: unknown): Promise<JoinResult> {
  if (typeof token !== "string" || !TOKEN_PATTERN.test(token))
    return { ok: false, error: "This link doesn't work. Ask Zakaria for a new one." };
  const { userId: clerkId } = await safeAuth();
  if (!clerkId) return { ok: false, error: "Sign in first, then open the link again." };
  let joined = false;
  try {
    const userId = await ensureUserRow(clerkId);
    if (!userId)
      return { ok: false, error: "Your account isn't ready yet. Try again in a moment." };
    const { data } = await createAdminClient()
      .from("users")
      .select("role")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (data?.role === "admin")
      return {
        ok: false,
        error: "You're signed in as the founder. Send this link to your helper.",
      };
    const now = await inviteState(token, userId);
    if (now.state === "mine") joined = true;
    else if (now.state === "open") joined = await claimInvite(token, userId);
    if (!joined) return { ok: false, error: JOIN_WORDS[now.state] ?? JOIN_WORDS.used };
  } catch (e) {
    console.error("[studio] join failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Something went wrong. Try again in a moment." };
  }
  redirect("/studio");
}

const JOIN_WORDS: Record<string, string> = {
  used: "This link has already been used. Ask Zakaria for a new one.",
  expired: "This link has run out. Ask Zakaria for a new one.",
  removed: "This link doesn't work anymore. Ask Zakaria if you still want to help.",
  unknown: "This link doesn't work. Ask Zakaria for a new one.",
};

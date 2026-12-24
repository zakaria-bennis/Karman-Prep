// ============================================================
// Cohort Slack-channel provisioning.
//
// Idempotent: ensureCohortChannels(cohortId) creates the two
// Slack channels (chat + qa) for a cohort and writes them to
// chat_channels. No-op if channels already exist for that cohort.
//
// Called from:
//   1. /api/chat/me: the first time anyone in the class opens Chat
//      (ensureClassChats). Paying does not place a student in a
//      class; the founder does (admin, To place), and the chat is
//      there from the student's next visit on.
//   2. /api/cohorts/provision: the admin's button, for a class that
//      still has none.
//
// Single-bot model: students never get added to channels
// individually — the bot is the only Slack-side member, and
// access is gated by Karman's RLS via cohort_members.
// ============================================================

import { createAdminClient } from "@/lib/supabase/server";
import {
  createCohortChannel,
  SlackAdapterError,
  type SlackChannelType,
} from "@/lib/integrations/slack";
import {
  findChannelsByCohort,
  insertChatChannel,
  type ChatChannelRow,
} from "@/lib/supabase/queries/chat";

export interface EnsureChannelsResult {
  cohortChatChannelId: string;
  qaChannelId: string;
  /** Which channels were freshly created in this call (0, 1, or 2). */
  createdNow: number;
}

/** One channel of a class: the one it has, or one made now. Null when it could not be made. */
async function ensureChannel(
  cohort: { id: string; name: string },
  type: SlackChannelType
): Promise<{ row: ChatChannelRow; made: boolean } | null> {
  const kept = async () =>
    (await findChannelsByCohort(cohort.id)).find((c) => c.channel_type === type) ?? null;
  const there = await kept();
  if (there) return { row: there, made: false };

  // The name comes from the class's; anything odd in it is cleaned up in the adapter.
  const cohortSlug = cohort.name.replace(/\s+/g, "-").toLowerCase();
  try {
    const { channelId } = await createCohortChannel({ cohortSlug, type }).catch(async (err) => {
      if (!(err instanceof SlackAdapterError) || !err.slackError?.includes("name_taken")) throw err;
      // A past class had the same name, or an earlier try got this far and was never saved: Slack
      // never frees a name, so this class takes one with its own id in it.
      return createCohortChannel({ cohortSlug: `${cohortSlug}-${cohort.id.slice(0, 8)}`, type });
    });
    const row = await insertChatChannel({
      slack_channel_id: channelId,
      cohort_id: cohort.id,
      channel_type: type,
      display_name: type === "qa" ? `${cohort.name} — Q&A` : cohort.name,
    });
    return { row, made: true };
  } catch (err) {
    // two people opening Chat at once: the other one's channel is this class's
    const theirs = await kept().catch(() => null);
    if (theirs) return { row: theirs, made: false };
    console.error(
      `[chat-provisioning] ${type} not made (cohort=${cohort.id}):`,
      err instanceof SlackAdapterError ? err.toString() : err
    );
    return null;
  }
}

/** Create the two Slack channels for a cohort if they don't exist
 *  yet. Returns both channel ids regardless of whether they were
 *  created now or already existed. */
export async function ensureCohortChannels(cohortId: string): Promise<EnsureChannelsResult | null> {
  const { data: cohort, error } = await createAdminClient()
    .from("cohorts")
    .select("id, name, tier")
    .eq("id", cohortId)
    .maybeSingle();
  if (error) {
    console.error("[chat-provisioning] cohort lookup failed:", error);
    return null;
  }
  if (!cohort) {
    console.warn(`[chat-provisioning] cohort ${cohortId} not found`);
    return null;
  }
  const chat = await ensureChannel(cohort, "cohort_chat");
  const qa = await ensureChannel(cohort, "qa");
  if (!chat || !qa) return null;
  return {
    cohortChatChannelId: chat.row.id,
    qaChannelId: qa.row.id,
    createdNow: Number(chat.made) + Number(qa.made),
  };
}

/** Makes sure each class has its chat (founder, 2026-11-22: a Cohort student must see their class
 *  chat and Announcements). Joining a class never created them, only the admin's button did, so the
 *  chat page asks here: any class without a chat channel gets its two Slack channels now. Quietly does
 *  nothing without a Slack token (local development). Returns whether to read the channels again: the
 *  class chat can be there even when the Q&A one could not be made. */
export async function ensureClassChats(
  cohortIds: readonly string[],
  have: readonly string[]
): Promise<boolean> {
  if (!process.env.SLACK_BOT_TOKEN) return false;
  const missing = cohortIds.filter((id) => !have.includes(id));
  if (missing.length === 0) return false;
  await Promise.all(missing.slice(0, 5).map((id) => ensureCohortChannels(id).catch(() => null)));
  return true;
}

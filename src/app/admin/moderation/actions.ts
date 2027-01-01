"use server";

// The moderation queue's presses: let a held message through, keep it out, warn who sent it, lift a
// paused student's chat, and read what else a sender has done. Zod first, then the real admin role. Each
// decision is kept twice: on the message with who decided (moderation_actions), and in the founder's log.
// Nothing is revalidated here: these pages are read fresh every time, and the screen that pressed asks
// for them again itself. Doing it here would hold the answer until the whole page was drawn.
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { mustOpen, SLACK_LINK_SECONDS } from "@/lib/chat/pictures";
import { liftPause } from "@/lib/chat/standing";
import { postMessage } from "@/lib/integrations/slack";
import {
  approveChatMessage,
  approveDirectMessage,
  countWarningsForUser,
  findChatChannelById,
  findChatMessageById,
  findDirectMessageById,
  holdChatMessageAgain,
  listActionsForUser,
  listRecentFlaggedFromSender,
  recordModerationAction,
  rejectChatMessage,
  rejectDirectMessage,
  updateChatMessageSlackTs,
} from "@/lib/supabase/queries/chat";
import { messageInput, pauseInput, senderInput, warnInput } from "./schemas";

export type ModerationResult = { ok: true; message: string } | { ok: false; error: string };

class Refused extends Error {}

async function run<S extends z.ZodType>(
  schema: S,
  input: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<string>
): Promise<ModerationResult> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const message = await work(v.data, admin);
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/moderation]", err);
    return { ok: false, error: "That did not go through. Nothing was changed." };
  }
}

const REMOVED = "This message was removed by an admin after review.";

/** The held message, or a refusal when it is gone or was decided already. */
async function held(v: z.output<typeof messageInput>) {
  const row =
    v.kind === "chat" ? await findChatMessageById(v.id) : await findDirectMessageById(v.id);
  if (!row) throw new Refused("That message was not found.");
  if (row.moderation_status !== "flagged") throw new Refused("This one was decided already.");
  return row;
}
const about = (v: z.output<typeof messageInput>) =>
  v.kind === "chat" ? { messageId: v.id } : { dmId: v.id };

/** Delivers it: a class message goes to its class, a direct message to the person it was for. */
export async function letThrough(input: unknown): Promise<ModerationResult> {
  return run(messageInput, input, async (v, admin) => {
    const row = await held(v);
    if (v.kind === "chat" && "channel_id" in row) {
      const channel = await findChatChannelById(row.channel_id);
      if (!channel) throw new Refused("Its class chat was not found.");
      const imageUrls = await mustOpen(row.media_urls ?? [], SLACK_LINK_SECONDS).catch((err) => {
        console.error("[admin/moderation] its picture could not be opened:", err);
        throw new Refused("Its picture could not be opened. Try again in a minute.");
      });
      // taken before it is sent: a second press, or another tab, finds it decided and sends nothing
      if (!(await approveChatMessage({ messageId: row.id, adminUuid: admin.userId })))
        throw new Refused("This one was decided already.");
      const sent = await postMessage({
        channelId: channel.slack_channel_id,
        displayName: row.display_name_override ?? "Karman",
        content: row.content ?? "",
        imageUrls,
      }).catch(async (err) => {
        console.error("[admin/moderation] could not deliver:", err);
        await holdChatMessageAgain(row.id);
        throw new Refused("The class chat did not take it. Try again in a minute.");
      });
      // it is delivered either way
      await updateChatMessageSlackTs(row.id, sent.ts).catch((err) =>
        console.error("[admin/moderation] its Slack time was not saved:", err)
      );
    } else if (!(await approveDirectMessage({ messageId: row.id, adminUuid: admin.userId })))
      throw new Refused("This one was decided already.");
    await recordModerationAction({
      adminUuid: admin.userId,
      targetStudentUuid: row.sender_id,
      actionType: "approve_message",
      channelId: "channel_id" in row ? row.channel_id : null,
      ...about(v),
      reason: null,
    });
    await logAdmin(admin, "message let through", `chat:${v.id}`, "Let a held message through");
    return "Delivered.";
  });
}

/** It is never delivered, and its sender is told an admin removed it. */
export async function keepOut(input: unknown): Promise<ModerationResult> {
  return run(messageInput, input, async (v, admin) => {
    const row = await held(v);
    const to = { messageId: row.id, adminUuid: admin.userId, rejectionMessage: REMOVED };
    if (!(await (v.kind === "chat" ? rejectChatMessage(to) : rejectDirectMessage(to))))
      throw new Refused("This one was decided already.");
    await recordModerationAction({
      adminUuid: admin.userId,
      targetStudentUuid: row.sender_id,
      actionType: "remove_message",
      channelId: "channel_id" in row ? row.channel_id : null,
      ...about(v),
      reason: REMOVED,
    });
    await logAdmin(admin, "message kept out", `chat:${v.id}`, "Kept a held message out");
    return "Kept out. The sender is told.";
  });
}

export async function warnSender(input: unknown): Promise<ModerationResult> {
  return run(warnInput, input, async (v, admin) => {
    await recordModerationAction({
      adminUuid: admin.userId,
      targetStudentUuid: v.userId,
      actionType: "warn",
      reason: v.reason,
      severity: v.severity,
      messageId: v.about?.kind === "chat" ? v.about.id : null,
      dmId: v.about?.kind === "dm" ? v.about.id : null,
    });
    await logAdmin(admin, "warning", `person:${v.userId}`, `Warned someone: ${v.reason}`);
    return "Warning recorded.";
  });
}

export async function liftChatPause(input: unknown): Promise<ModerationResult> {
  return run(pauseInput, input, async (v, admin) => {
    await liftPause(v.userId, admin.userId);
    await logAdmin(admin, "pause lifted", `person:${v.userId}`, "Lifted a chat pause");
    return "They can send messages again.";
  });
}

export interface AboutSender {
  warnings: number;
  held: Array<{ id: string; said: string; status: string; at: string }>;
  done: Array<{ id: string; what: string; why: string | null; at: string }>;
}

/** What else a sender has had held, and what was done about it. Read only; null when refused. */
export async function aboutSender(input: unknown): Promise<AboutSender | null> {
  const v = senderInput.safeParse(input);
  if (!v.success) return null;
  try {
    await requireAdmin();
    const [warnings, recent, actions] = await Promise.all([
      countWarningsForUser(v.data.userId),
      listRecentFlaggedFromSender(v.data.userId, 10),
      listActionsForUser(v.data.userId, 10),
    ]);
    return {
      warnings,
      held: recent.map((m) => ({
        id: m.row.id,
        said: m.row.content ?? "",
        status: m.row.moderation_status,
        at: m.row.created_at,
      })),
      done: actions.map((a) => ({
        id: a.id,
        what: a.action_type,
        why: a.reason,
        at: a.created_at,
      })),
    };
  } catch (err) {
    if (!(err instanceof AdminRequiredError)) console.error("[admin/moderation]", err);
    return null;
  }
}

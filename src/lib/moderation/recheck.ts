import "server-only";
/*
 * The messages the AI check gave no answer for (later.ts), tried again every two minutes by the cron. One that
 * waited goes out by itself once it is checked. One that was delivered is taken down when something is found, and
 * then counts as it would have when it was sent. Every write names the state it was read in, so an admin who
 * decided meanwhile, or a second run, is never overwritten and nothing goes out twice. Never throws.
 */
import {
  CHECK_DOWN,
  alertChatDanger,
  alertSlackMissing,
  tellOnceADay,
} from "@/lib/chat-assistant/alert";
import { evaluateSendChannelAuth } from "@/lib/chat/can-send";
import { pairOf, questionOf } from "@/lib/chat/extras";
import { mustOpen, SLACK_LINK_SECONDS } from "@/lib/chat/pictures";
import { questionText } from "@/lib/chat/shared";
import { applyConsequence, consequenceOf, getStanding } from "@/lib/chat/standing";
import { deleteMessage, postMessage } from "@/lib/integrations/slack";
import {
  findChatChannelById,
  findSharedCohort,
  isStudentInCohort,
  isStudentMuted,
  isTutorOfChannel,
  updateChatMessageSlackTs,
  type ChatChannelRow,
  type ChatMessageRow,
  type DirectMessageRow,
} from "@/lib/supabase/queries/chat";
import { createAdminClient } from "@/lib/supabase/server";
import { soundsInDanger } from "./danger";
import { NOT_YET_CHECKED, TAKEN_DOWN, WAITING } from "./later";
import { moderateMessage } from "./pipeline";
import type { ModerationOutcome } from "./types";

type Table = "chat_messages" | "direct_messages";
type Row = { table: Table } & (ChatMessageRow | DirectMessageRow);

/** Read at a time, of which some are tried: in no order, so a few that never get an answer block nobody. */
const READ = 200;
const MOST = 60;
/** The first few only ask whether the check is back. */
const FIRST = 3;
const TOGETHER = 10;
/** No new group begins after this: the cron has other work. */
const START_WITHIN_MS = 6_000;

async function kept(table: Table, status: "flagged" | "approved", why: string): Promise<Row[]> {
  const { data, error } = await createAdminClient()
    .from(table)
    .select("*")
    .eq("moderation_status", status)
    .eq("ai_flag_reason", why)
    .order("created_at", { ascending: true })
    .limit(READ);
  if (error) throw error;
  return ((data ?? []) as (ChatMessageRow | DirectMessageRow)[]).map((r) => ({ ...r, table }));
}

const mixed = <T>(all: T[]): T[] =>
  all
    .map((one) => ({ one, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ one }) => one);

/** Writes only over the state it was read in. False when somebody decided meanwhile. */
async function change(row: Row, to: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from(row.table)
    .update(to as never)
    .eq("id", row.id)
    .eq("moderation_status", row.moderation_status)
    .eq("ai_flag_reason", row.ai_flag_reason ?? "")
    .select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}

interface Sender {
  clerkId: string;
  /** Here they are the tutor or an admin: two rules are for students only, and nothing is counted. */
  staff: boolean;
  /** They may still write here: not paused, muted, or out of the class since. */
  may: boolean;
  channel: ChatChannelRow | null;
}

async function senderOf(row: Row): Promise<Sender | null> {
  const { data, error } = await createAdminClient()
    .from("users")
    .select("clerk_id, role")
    .eq("id", row.sender_id)
    .maybeSingle();
  if (error) throw error;
  const clerkId = data?.clerk_id;
  if (!clerkId) return null;
  const standing = await getStanding(row.sender_id);
  if (!("channel_id" in row)) {
    const pair = await pairOf(
      row.sender_id,
      row.recipient_id,
      await findSharedCohort(row.sender_id, row.recipient_id)
    );
    return {
      clerkId,
      staff: pair.tutorUuid === row.sender_id,
      may: pair.ok && !(standing.paused && pair.tutorUuid === null),
      channel: null,
    };
  }
  const channel = await findChatChannelById(row.channel_id);
  if (!channel) return null;
  const [isMember, isTutor, muted] = await Promise.all([
    isStudentInCohort(row.sender_id, channel.cohort_id, clerkId),
    isTutorOfChannel(row.sender_id, channel.id),
    isStudentMuted(row.sender_id, channel.id),
  ]);
  const isAdmin = data.role === "admin";
  const staff = isTutor || isAdmin;
  const allowed = evaluateSendChannelAuth({
    messageType: row.message_type,
    isMember,
    isTutor,
    isAdmin,
    muted,
  });
  return { clerkId, staff, may: allowed.ok && (staff || !standing.paused), channel };
}

/** A class message's copy in Slack, as the send route makes it. The class reads it in Karman either way. */
async function toSlack(row: ChatMessageRow, channel: ChatChannelRow) {
  try {
    const question = questionOf(row.question);
    const sent = await postMessage({
      channelId: channel.slack_channel_id,
      displayName: row.display_name_override ?? "Karman",
      content:
        (row.message_type === "announcement" ? "Announcement: " : "") +
        (row.content ?? "") +
        (question ? `\n[Question] ${question.prompt}` : ""),
      imageUrls: await mustOpen(row.media_urls ?? [], SLACK_LINK_SECONDS),
    });
    await updateChatMessageSlackTs(row.id, sent.ts);
  } catch (error) {
    console.error("[recheck] not copied to Slack:", error instanceof Error ? error.message : error);
    await alertSlackMissing(channel.display_name);
  }
}

async function outOfSlack(row: ChatMessageRow, channel: ChatChannelRow) {
  // one that never reached Slack has a made-up time
  if (!/^\d+\.\d+$/.test(row.slack_message_ts)) return;
  const gone = () => deleteMessage(channel.slack_channel_id, row.slack_message_ts);
  await gone()
    .catch(gone)
    .catch(async (error: unknown) => {
      console.error("[recheck] still in Slack:", error instanceof Error ? error.message : error);
      await tellOnceADay("slack-kept", "A message taken down in Karman is still in Slack", [
        `A message in ${channel.display_name ?? "a class chat"} was taken down after a check, but its copy in Slack could not be deleted.`,
        "",
        "Read it in the admin portal, under Moderation, and delete it in Slack by hand. This email comes once a day, so look for others too.",
      ]);
    });
}

/** Whether the AI check answered at all. */
const answered = (o: ModerationOutcome): boolean =>
  !(o.decision === "approved" && o.unchecked) &&
  !(o.decision === "approved_with_flag" && o.reason === WAITING);

/** One message, checked again and settled. "no answer": it stays as it is. */
async function again(row: Row): Promise<"no answer" | "settled" | "left"> {
  const waited = row.moderation_status === "flagged";
  const sender = await senderOf(row);
  // one who may no longer write here: it stays held, for an admin
  if (!sender || (waited && !sender.may)) return "left";
  const question = questionOf(row.question);
  const words = [row.content ?? "", question ? questionText(question) : ""]
    .filter(Boolean)
    .join("\n");
  const outcome = await moderateMessage({
    content: words,
    mediaUrls: await mustOpen(row.media_urls ?? []),
    senderId: sender.clerkId,
    senderUuid: row.sender_id,
    channelId: "channel_id" in row ? row.channel_id : null,
    messageType: "channel_id" in row ? row.message_type : "direct_message",
    staff: sender.staff,
  });
  const done = answered(outcome);

  if (outcome.decision === "approved" && (done || waited)) {
    const out = await change(row, {
      moderation_status: "approved",
      ai_flagged: false,
      ai_flag_reason: outcome.unchecked ? NOT_YET_CHECKED : null,
    });
    if (out && waited && sender.channel) await toSlack(row as ChatMessageRow, sender.channel);
    return done ? "settled" : "no answer";
  }
  if (!done) return "no answer";

  const took = await change(
    row,
    outcome.decision === "rejected"
      ? {
          moderation_status: "rejected",
          keyword_flagged: outcome.layer === "keyword",
          ai_flagged: outcome.layer !== "keyword",
          ai_flag_reason: outcome.reason,
          rejection_message: waited || outcome.danger ? outcome.rejection_message : TAKEN_DOWN,
        }
      : {
          moderation_status: "flagged",
          ai_flagged: true,
          ai_flag_reason: outcome.decision === "approved_with_flag" ? outcome.reason : null,
        }
  );
  if (!took) return "settled";
  if (!waited && sender.channel) await outOfSlack(row as ChatMessageRow, sender.channel);
  if (!sender.staff) {
    // their own words were told when they were sent; this is what only the check heard
    if (outcome.danger && !soundsInDanger(words)) await alertChatDanger(sender.clerkId, "stopped");
    await applyConsequence(row.sender_id, consequenceOf(outcome));
  }
  return "settled";
}

/** One run of the cron. */
export async function recheckMessages(): Promise<{ settled: number; left: number } | null> {
  const began = Date.now();
  try {
    const all = (
      await Promise.all(
        (["chat_messages", "direct_messages"] as const).flatMap((table) => [
          kept(table, "flagged", WAITING),
          kept(table, "approved", NOT_YET_CHECKED),
        ])
      )
    ).flat();
    const rows = mixed(all).slice(0, MOST);
    let settled = 0;
    for (let at = 0; at < rows.length; ) {
      const group = rows.slice(at, at + (at === 0 ? FIRST : TOGETHER));
      at += group.length;
      const went = await Promise.all(
        group.map((row) =>
          again(row).catch((error: unknown) => {
            console.error(
              `[recheck] ${row.table} ${row.id}:`,
              error instanceof Error ? error.message : error
            );
            return "left" as const;
          })
        )
      );
      settled += went.filter((w) => w === "settled").length;
      if (went.includes("no answer") && !went.includes("settled")) {
        await tellOnceADay(...CHECK_DOWN);
        break;
      }
      if (Date.now() - began > START_WITHIN_MS) break;
    }
    return { settled, left: all.length - settled };
  } catch (error) {
    console.error("[recheck] failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

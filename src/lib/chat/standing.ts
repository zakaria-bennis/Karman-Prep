// ============================================================
// A student's standing in chat (founder, 2026-11-16).
//
// The moderation pipeline says when a message is academic
// dishonesty (layer "integrity") or sexual content. This file
// turns those into consequences:
//
//   · answer-sharing, first time   → a warning; the tutor is told on
//                                    their Today (tutor-portal/chat-marks.ts)
//   · answer-sharing, again        → paused until a tutor
//                                    or admin has reviewed
//   · sexual content               → paused at once, no warning
//
// A paused student cannot write to other students: not in the
// class chat, a tutor in it or not, and not to a classmate. The
// chat with their own tutor stays open (founder, 2026-12-29).
// Tutors and admins are never paused. The rules are pure functions here so they
// can be tested without a database; the reads and writes are at
// the foot of the file.
// ============================================================

import { readByIds } from "@/lib/db/read-all";
import type { ModerationOutcome } from "@/lib/moderation/types";
import { createAdminClient } from "@/lib/supabase/server";
import type { PauseReason } from "./standing-words";

export type { PauseReason };

/** Answer-sharing flags before a pause. The first is a warning. */
export const STRIKES_TO_PAUSE = 2;

export interface Standing {
  strikes: number;
  paused: boolean;
  /** When the pause began, and why; only while there is one. */
  pausedAt?: string;
  reason?: PauseReason;
}
export const GOOD_STANDING: Standing = { strikes: 0, paused: false };

/** What a rejected message costs the sender, if anything. */
export type Consequence =
  | { kind: "none" }
  | { kind: "strike" }
  | { kind: "pause"; reason: PauseReason };

/** Which rejections count against a student. Sexual content is recognised from the kind the
 *  pipeline writes at the head of its reason ("OpenAI: sexual/minors (0.97)", "Karman: sexual: ..."). */
export function consequenceOf(outcome: ModerationOutcome): Consequence {
  if (outcome.decision !== "rejected") return { kind: "none" };
  if (outcome.layer === "integrity") return { kind: "strike" };
  // either check may say it: OpenAI's category, or the kind Karman's own check gives
  if (/^(OpenAI|Karman): sexual/.test(outcome.reason)) return { kind: "pause", reason: "content" };
  return { kind: "none" };
}

/** A student's standing after one more answer-sharing flag. */
export function afterStrike(before: Standing): Standing & { warned: boolean } {
  const strikes = before.strikes + 1;
  const paused = before.paused || strikes >= STRIKES_TO_PAUSE;
  return { strikes, paused, warned: !paused };
}

// ─── reads and writes ─────────────────────────────────────────

/** True when the table is not there yet: the code is running before its migration has been
 *  applied. Then nobody has a standing to read, and sending must go on as before. Any other
 *  error is thrown. */
export const noTableYet = (error: { code?: string } | null): boolean =>
  error?.code === "42P01" || error?.code === "PGRST205";

export async function getStanding(userUuid: string): Promise<Standing> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_standing")
    .select("integrity_strikes, paused_at, paused_reason")
    .eq("user_id", userUuid)
    .maybeSingle();
  if (noTableYet(error)) return GOOD_STANDING;
  if (error) throw error;
  if (!data) return GOOD_STANDING;
  return data.paused_at === null
    ? { strikes: data.integrity_strikes, paused: false }
    : {
        strikes: data.integrity_strikes,
        paused: true,
        pausedAt: data.paused_at,
        reason: data.paused_reason === "content" ? "content" : "integrity",
      };
}

/** Each try that fails means another message was counted meanwhile. */
const COUNT_TRIES = 20;

/** Applies a consequence and says what the sender should be told. Returns null when nothing counts. */
export async function applyConsequence(
  userUuid: string,
  consequence: Consequence
): Promise<{ warned: boolean; paused: boolean } | null> {
  if (consequence.kind === "none") return null;
  const supabase = createAdminClient();
  const { error: noRow } = await supabase
    .from("chat_standing")
    .upsert(
      { user_id: userUuid, integrity_strikes: 0 },
      { onConflict: "user_id", ignoreDuplicates: true }
    );
  // with no table the message is still rejected; it just cannot be counted yet
  if (noTableYet(noRow)) return null;
  if (noRow) throw noRow;
  // written only over the count that was read, so two messages at one moment are two strikes
  for (let tries = 0; tries < COUNT_TRIES; tries++) {
    const before = await getStanding(userUuid);
    const now = new Date().toISOString();
    const next =
      consequence.kind === "strike"
        ? afterStrike(before)
        : { strikes: before.strikes, paused: true, warned: false };
    const write = supabase
      .from("chat_standing")
      .update({
        integrity_strikes: next.strikes,
        // a pause already in force keeps its own time and reason
        ...(next.paused && !before.paused
          ? {
              paused_at: now,
              paused_reason: consequence.kind === "pause" ? consequence.reason : "integrity",
            }
          : {}),
        updated_at: now,
      })
      .eq("user_id", userUuid)
      .eq("integrity_strikes", before.strikes);
    const { data, error } = await (
      before.paused ? write.not("paused_at", "is", null) : write.is("paused_at", null)
    ).select("user_id");
    if (error) throw error;
    if (data.length) return { warned: next.warned, paused: next.paused };
  }
  throw new Error("a strike could not be counted");
}

/** A tutor or admin has looked: the pause is lifted and the count starts again. `pausedAt` ends that pause
 *  only; false when it is no longer the one in force. */
export async function liftPause(
  userUuid: string,
  reviewerUuid: string,
  pausedAt?: string
): Promise<boolean> {
  const supabase = createAdminClient();
  const now = new Date().toISOString();
  const write = supabase
    .from("chat_standing")
    .update({
      integrity_strikes: 0,
      paused_at: null,
      paused_reason: null,
      reviewed_by: reviewerUuid,
      reviewed_at: now,
      updated_at: now,
    })
    .eq("user_id", userUuid);
  const { data, error } = await (pausedAt ? write.eq("paused_at", pausedAt) : write).select(
    "user_id"
  );
  if (error) throw error;
  return data.length > 0;
}

/** A tutor has read of this warning: it leaves their Today, and still counts. False when the student has been
 *  counted again since, or paused. */
export async function seeWarning(
  userUuid: string,
  reviewerUuid: string,
  at: string
): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("chat_standing")
    .update({ reviewed_by: reviewerUuid, reviewed_at: new Date().toISOString() })
    .eq("user_id", userUuid)
    .eq("updated_at", at)
    .is("paused_at", null)
    .select("user_id");
  if (error) throw error;
  return data.length > 0;
}

export interface PausedStudent {
  userUuid: string;
  name: string;
  email: string;
  pausedAt: string;
  reason: PauseReason;
  strikes: number;
}

/** Everyone whose chats are paused, the longest wait first. */
export async function listPaused(): Promise<PausedStudent[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("chat_standing")
    .select("user_id, integrity_strikes, paused_at, paused_reason")
    .not("paused_at", "is", null)
    .order("paused_at", { ascending: true });
  if (noTableYet(error)) return [];
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const users = await readByIds(
    rows.map((r) => r.user_id),
    async (some) => {
      const { data: found, error: usersError } = await supabase
        .from("users")
        .select("id, first_name, last_name, email")
        .in("id", some);
      if (usersError) throw usersError;
      return found;
    }
  );
  const byId = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => {
    const u = byId.get(r.user_id);
    const name = [u?.first_name, u?.last_name].filter(Boolean).join(" ").trim();
    return {
      userUuid: r.user_id,
      name: name || u?.email || "Unknown student",
      email: u?.email ?? "",
      pausedAt: r.paused_at ?? "",
      reason: r.paused_reason === "content" ? "content" : "integrity",
      strikes: r.integrity_strikes,
    };
  });
}

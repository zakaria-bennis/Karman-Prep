// Moving and canceling an outside tutor's own sessions: one, or it and the same session in the weeks after, every one
// of them or none (a move by move_own_sessions in the database). Server only; the caller has been checked
// (own-session-actions.ts).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { movedRow } from "./own-session-days";
import type { Clash } from "./own-session-clash";
import { ownSessionClash, type OwnSession } from "./own-sessions";
import { moveZoomMeeting } from "./zoom";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Row = { id: string; starts_at: string; join_url: string | null };

/** The sessions still ahead with this student, of the same length, from this one on. */
async function fromHere(tutorUserId: string, of: OwnSession, following: boolean) {
  const mine = db()
    .from("tutor_own_sessions")
    .select("id, starts_at, join_url")
    .eq("tutor_user_id", tutorUserId)
    .eq("student_user_id", of.studentId)
    .is("canceled_at", null)
    .is("status_sent_at", null);
  const { data, error } = await (following
    ? mine.eq("minutes", of.minutes).gte("starts_at", of.start).order("starts_at").limit(200)
    : mine.eq("id", of.id));
  if (error) throw error;
  return (data as Row[]).map((r) => ({ id: r.id, start: r.starts_at, joinUrl: r.join_url }));
}

/** A meeting Karman made for this one session has a time in Zoom; a weekly row's one meeting has none. */
async function oneTimeMeeting(tutorUserId: string, joinUrl: string): Promise<boolean> {
  const { data } = await db()
    .from("tutor_own_sessions")
    .select("id")
    .eq("tutor_user_id", tutorUserId)
    .eq("join_url", joinUrl)
    .limit(2);
  return (data ?? []).length === 1;
}

type Tutor = { userId: string; zone: string };

/** Where this session goes, and the weeks after it when they go too. `picked`: the time as the tutor picked it
 *  (own-session-days.ts). */
const movesOf = async (
  tutor: Tutor,
  of: OwnSession,
  to: string,
  following: boolean,
  picked?: string
) => movedRow(await fromHere(tutor.userId, of, following), of.start, to, tutor.zone, picked);

/** Cancels this session, or it and the weeks after it. Answers which are off. "changed": they aren't as many as the
 *  tutor was shown, so none was. */
export async function cancelOwnSessions(
  tutor: Tutor,
  of: OwnSession,
  following: boolean,
  shown: number
): Promise<string[] | "changed" | "failed"> {
  const row = await movesOf(tutor, of, of.start, following).catch(() => null);
  if (!row) return "failed";
  if (row.length === 0 || row.length !== shown) return "changed";
  const { data, error } = await db()
    .from("tutor_own_sessions")
    // one moment for them all: the family gets one email about it (mail/runs/sessions.ts)
    .update({ canceled_at: new Date().toISOString() })
    .in(
      "id",
      row.map((r) => r.of.id)
    )
    .eq("tutor_user_id", tutor.userId)
    .is("canceled_at", null)
    .is("status_sent_at", null)
    .select("id");
  if (error) return "failed";
  const off = ((data ?? []) as { id: string }[]).map((r) => r.id);
  return off.length ? off : "changed";
}

/** What the move would run into, before it is asked for. */
export async function moveClash(
  tutor: Tutor,
  of: OwnSession,
  to: string,
  following: boolean,
  picked?: string
): Promise<Clash | null> {
  const moves = await movesOf(tutor, of, to, following, picked);
  return ownSessionClash(
    tutor.userId,
    moves.map((m) => m.to),
    of.minutes,
    moves.map((m) => m.of.id)
  );
}

export async function moveOwnSessions(
  tutor: Tutor,
  of: OwnSession,
  to: string,
  following: boolean,
  picked?: string
): Promise<{ ids: string[]; zoomLate: boolean } | { clash: Clash } | "changed" | "failed"> {
  const moves = await movesOf(tutor, of, to, following, picked).catch(() => null);
  if (!moves) return "failed";
  if (moves.length === 0) return "changed";
  const { data, error } = await db().rpc("move_own_sessions", {
    p_tutor: tutor.userId,
    p_student: of.studentId,
    p_ids: moves.map((m) => m.of.id),
    p_from: moves.map((m) => m.of.start),
    p_to: moves.map((m) => m.to),
  });
  if (error) return "failed";
  const got = data as { done: "moved" | "changed" } | ({ done: "clash" } & Clash);
  if (got.done === "clash") return { clash: got };
  if (got.done === "changed") return "changed";
  // the sessions stand at their new time now, whatever Zoom answers
  const link = moves.length === 1 ? moves[0].of.joinUrl : null;
  const zoomLate =
    !!link &&
    (await oneTimeMeeting(tutor.userId, link).catch(() => false)) &&
    !(await moveZoomMeeting(tutor.userId, link, { start: to, minutes: of.minutes }).catch(
      () => false
    ));
  return { ids: moves.map((m) => m.of.id), zoomLate };
}

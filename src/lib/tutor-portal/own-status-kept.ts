// What is kept of an outside tutor's status, on its session (tutor_own_sessions): the tutor's changes until it is
// sent, then the words that went out and how. Server only; a caller here has already been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { OwnDraft, OwnSent, SentHow } from "./types";

const db = () => createAdminClient() as unknown as SupabaseClient;

interface Row {
  id: string;
  status_draft: OwnDraft | null;
  status_sent_at: string | null;
  status_sent_text: string | null;
  status_sent_how: SentHow | null;
}

/** By session. Read apart from the sessions: until its columns are in the database
 *  (20261231163000_own_status_kept.sql) the read fails, nothing is kept, and every session still shows. */
export async function keptStatuses(
  tutorUserId: string,
  ids: readonly string[]
): Promise<Map<string, { draft: OwnDraft | null; went: OwnSent | null }>> {
  if (ids.length === 0) return new Map();
  const { data } = await db()
    .from("tutor_own_sessions")
    .select("id, status_draft, status_sent_at, status_sent_text, status_sent_how")
    .eq("tutor_user_id", tutorUserId)
    .in("id", [...ids])
    .then(
      (r) => r,
      () => ({ data: null })
    );
  return new Map(
    ((data ?? []) as Row[]).map((r) => [
      r.id,
      {
        draft: r.status_draft,
        went: r.status_sent_at
          ? { at: r.status_sent_at, text: r.status_sent_text, how: r.status_sent_how }
          : null,
      },
    ])
  );
}

/** Keeps the tutor's changes to a status not sent yet; null when they took them all back. */
export async function keepOwnDraft(
  who: { tutorUserId: string; studentUserId: string },
  id: string,
  draft: OwnDraft | null
): Promise<boolean> {
  const { data, error } = await db()
    .from("tutor_own_sessions")
    .update({ status_draft: draft })
    .eq("id", id)
    .eq("tutor_user_id", who.tutorUserId)
    .eq("student_user_id", who.studentUserId)
    .is("canceled_at", null)
    .is("status_sent_at", null)
    .select("id");
  return !error && (data ?? []).length > 0;
}

/** Whether Karman has emailed this one already: it never goes twice. */
export async function ownStatusEmailed(tutorUserId: string, id: string): Promise<boolean> {
  return (await keptStatuses(tutorUserId, [id])).get(id)?.went?.how === "karman";
}

/** It went out: the first time is its time, and the words are the ones the parents have. One copied or opened in
 *  the tutor's own email and then sent from here was sent from here. */
export async function markOwnStatusSent(
  tutorUserId: string,
  id: string,
  text: string,
  how: SentHow
): Promise<void> {
  const row = () => db().from("tutor_own_sessions");
  await row()
    .update({ status_sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tutor_user_id", tutorUserId)
    .is("status_sent_at", null);
  await row()
    .update({ status_sent_text: text, status_sent_how: how, status_draft: null })
    .eq("id", id)
    .eq("tutor_user_id", tutorUserId)
    .or("status_sent_how.is.null,status_sent_how.neq.karman");
}

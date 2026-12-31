// What is kept of an outside tutor's status, on its session (tutor_own_sessions): the tutor's changes until it is
// sent, then the words that went out and how. Server only; a caller here has already been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { homeworkIn } from "./status";
import type { DraftMark, OwnDraft, OwnSent, SentHow } from "./types";

const db = () => createAdminClient() as unknown as SupabaseClient;

interface Row {
  id: string;
  status_draft?: OwnDraft | null;
  status_sent_at: string | null;
  status_sent_text?: string | null;
  status_sent_how?: SentHow | null;
}
interface Who {
  tutorUserId: string;
  studentUserId: string;
}

/** Postgres: no such column. */
const NO_COLUMN = "42703";

/** By session. Throws when it can't be read: a status that went out would open as one to send, and the tutor's own
 *  words would be missing. Before its columns are in the database (20261231163000_own_status_kept.sql) nothing is
 *  kept, and only when each one went is known. */
export async function keptStatuses(
  tutorUserId: string,
  ids: readonly string[]
): Promise<Map<string, { draft: OwnDraft | null; went: OwnSent | null }>> {
  if (ids.length === 0) return new Map();
  const read = (columns: string) =>
    db()
      .from("tutor_own_sessions")
      .select(columns)
      .eq("tutor_user_id", tutorUserId)
      .in("id", [...ids]);
  let got = await read("id, status_draft, status_sent_at, status_sent_text, status_sent_how");
  if (got.error?.code === NO_COLUMN) got = await read("id, status_sent_at");
  if (got.error) throw new Error(`own statuses: ${got.error.message}`);
  return new Map(
    ((got.data ?? []) as unknown as Row[]).map((r) => [
      r.id,
      {
        draft: r.status_draft ?? null,
        went: r.status_sent_at
          ? {
              at: r.status_sent_at,
              text: r.status_sent_text ?? null,
              how: r.status_sent_how ?? null,
            }
          : null,
      },
    ])
  );
}

/** Keeps the tutor's changes to a status not sent yet; words of null when they took them all back. Only over what the
 *  page has seen: its own last save, the one it opened with (`seen`), or none. Else the words saved since, by
 *  another page, are answered and stay. */
export async function keepOwnDraft(
  who: Who,
  id: string,
  words: { text: string | null; homework: string[] | null },
  mark: DraftMark,
  seen: DraftMark | null
): Promise<"kept" | "sent" | "failed" | { newer: OwnDraft }> {
  const none = words.text === null && words.homework === null;
  const write = () =>
    db()
      .from("tutor_own_sessions")
      .update({ status_draft: none ? null : { ...words, ...mark } })
      .eq("id", id)
      .eq("tutor_user_id", who.tutorUserId)
      .eq("student_user_id", who.studentUserId)
      .is("canceled_at", null)
      .is("status_sent_at", null);
  // each is one step in the database, so nothing saved between two of them is written over
  const tries = [
    () => write().eq("status_draft->>by", mark.by),
    () => write().is("status_draft", null),
    ...(seen
      ? [() => write().eq("status_draft->>by", seen.by).eq("status_draft->>n", String(seen.n))]
      : []),
  ];
  for (const one of tries) {
    const { data, error } = await one().select("id");
    if (error) return "failed";
    if ((data ?? []).length > 0) return "kept";
  }
  const now = await keptStatuses(who.tutorUserId, [id]).then(
    (all) => all.get(id),
    () => undefined
  );
  if (now?.went) return "sent";
  return now?.draft ? { newer: now.draft } : "failed";
}

/** Whether Karman has emailed this one already: it never goes twice. Throws when it can't be read. */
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

/** One copied, or opened in the tutor's own email, that they never sent: it is one to send again, with its words as
 *  they were. The homework it named is set already, and is not picked anew. One Karman emailed stays sent. */
export async function reopenOwnStatus(who: Who, id: string, mark: DraftMark): Promise<boolean> {
  const went = (await keptStatuses(who.tutorUserId, [id])).get(id)?.went;
  if (!went?.text || (went.how !== "mail" && went.how !== "copy")) return false;
  const draft: OwnDraft = { text: went.text, homework: homeworkIn(went.text) ?? [], ...mark };
  const { data, error } = await db()
    .from("tutor_own_sessions")
    .update({
      status_sent_at: null,
      status_sent_text: null,
      status_sent_how: null,
      status_draft: draft,
    })
    .eq("id", id)
    .eq("tutor_user_id", who.tutorUserId)
    .eq("student_user_id", who.studentUserId)
    .in("status_sent_how", ["mail", "copy"])
    .select("id");
  if (error || !data?.length) return false;
  // the parents were not told it, so the student's page doesn't say they were
  const notes = () => db().from("parent_session_notes");
  const { data: note } = await notes()
    .select("id")
    .eq("tutor_user_id", who.tutorUserId)
    .eq("student_user_id", who.studentUserId)
    .eq("body", went.text)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (note)
    await notes()
      .delete()
      .eq("id", (note as { id: string }).id);
  return true;
}

// What is kept of an outside tutor's status, on its session (tutor_own_sessions): the tutor's changes until it is
// sent, then the words that went out and how. Server only; a caller here has already been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { rowId } from "./give";
import { homeworkIn } from "./status";
import type { DraftMark, OwnDraft, OwnSent, SentHow } from "./types";

const db = () => createAdminClient() as unknown as SupabaseClient;

interface Row {
  id: string;
  status_draft?: OwnDraft | null;
  status_sent_at: string | null;
  status_sent_text?: string | null;
  status_sent_how?: SentHow | null;
  no_show_at?: string | null;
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
        // all taken back: only which save it was is kept
        draft:
          (r.status_draft?.text ?? r.status_draft?.homework ?? r.status_draft?.at ?? null) !== null
            ? r.status_draft!
            : null,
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
 *  page has seen: an earlier save of its own, the one it opened with (`seen`), or none. Else the words saved since, by
 *  another page, are answered and stay; one that has gone is answered with what went, and one marked as missed is not
 *  kept: it has no status. */
export async function keepOwnDraft(
  who: Who,
  id: string,
  words: Pick<OwnDraft, "text" | "homework" | "next" | "at">,
  mark: DraftMark,
  seen: DraftMark | null
): Promise<"kept" | "failed" | "missed" | { newer: OwnDraft } | { sent: OwnSent }> {
  const write = () =>
    db()
      .from("tutor_own_sessions")
      .update({ status_draft: { ...words, ...mark } })
      .eq("id", id)
      .eq("tutor_user_id", who.tutorUserId)
      .eq("student_user_id", who.studentUserId)
      .is("canceled_at", null)
      .is("no_show_at", null)
      .is("status_sent_at", null);
  // each is one step in the database, so nothing saved between two of them is written over
  const tries = [
    // two saves of one page can arrive in the wrong order
    () => write().eq("status_draft->>by", mark.by).lt("status_draft->n", mark.n),
    () => write().is("status_draft", null),
    // another page took all of its words back
    () =>
      write()
        .is("status_draft->>text", null)
        .is("status_draft->>homework", null)
        .is("status_draft->>at", null)
        .neq("status_draft->>by", mark.by),
    ...(seen
      ? [() => write().eq("status_draft->>by", seen.by).eq("status_draft->>n", String(seen.n))]
      : []),
  ];
  for (const one of tries) {
    const { data, error } = await one().select("id");
    if (error) return "failed";
    if ((data ?? []).length > 0) return "kept";
  }
  const { data, error } = await db()
    .from("tutor_own_sessions")
    .select("id, status_draft, status_sent_at, status_sent_text, status_sent_how, no_show_at")
    .eq("id", id)
    .eq("tutor_user_id", who.tutorUserId)
    .maybeSingle();
  const now = data as Row | null;
  if (error || !now) return "failed";
  if (now.status_sent_at)
    return {
      sent: {
        at: now.status_sent_at,
        text: now.status_sent_text ?? null,
        how: now.status_sent_how ?? null,
      },
    };
  if (now.no_show_at) return "missed";
  if (!now.status_draft) return "failed";
  // a later save of this same page is there already
  if (now.status_draft.by !== mark.by) return { newer: now.status_draft };
  return now.status_draft.n >= mark.n ? "kept" : "failed";
}

/** Whether Karman has emailed this one already: it never goes twice. One that went, with no word of how, counts as
 *  emailed. "missed": marked as missed since, so it has no status to send. Throws when it can't be read, and when it is no session of this tutor with this student. */
export async function ownStatusEmailed(who: Who, id: string): Promise<boolean | "missed"> {
  const [kept, theirs] = await Promise.all([
    keptStatuses(who.tutorUserId, [id]),
    db()
      .from("tutor_own_sessions")
      .select("id, no_show_at")
      .eq("id", id)
      .eq("tutor_user_id", who.tutorUserId)
      .eq("student_user_id", who.studentUserId)
      .maybeSingle(),
  ]);
  if (theirs.error || !theirs.data) throw new Error("own status: not a session with this student");
  const went = kept.get(id)?.went;
  if (went && went.how !== "mail" && went.how !== "copy") return true;
  return (theirs.data as Pick<Row, "no_show_at">).no_show_at ? "missed" : false;
}

/** It went out: its time, and the words the parents have. One copied or opened in the tutor's own email and then
 *  sent from here was sent from here, and then; one emailed stays as it went. With no words, it
 *  went and they are not known: the tutor's own stay. False when nothing was marked. */
export async function markOwnStatusSent(
  tutorUserId: string,
  id: string,
  text: string | null,
  how: SentHow
): Promise<boolean> {
  const mark = (at: object) =>
    db()
      .from("tutor_own_sessions")
      .update({
        ...at,
        status_sent_text: text,
        status_sent_how: how,
        // marked as missed while it was going out: the parents have it, so the session stands
        no_show_at: null,
        ...(text === null ? {} : { status_draft: null }),
      })
      .eq("id", id)
      .eq("tutor_user_id", tutorUserId);
  const first = await mark({ status_sent_at: new Date().toISOString() })
    .is("status_sent_at", null)
    .select("id");
  if (first.error) return false;
  if (first.data?.length) return true;
  const again = await (
    how === "karman"
      ? mark(text === null ? {} : { status_sent_at: new Date().toISOString() }).or(
          "status_sent_how.is.null,status_sent_how.neq.karman,status_sent_text.is.null"
        )
      : mark({}).in("status_sent_how", ["mail", "copy"])
  ).select("id");
  return !again.error && !!again.data?.length;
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
  await untold(who, went.text, id);
  return true;
}

/** The id of the note the parents have of it: one for each session, whatever its words become, and one for the same
 *  letter about no session. Two sessions with the same words have a note each. */
export const noteId = (who: Who, text: string, id: string | undefined): string =>
  rowId(["own-status", ...(id ? [id] : [who.tutorUserId, who.studentUserId, text])]);

/** The parents were not told these words after all, so the student's page doesn't say they were. */
export async function untold(who: Who, text: string, id?: string): Promise<boolean> {
  const notes = () => db().from("parent_session_notes");
  const own = await notes()
    .delete()
    .eq("id", noteId(who, text, id))
    .select("id");
  if (own.error) return false;
  if (own.data?.length) return true;
  const { data, error } = await notes()
    .select("id")
    .eq("tutor_user_id", who.tutorUserId)
    .eq("student_user_id", who.studentUserId)
    .eq("body", text)
    .order("created_at", { ascending: false });
  if (error) return false;
  // one from before notes had an id of their own; any other is of another session, or a letter
  const old = (data as { id: string }[]).find((n) => n.id[14] !== "5");
  if (!old) return true;
  const gone = await notes().delete().eq("id", old.id);
  return !gone.error;
}

/** One that went from Karman: about a session, or a letter about none, which is kept as the parents' note alone. */
export interface GoneStatus {
  kind: "session" | "letter";
  id: string;
  at: string;
  text: string;
}

/** The status as it went out, or null when there is none such. Throws when it can't be read. */
export async function goneStatus(
  who: Who,
  which: { sessionId: string } | { text: string }
): Promise<GoneStatus | null> {
  if ("sessionId" in which) {
    if ((await ownStatusEmailed(who, which.sessionId)) !== true) return null;
    const went = (await keptStatuses(who.tutorUserId, [which.sessionId])).get(
      which.sessionId
    )?.went;
    return went?.text
      ? { kind: "session", id: which.sessionId, at: went.at, text: went.text }
      : null;
  }
  const { data, error } = await db()
    .from("parent_session_notes")
    .select("id, body, created_at")
    .eq("tutor_user_id", who.tutorUserId)
    .eq("student_user_id", who.studentUserId)
    .eq("body", which.text)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`own status: ${error.message}`);
  const note = data as { id: string; body: string; created_at: string } | null;
  return note && { kind: "letter", id: note.id, at: note.created_at, text: note.body };
}

/** It went again just now: that is when the parents got it. A letter's only record is the parents' note, which stays on
 *  the day it was written: their report is made from it. */
export async function sentAgain(who: Who, went: GoneStatus, at: string): Promise<boolean> {
  if (went.kind === "letter") return true;
  const { error } = await db()
    .from("tutor_own_sessions")
    .update({ status_sent_at: at })
    .eq("id", went.id)
    .eq("tutor_user_id", who.tutorUserId)
    .eq("student_user_id", who.studentUserId);
  return !error;
}

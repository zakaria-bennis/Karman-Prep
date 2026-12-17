import "server-only";

// Reading and writing the Page Studio's tables (supabase/migrations/20261216210000_page_studio.sql).
// Server only, behind the admin check in src/app/studio/actions.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { NoteStatus } from "./schemas";
import { NOTE_COLUMNS, insertMessage, readNotes, toNote, updateNotes, type NoteRow } from "./rows";
import type { PageMark, StudioAccount, StudioMessage, StudioNote } from "./types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Notes (oldest first) with their messages. Dropped notes are left out unless asked for. */
export const listNotes = (
  opts: { statuses?: NoteStatus[]; ids?: string[]; authorId?: string } = {}
): Promise<StudioNote[]> => readNotes(db(), opts);

/** Who wrote a note and where it stands, found by the browser's key or by id. */
export async function noteOwner(
  by: { clientKey: string } | { id: string }
): Promise<{ id: string; authorId: string | null; status: NoteStatus } | null> {
  const q = db().from("page_review_notes").select("id, author_id, status");
  const { data, error } = await (
    "clientKey" in by ? q.eq("client_key", by.clientKey) : q.eq("id", by.id)
  ).maybeSingle();
  if (error) throw new Error(`note read failed: ${error.message}`);
  const r = data as { id: string; author_id: string | null; status: NoteStatus } | null;
  return r ? { id: r.id, authorId: r.author_id, status: r.status } : null;
}

/** One note by id, with its messages. */
export async function noteById(id: string): Promise<StudioNote | null> {
  const [note] = await readNotes(db(), {
    ids: [id],
    statuses: ["draft", "sent", "question", "working", "in_pr", "done", "dismissed"],
  });
  return note ?? null;
}

/** A note with this browser key is already saved (a save sent twice). */
export class DuplicateNote extends Error {}

export async function insertNote(row: Record<string, unknown>): Promise<StudioNote> {
  const { data, error } = await db()
    .from("page_review_notes")
    .insert(row)
    .select(NOTE_COLUMNS)
    .single();
  if (error?.code === "23505") throw new DuplicateNote(error.message);
  if (error) throw new Error(`note save failed: ${error.message}`);
  return toNote(data as NoteRow, []);
}

export const patchNotes = (
  ids: string[],
  patch: Record<string, unknown>,
  onlyStatuses?: NoteStatus[]
) => updateNotes(db(), ids, patch, onlyStatuses);

export async function noteStatus(id: string): Promise<NoteStatus | null> {
  const { data } = await db().from("page_review_notes").select("status").eq("id", id).maybeSingle();
  return ((data as { status?: NoteStatus } | null)?.status ?? null) as NoteStatus | null;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await db().from("page_review_notes").delete().eq("id", id);
  if (error) throw new Error(`note delete failed: ${error.message}`);
}

export const addMessage = (noteId: string, author: StudioMessage["author"], body: string) =>
  insertMessage(db(), noteId, author, body);

export async function listMarks(): Promise<Record<string, PageMark>> {
  const { data, error } = await db().from("page_review_marks").select("page_key, mark");
  if (error) throw new Error(`marks read failed: ${error.message}`);
  return Object.fromEntries(
    ((data ?? []) as { page_key: string; mark: PageMark }[]).map((r) => [r.page_key, r.mark])
  );
}

export async function setMark(pageKey: string, mark: PageMark | null): Promise<void> {
  const q = mark
    ? db()
        .from("page_review_marks")
        .upsert(
          { page_key: pageKey, mark, updated_at: new Date().toISOString() },
          { onConflict: "page_key" }
        )
    : db().from("page_review_marks").delete().eq("page_key", pageKey);
  const { error } = await q;
  if (error) throw new Error(`mark save failed: ${error.message}`);
}

const VIEWABLE = ["student", "parent", "tutor", "affiliate_tutor"] as const;

/** The fixed sample accounts (scripts/seed-dev.mjs): the only accounts the studio views as
 *  (founder's coordinator, 2026-12-16). The admin console's own View as is not limited by this. */
export function isSampleAccount(clerkId: string | null | undefined): boolean {
  return typeof clerkId === "string" && clerkId.startsWith("dev_seed_");
}

/** How many notes one person has written since a time (the helper's daily limit). */
export async function notesSince(authorId: string, sinceIso: string): Promise<number> {
  const { count, error } = await db()
    .from("page_review_notes")
    .select("id", { count: "exact", head: true })
    .eq("author_id", authorId)
    .gte("created_at", sinceIso);
  if (error) throw new Error(`notes count failed: ${error.message}`);
  return count ?? 0;
}

/**
 * True when a sample account shares a family, a tutor, a booking, a cohort or a school with an account
 * that is not a sample (page_studio_linked_to_real, 20261216210000_page_studio.sql): viewing as it
 * would show a real person. A failed read counts as linked, so the studio refuses rather than risks it.
 */
export async function linkedToRealAccount(userId: string): Promise<boolean> {
  const { data, error } = await db().rpc("page_studio_linked_to_real", { p_user: userId });
  if (error) return true;
  return data !== false;
}

/** People the studio can view the site as: the fixed sample accounts only, never an admin, and
 *  never a sample linked to a real account. */
export async function listAccounts(): Promise<StudioAccount[]> {
  const { data, error } = await db()
    .from("users")
    .select("id, clerk_id, role, first_name, last_name, email, created_at")
    .in("role", VIEWABLE as unknown as string[])
    .like("clerk_id", "dev\\_seed\\_%")
    .order("created_at", { ascending: false })
    .limit(400);
  if (error) throw new Error(`accounts read failed: ${error.message}`);
  type Row = {
    id: string;
    clerk_id: string;
    role: StudioAccount["role"];
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  };
  const samples = ((data ?? []) as Row[]).filter((r) => isSampleAccount(r.clerk_id));
  const linked = await Promise.all(samples.map((r) => linkedToRealAccount(r.id)));
  return samples
    .filter((_, i) => !linked[i])
    .map((r) => ({
      userId: r.id,
      role: r.role,
      name: [r.first_name, r.last_name].filter(Boolean).join(" ") || r.email || "No name",
      detail: r.email ?? "",
      sample: true,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function accountName(
  userId: string
): Promise<{ name: string; role: string; clerkId: string } | null> {
  const { data } = await db()
    .from("users")
    .select("clerk_id, first_name, last_name, email, role")
    .eq("id", userId)
    .maybeSingle();
  const r = data as {
    clerk_id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    role: string;
  } | null;
  if (!r) return null;
  return {
    name: [r.first_name, r.last_name].filter(Boolean).join(" ") || r.email || "No name",
    role: r.role,
    clerkId: r.clerk_id,
  };
}

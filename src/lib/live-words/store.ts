import "server-only";

// Writing the live words (migration 20261217120000_site_word_overrides.sql), for the studio's
// actions only (src/app/studio/live-words-actions.ts). Visitors' pages read through ./load.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeAuth } from "@/lib/auth/dev-auth";
import { activeHelperByUserId } from "@/lib/page-studio/access";
import { createAdminClient } from "@/lib/supabase/server";
import type { LiveChange, Slot } from "./slots";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type WhoCanPutLive = "admin" | "helpers";

/** Who may put words live. Anything unreadable counts as "admin": the founder only. */
export async function whoCanPutLive(): Promise<WhoCanPutLive> {
  try {
    const { data, error } = await db()
      .from("site_word_settings")
      .select("value")
      .eq("key", "who_can_put_live")
      .maybeSingle();
    return !error && (data as { value?: string } | null)?.value === "helpers" ? "helpers" : "admin";
  } catch {
    return "admin";
  }
}

/** Saves the setting, and records who changed it and when (site_word_settings_log). */
export async function saveWhoCanPutLive(value: WhoCanPutLive, by: string): Promise<void> {
  const at = new Date().toISOString();
  const { error } = await db().from("site_word_settings").upsert({
    key: "who_can_put_live",
    value,
    updated_by: by,
    updated_at: at,
  });
  if (error) throw new Error(`setting save failed: ${error.message}`);
  const log = await db()
    .from("site_word_settings_log")
    .insert({ key: "who_can_put_live", value, changed_by: by, changed_at: at });
  if (log.error) throw new Error(`setting log failed: ${log.error.message}`);
}

export type Caller =
  | { ok: true; userId: string; role: "admin" | "helper" }
  | { ok: false; reason: string };

/**
 * The signed-in person, if they may put words live: an admin always; a helper (an account with a
 * live Page Studio invite, page_studio_helpers; their users.role stays what it was) only while the
 * setting says "Helpers too". The real account from the database, never the View as lens.
 */
export async function wordsCaller(): Promise<Caller> {
  const { userId: clerkId } = await safeAuth();
  if (!clerkId) return { ok: false, reason: "Sign in to put words live." };
  const { data } = await db()
    .from("users")
    .select("id, role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const me = data as { id: string; role: string } | null;
  if (me?.role === "admin") return { ok: true, userId: me.id, role: "admin" };
  const helper = me ? await activeHelperByUserId(me.id).catch(() => null) : null;
  if (me && helper) {
    if ((await whoCanPutLive()) === "helpers") return { ok: true, userId: me.id, role: "helper" };
    return { ok: false, reason: "Only the founder can put words live right now." };
  }
  return { ok: false, reason: "Only the founder can put words live." };
}

export interface WordsNote {
  id: string;
  authorId: string | null;
  authorName: string;
  kind: string;
  pagePath: string;
  oldText: string | null;
  newText: string | null;
}

export async function readWordsNote(id: string): Promise<WordsNote | null> {
  const { data, error } = await db()
    .from("page_review_notes")
    .select("id, author_id, author_name, kind, page_path, old_text, new_text")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`note read failed: ${error.message}`);
  const r = data as {
    id: string;
    author_id: string | null;
    author_name: string | null;
    kind: string;
    page_path: string;
    old_text: string | null;
    new_text: string | null;
  } | null;
  return r
    ? {
        id: r.id,
        authorId: r.author_id ?? null,
        authorName: r.author_name ?? "",
        kind: r.kind,
        pagePath: r.page_path,
        oldText: r.old_text,
        newText: r.new_text,
      }
    : null;
}

/** Every live change, read fresh (no snapshot): the actions decide on what is live right now. */
export async function readLiveChanges(): Promise<LiveChange[]> {
  const { data, error } = await db()
    .from("site_word_overrides")
    .select("id, section, label, item, part, code_text, new_text")
    .eq("status", "live")
    .limit(500);
  if (error) throw new Error(`live words read failed: ${error.message}`);
  type Row = {
    id: string;
    section: number;
    label: string;
    item: number;
    part: number;
    code_text: string;
    new_text: string;
  };
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    section: r.section,
    label: r.label,
    item: r.item,
    part: r.part,
    codeText: r.code_text,
    newText: r.new_text,
  }));
}

/** Changes whose written words changed in the code since: the code's words win. */
export async function markOutOfDate(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const { error } = await db()
    .from("site_word_overrides")
    .update({ status: "out_of_date", ended_at: new Date().toISOString() })
    .in("id", ids)
    .eq("status", "live");
  if (error) console.error("[live words] marking out of date failed:", error.message);
}

export async function putLive(input: {
  slot: Slot;
  newText: string;
  replacedText: string;
  codeText: string;
  noteId: string;
  pagePath: string;
  authorId: string;
}): Promise<string> {
  const { data, error } = await db().rpc("put_site_words_live", {
    p_section: input.slot.section,
    p_label: input.slot.label,
    p_item: input.slot.item,
    p_part: input.slot.part,
    p_new_text: input.newText,
    p_replaced_text: input.replacedText,
    p_code_text: input.codeText,
    p_note_id: input.noteId,
    p_page_path: input.pagePath,
    p_author: input.authorId,
  });
  if (error || typeof data !== "string") throw new Error(`put live failed: ${error?.message}`);
  return data;
}

/** "ok", or "not_live" when the change isn't live any more. */
export async function undoLive(id: string, by: string): Promise<"ok" | "not_live"> {
  const { data, error } = await db().rpc("undo_site_words", { p_id: id, p_by: by });
  if (error) throw new Error(`undo failed: ${error.message}`);
  return data === "ok" ? "ok" : "not_live";
}

/** Takes every change one person has live off the site, in one database step (removing a helper).
 *  Returns how many changes were undone. */
export async function takeOffAuthorWords(authorId: string, by: string): Promise<number> {
  const { data, error } = await db().rpc("take_off_author_words", { p_author: authorId, p_by: by });
  if (error) throw new Error(`take off failed: ${error.message}`);
  return typeof data === "number" ? data : 0;
}

/** The live change of each of these notes (note id -> change id), for the studio's screen. */
export async function liveForNotes(noteIds: string[]): Promise<Record<string, string>> {
  if (!noteIds.length) return {};
  try {
    const { data, error } = await db()
      .from("site_word_overrides")
      .select("id, note_id")
      .eq("status", "live")
      .in("note_id", noteIds.slice(0, 500));
    if (error) return {};
    const out: Record<string, string> = {};
    for (const r of (data ?? []) as { id: string; note_id: string | null }[])
      if (r.note_id) out[r.note_id] = r.id;
    return out;
  } catch {
    return {};
  }
}

/** Who put a change live, so a helper undoes only their own. */
export async function changeAuthor(id: string): Promise<string | null> {
  const { data } = await db()
    .from("site_word_overrides")
    .select("author_id")
    .eq("id", id)
    .maybeSingle();
  return (data as { author_id?: string | null } | null)?.author_id ?? null;
}

/** Where a change to this section shows, so those pages can be refreshed. */
export async function pageOfChange(id: string): Promise<number | null> {
  const { data } = await db()
    .from("site_word_overrides")
    .select("section")
    .eq("id", id)
    .maybeSingle();
  return (data as { section?: number } | null)?.section ?? null;
}

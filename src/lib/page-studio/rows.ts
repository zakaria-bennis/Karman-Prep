// The Page Studio's notes as stored (supabase/migrations/20261216210000_page_studio.sql), shared by
// the studio's server code and the `npm run studio` command that Claude runs. Both pass in their own
// service-role client; nothing here reads keys.
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll, readAllOf, readByIds } from "@/lib/db/read-all";
import type { NoteStatus } from "./schemas";
import { safeOneLine, safeSitePath } from "./site-path";
import type { StudioMessage, StudioNote } from "./types";

export const NOTE_COLUMNS =
  "id, created_at, author_id, author_name, client_key, page_key, page_path, persona, viewport, kind, category, selector, element_label, element_text, old_text, new_text, body, status, pr_url, sent_at";

export type NoteRow = {
  id: string;
  created_at: string;
  author_id: string | null;
  author_name: string;
  client_key: string | null;
  page_key: string;
  page_path: string;
  persona: string;
  viewport: string;
  kind: StudioNote["kind"];
  category: StudioNote["category"];
  selector: string;
  element_label: string;
  element_text: string;
  old_text: string | null;
  new_text: string | null;
  body: string;
  status: NoteStatus;
  pr_url: string | null;
  sent_at: string | null;
};

type MessageRow = {
  id: string;
  note_id: string;
  author: StudioMessage["author"];
  body: string;
  created_at: string;
};

export function toNote(r: NoteRow, messages: StudioMessage[], byHelper = false): StudioNote {
  return {
    id: r.id,
    createdAt: r.created_at,
    authorName: r.author_name ?? "",
    byHelper,
    clientKey: r.client_key ?? null,
    pageKey: r.page_key,
    pagePath: safeSitePath(r.page_path),
    persona: safeOneLine(r.persona),
    viewport: r.viewport,
    kind: r.kind,
    category: r.category,
    selector: r.selector,
    elementLabel: r.element_label,
    elementText: r.element_text,
    oldText: r.old_text,
    newText: r.new_text,
    body: r.body,
    status: r.status,
    prUrl: r.pr_url,
    sentAt: r.sent_at,
    messages,
  };
}

/** Notes (oldest first) with their messages. Dropped notes are left out unless asked for. */
export async function readNotes(
  db: SupabaseClient,
  opts: { statuses?: NoteStatus[]; ids?: string[]; authorId?: string } = {}
): Promise<StudioNote[]> {
  const page = (ids?: string[]) => (from: number, to: number) => {
    let q = db.from("page_review_notes").select(NOTE_COLUMNS);
    if (opts.statuses) q = q.in("status", opts.statuses);
    else q = q.neq("status", "dismissed");
    if (ids) q = q.in("id", ids);
    if (opts.authorId) q = q.eq("author_id", opts.authorId);
    return q.order("created_at", { ascending: true }).order("id").range(from, to);
  };
  const rows = (
    opts.ids
      ? await readByIds(opts.ids, (some) => readAll<NoteRow>(page(some)))
      : await readAll<NoteRow>(page())
  ).sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (!rows.length) return [];
  const msgs = await readAllOf<MessageRow>(
    rows.map((r) => r.id),
    (some, from, to) =>
      db
        .from("page_review_messages")
        .select("id, note_id, author, body, created_at")
        .in("note_id", some)
        .order("created_at", { ascending: true })
        .order("id")
        .range(from, to)
  );
  const byNote = new Map<string, StudioMessage[]>();
  for (const m of msgs) {
    const list = byNote.get(m.note_id) ?? [];
    list.push({ id: m.id, author: m.author, body: m.body, createdAt: m.created_at });
    byNote.set(m.note_id, list);
  }
  // who of the authors is (or was) a helper: their words go to Claude as quoted text (digest.ts)
  const authors = [...new Set(rows.map((r) => r.author_id).filter((a): a is string => Boolean(a)))];
  const helpers = new Set<string>();
  if (authors.length) {
    const { data: h, error: hErr } = await db
      .from("page_studio_helpers")
      .select("user_id")
      .in("user_id", authors);
    if (hErr) throw new Error(`helpers read failed: ${hErr.message}`);
    for (const x of (h ?? []) as { user_id: string }[]) helpers.add(x.user_id);
  }
  return rows.map((r) =>
    toNote(r, byNote.get(r.id) ?? [], Boolean(r.author_id && helpers.has(r.author_id)))
  );
}

/** Changes the given notes (only those in `onlyStatuses`, when given) and returns the ids changed. */
export async function updateNotes(
  db: SupabaseClient,
  ids: string[],
  patch: Record<string, unknown>,
  onlyStatuses?: NoteStatus[]
): Promise<string[]> {
  const updated_at = new Date().toISOString();
  const changed = await readByIds(ids, async (some) => {
    let q = db
      .from("page_review_notes")
      .update({ ...patch, updated_at })
      .in("id", some);
    if (onlyStatuses) q = q.in("status", onlyStatuses);
    const { data, error } = await q.select("id");
    if (error) throw new Error(`note update failed: ${error.message}`);
    return (data ?? []) as { id: string }[];
  });
  return changed.map((r) => r.id);
}

export async function insertMessage(
  db: SupabaseClient,
  noteId: string,
  author: StudioMessage["author"],
  body: string
): Promise<void> {
  const { error } = await db.from("page_review_messages").insert({ note_id: noteId, author, body });
  if (error) throw new Error(`message save failed: ${error.message}`);
}

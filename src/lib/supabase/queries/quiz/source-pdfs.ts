// ============================================================
// source-pdfs — fetch the list of distinct source_pdf values in
// the bank, for the admin "filter by file" dropdown.
//
// Lifted into its own file because multiple admin pages
// (inspect, review, preview, rejected) all need the same list +
// counts. The database hands back 1,000 rows at most and the bank
// holds tens of thousands, so the names are walked in order: a file
// that does not end inside a page is counted by the database and
// skipped over, and its rows are never read.
// ============================================================

import { PAGE } from "@/lib/db/read-all";
import { createAdminClient } from "@/lib/supabase/server";

export interface SourcePdfRow {
  /** The source_pdf filename, e.g. "202406asiav2.pdf". */
  source_pdf: string;
  /** How many active (non-archived) questions came from this PDF. */
  active_count: number;
  /** How many archived questions came from this PDF. */
  archived_count: number;
  /** When the most recent row from this PDF was inserted (for sort). */
  most_recent: string;
}

/**
 * Distinct source_pdf list with per-PDF active + archived counts.
 *
 * Returns sorted by most_recent DESC so newly-imported PDFs
 * surface first in the dropdown.
 *
 * @param opts.includeArchived  When false, omits PDFs whose
 *   active_count is 0. Used by pages that don't show archived
 *   rows in the first place.
 */
export async function fetchSourcePdfList(
  opts: { includeArchived?: boolean } = {}
): Promise<SourcePdfRow[]> {
  const { includeArchived = true } = opts;
  const db = createAdminClient();
  const files = new Map<string, SourcePdfRow>();
  let after: string | null = null;
  for (;;) {
    let query = db
      .from("quiz_questions")
      .select("source_pdf, archived_at, created_at")
      .not("source_pdf", "is", null);
    if (after !== null) query = query.gt("source_pdf", after);
    const { data, error } = await query.order("source_pdf", { ascending: true }).limit(PAGE);
    if (error) throw error;
    const rows = data ?? [];
    for (const row of rows) {
      if (!row.source_pdf) continue;
      const file = files.get(row.source_pdf) ?? {
        source_pdf: row.source_pdf,
        active_count: 0,
        archived_count: 0,
        most_recent: "",
      };
      if (row.archived_at) file.archived_count++;
      else file.active_count++;
      if ((row.created_at ?? "") > file.most_recent) file.most_recent = row.created_at ?? "";
      files.set(row.source_pdf, file);
    }
    const last = rows.at(-1)?.source_pdf;
    if (rows.length < PAGE || !last) break;
    // a full page may have cut its last file short
    files.set(last, await wholeFile(db, last));
    after = last;
  }

  const rows = [...files.values()].filter((r) => includeArchived || r.active_count > 0);
  return rows.sort((a, b) => b.most_recent.localeCompare(a.most_recent));
}

const KEEP_MS = 10 * 60_000;
let kept: { at: number; rows: SourcePdfRow[] } | null = null;

/** The same list, kept for ten minutes, so turning pages does not read it again each time. */
export async function sourcePdfList(): Promise<SourcePdfRow[]> {
  if (!kept || Date.now() - kept.at > KEEP_MS)
    kept = { at: Date.now(), rows: await fetchSourcePdfList() };
  return kept.rows;
}

/** One file counted by the database, without reading its rows. */
async function wholeFile(
  db: ReturnType<typeof createAdminClient>,
  name: string
): Promise<SourcePdfRow> {
  const count = () =>
    db.from("quiz_questions").select("id", { count: "exact", head: true }).eq("source_pdf", name);
  const [active, archived, newest] = await Promise.all([
    count().is("archived_at", null),
    count().not("archived_at", "is", null),
    db
      .from("quiz_questions")
      .select("created_at")
      .eq("source_pdf", name)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  const error = active.error ?? archived.error ?? newest.error;
  if (error) throw error;
  return {
    source_pdf: name,
    active_count: active.count ?? 0,
    archived_count: archived.count ?? 0,
    most_recent: newest.data?.[0]?.created_at ?? "",
  };
}

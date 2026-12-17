import "server-only";

// Reading the live words for a visitor's page (table site_word_overrides, migration
// 20261217120000_site_word_overrides.sql).
//
// Why not Next's own cache: on this site's Worker the page cache is the read-only static-assets
// cache and there is no tag cache (open-next.config.ts), so unstable_cache would miss on every visit
// (and log that it cannot write) and revalidateTag would do nothing. Only `next dev` would look as
// if it worked. So the Worker keeps the snapshot itself, in memory, per isolate:
//   - fresher than FRESH_MS: used as it is, no database call;
//   - older, up to STALE_MS: used as it is, and read again after the page is sent (after());
//   - none, or older than that: read now, for at most BUDGET_MS.
// Every read that fails, times out or comes back malformed gives the written words (an empty
// snapshot), kept for FRESH_MS so a database outage costs one capped wait per isolate, not one per
// visit. Putting words live empties the snapshot of the isolate that ran it (forgetLiveWords); every
// other isolate has the new words within FRESH_MS, and within STALE_MS at the very most.
import { after } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { EMPTY_SNAPSHOT, holdLiveWords, type LiveSnapshot } from "./request";
import type { LiveChange } from "./slots";

export const FRESH_MS = 10_000;
export const STALE_MS = 60_000;
export const BUDGET_MS = 300;

const rowSchema = z.object({
  id: z.string().uuid(),
  section: z.number().int().positive(),
  label: z.string().min(1).max(60),
  item: z.number().int().min(-1),
  part: z.number().int().min(-1),
  code_text: z.string(),
  new_text: z.string().min(1).max(2000),
});

/** The table's live rows as a snapshot. A malformed row is left out; the others still apply. */
export function toSnapshot(rows: unknown): LiveSnapshot {
  if (!Array.isArray(rows)) return EMPTY_SNAPSHOT;
  const bySection = new Map<number, LiveChange[]>();
  for (const raw of rows) {
    const r = rowSchema.safeParse(raw);
    if (!r.success) continue;
    const c: LiveChange = {
      id: r.data.id,
      section: r.data.section,
      label: r.data.label,
      item: r.data.item,
      part: r.data.part,
      codeText: r.data.code_text,
      newText: r.data.new_text,
    };
    bySection.set(c.section, [...(bySection.get(c.section) ?? []), c]);
  }
  return bySection.size ? { bySection } : EMPTY_SNAPSHOT;
}

/** One read of the table, never longer than BUDGET_MS and never throwing. */
async function readSnapshot(): Promise<LiveSnapshot> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const controller = new AbortController();
  const timeout = new Promise<LiveSnapshot>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(EMPTY_SNAPSHOT);
    }, BUDGET_MS);
  });
  const read = (async () => {
    try {
      const { data, error } = await createAdminClient()
        .from("site_word_overrides" as never)
        .select("id, section, label, item, part, code_text, new_text")
        .eq("status", "live")
        .limit(500)
        .abortSignal(controller.signal);
      if (error) {
        console.error("[live words] read failed; the written words show:", error.message);
        return EMPTY_SNAPSHOT;
      }
      return toSnapshot(data);
    } catch (e) {
      console.error("[live words] read failed; the written words show:", (e as Error)?.message);
      return EMPTY_SNAPSHOT;
    }
  })();
  try {
    return await Promise.race([read, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

let memo: { at: number; snapshot: LiveSnapshot } | null = null;
let reading: Promise<LiveSnapshot> | null = null;
/** Moves on each forgetLiveWords(), so a read that started before it is not kept. */
let generation = 0;

function refresh(): Promise<LiveSnapshot> {
  if (reading) return reading;
  const gen = generation;
  const p = readSnapshot().then((snapshot) => {
    if (gen === generation) memo = { at: Date.now(), snapshot };
    return snapshot;
  });
  reading = p;
  void p.finally(() => {
    if (reading === p) reading = null;
  });
  return p;
}

/** The snapshot to draw with now (see the rules at the top). */
export async function currentSnapshot(now = Date.now()): Promise<LiveSnapshot> {
  const age = memo ? now - memo.at : Infinity;
  if (memo && age < FRESH_MS) return memo.snapshot;
  if (memo && age < STALE_MS) {
    const stale = memo.snapshot;
    try {
      after(() => refresh());
    } catch {
      void refresh();
    }
    return stale;
  }
  return refresh();
}

/**
 * Await this at the top of a page that may show live words, before anything is drawn: every
 * section() call in the same request then shows them. Once per request (React cache).
 */
export const liveWords = cache(async (): Promise<void> => {
  holdLiveWords(await currentSnapshot());
});

/** Drop this isolate's snapshot, so its next page reads the table again. */
export function forgetLiveWords(): void {
  generation += 1;
  memo = null;
  reading = null;
}

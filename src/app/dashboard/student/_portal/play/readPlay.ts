// A portal page's opening read, through GET /api/play/state (not a server action: Next.js runs a
// page's actions one at a time, and a Start tapped behind one waited for it).
import type { PlayActionResult } from "@/app/learn/play-actions";
import type { PageReads } from "@/lib/play/server/page-reads";
import type { PlayScope, TrialScope } from "@/lib/play/types";

export async function readPlay<K extends keyof PageReads>(
  what: K,
  scope?: K extends "trial-standing" ? TrialScope : PlayScope
): Promise<PlayActionResult<PageReads[K]>> {
  const query = new URLSearchParams({ what });
  if (scope) query.set("scope", JSON.stringify(scope));
  const res = await fetch(`/api/play/state?${query}`, {
    cache: "no-store",
    credentials: "same-origin",
  });
  return (await res.json()) as PlayActionResult<PageReads[K]>;
}

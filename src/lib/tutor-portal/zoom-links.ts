// A tutor's personal Zoom link (Account, tutor_settings.zoom_link), used as the Join link for any of
// their sessions that has no meeting of its own, in all three portals (founder, 2026-11-30: "link
// their own Zoom... start sessions and join sessions"). Server only; reads with the caller's admin
// client.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** tutor users.id to their personal link, for the tutors given. */
export async function personalZoomLinks(
  db: SupabaseClient,
  tutorUserIds: readonly (string | null | undefined)[]
): Promise<Map<string, string>> {
  const ids = [...new Set(tutorUserIds.filter((x): x is string => !!x))];
  if (ids.length === 0) return new Map();
  const { data } = await db
    .from("tutor_settings")
    .select("tutor_user_id, zoom_link")
    .in("tutor_user_id", ids)
    .not("zoom_link", "is", null);
  return new Map(
    ((data ?? []) as { tutor_user_id: string; zoom_link: string }[]).map((r) => [
      r.tutor_user_id,
      r.zoom_link,
    ])
  );
}

/** One tutor's personal link, by their Clerk id. */
export async function personalZoomLinkOf(
  db: SupabaseClient,
  tutorClerkId: string
): Promise<string | null> {
  const { data } = await db.from("users").select("id").eq("clerk_id", tutorClerkId).maybeSingle();
  const id = (data as { id: string } | null)?.id;
  return id ? ((await personalZoomLinks(db, [id])).get(id) ?? null) : null;
}

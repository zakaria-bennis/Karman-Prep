// A tutor's personal Zoom link (Account, tutor_settings.zoom_link), used as the Join link for any of
// their sessions that has no meeting of its own, in all three portals (founder, 2026-11-30: "link
// their own Zoom... start sessions and join sessions"). Server only; reads with the caller's admin
// client. A read that fails is asked once more and then throws: "no link" would tell a family there is no way in.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { needed } from "./paged";

/** tutor users.id to their personal link, for the tutors given. */
export async function personalZoomLinks(
  db: SupabaseClient,
  tutorUserIds: readonly (string | null | undefined)[]
): Promise<Map<string, string>> {
  const ids = [...new Set(tutorUserIds.filter((x): x is string => !!x))];
  if (ids.length === 0) return new Map();
  const rows = await needed<{ tutor_user_id: string; zoom_link: string }>(() =>
    db
      .from("tutor_settings")
      .select("tutor_user_id, zoom_link")
      .in("tutor_user_id", ids)
      .not("zoom_link", "is", null)
  );
  return new Map(rows.map((r) => [r.tutor_user_id, r.zoom_link]));
}

/** One tutor's personal link, by their Clerk id. */
export async function personalZoomLinkOf(
  db: SupabaseClient,
  tutorClerkId: string
): Promise<string | null> {
  const [tutor] = await needed<{ id: string }>(() =>
    db.from("users").select("id").eq("clerk_id", tutorClerkId)
  );
  const id = tutor?.id;
  return id ? ((await personalZoomLinks(db, [id])).get(id) ?? null) : null;
}

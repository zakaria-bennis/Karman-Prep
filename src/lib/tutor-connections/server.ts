// Reads and checks a tutor's connections. Server only; the caller has been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { checkCalendar, tutorCalendar } from "@/lib/tutor-calendar/connection";
import type { TutorCaller } from "@/lib/tutor-portal/access";
import type { TutorCalendar } from "@/lib/tutor-portal/types";
import { zoomOpenTo } from "@/lib/tutor-portal/links";
import { checkZoom } from "@/lib/tutor-portal/zoom-check";
import { offeredCalendars, PROVIDERS } from "@/lib/tutor-calendar/sign-in";
import { appleHealth, calendarHealth, zoomHealth, type Connection, type ZoomKept } from "./health";

type Who = Pick<TutorCaller, "userId" | "kind" | "role">;

/** As last seen: two small reads and no question to anyone outside. Null when it could not be read, so nothing is
 *  said rather than something wrong. */
export async function connectionsOf(caller: Who): Promise<Connection[] | null> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const [zoom, apple, calendar] = await Promise.all([
      db
        .from("tutor_settings")
        .select(
          "zoom_connected_at, zoom_account_email, zoom_check, zoom_checked_at, zoom_unsure_at, zoom_lost_at"
        )
        .eq("tutor_user_id", caller.userId)
        .maybeSingle(),
      db
        .from("calendar_feed_tokens")
        .select("fetched_at, fetched_by")
        .eq("user_id", caller.userId)
        .maybeSingle(),
      tutorCalendar(caller),
    ]);
    if (zoom.error || apple.error) return null;
    const link = apple.data as { fetched_at: string | null; fetched_by: string | null } | null;
    return [
      // what can't be connected on this site yet isn't in the list (founder, 2026-12-30)
      ...(zoomOpenTo(caller.kind) ? [zoomHealth(zoom.data as ZoomKept | null)] : []),
      ...calendarsOf(caller, calendar),
      // an admin has no calendar of sessions behind the link
      ...(caller.role === "admin"
        ? []
        : [appleHealth(link && { fetchedAt: link.fetched_at, by: link.fetched_by })]),
    ];
  } catch {
    return null;
  }
}

/** Google and Outlook, an outside tutor's alone. One at a time: with one connected the other is not beside it. */
function calendarsOf(caller: Who, calendar: TutorCalendar | null): Connection[] {
  if (caller.kind !== "affiliate") return [];
  const linked = calendar?.linked;
  if (linked) return [calendarHealth(linked.provider, linked)];
  const offered = offeredCalendars();
  // set up here, but it could not be read: nothing is said of it
  if (offered.length > 0 && !calendar) return [];
  return PROVIDERS.filter((p) => offered.includes(p)).map((p) => calendarHealth(p, null));
}

/** Asks Zoom, Google or Microsoft now, unless they were asked less than `olderThanMs` ago, then reads again. */
export async function checkConnections(
  caller: Who,
  olderThanMs: number
): Promise<Connection[] | null> {
  await Promise.all([
    zoomOpenTo(caller.kind) ? checkZoom(caller.userId, olderThanMs) : null,
    caller.kind === "affiliate" ? checkCalendar(caller.userId, olderThanMs) : null,
  ]);
  return connectionsOf(caller);
}

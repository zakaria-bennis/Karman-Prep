// The room a tutor starts one Private session in: always the one the student and the parents are shown. That is the
// session's own meeting, else the tutor's personal link (./zoom-links.ts), and only with neither a meeting made now
// with their Zoom, which the family's pages then show too. Server only; the caller has been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dropLock, takeLock } from "@/lib/bookings/state";
import { withoutRegistrant } from "@/lib/integrations/zoom/url";
import { needed } from "./paged";
import { zoomMeeting } from "./zoom";
import { personalZoomLinks } from "./zoom-links";

type Row = {
  tutor_id: string;
  student_id: string;
  scheduled_start: string;
  scheduled_end: string;
  zoom_start_url: string | null;
  zoom_join_url: string | null;
};

/** Another press, or a move, holds the student's booking lock: looked at again this often, this many times. */
const LOOK_MS = 500;
const LOOKS = 24;

/** The address to open, or null when there is none and none could be made. Throws when it could not be read or kept:
 *  a room nobody else is shown is never opened. */
export async function startLink(
  d: SupabaseClient,
  /** users.id of who pressed: the session's tutor, or an admin. The room is always its tutor's. */
  callerUserId: string,
  bookingId: string,
  /** An admin looking on makes nothing. */
  mayMake: boolean
): Promise<string | null> {
  const own = async () => {
    const [row] = await needed<Row>(() =>
      d
        .from("bookings")
        .select(
          "tutor_id, student_id, scheduled_start, scheduled_end, zoom_start_url, zoom_join_url"
        )
        .eq("id", bookingId)
    );
    return row;
  };
  for (let look = 0; look < LOOKS; look++) {
    if (look) await new Promise((r) => setTimeout(r, LOOK_MS));
    const row = await own();
    if (!row) return null;
    const shown =
      row.zoom_start_url ??
      withoutRegistrant(row.zoom_join_url) ??
      (await personalZoomLinks(d, [row.tutor_id])).get(row.tutor_id);
    if (shown || !mayMake) return shown ?? null;

    // one press at a time makes it, and never while the session is being moved
    const lock = await takeLock(d, row.student_id);
    if (lock === "error") throw new Error("the session could not be held");
    if (lock === "busy") continue;
    try {
      const now = await own();
      if (!now) return null;
      if (now.zoom_join_url) return withoutRegistrant(now.zoom_join_url);
      const made = await zoomMeeting(now.tutor_id, {
        topic: "Karman session",
        start: now.scheduled_start,
        minutes: Math.round(
          (Date.parse(now.scheduled_end) - Date.parse(now.scheduled_start)) / 60_000
        ),
      }).catch(() => null);
      if (!made) return null;
      await needed(() =>
        d
          .from("bookings")
          .update({ zoom_meeting_id: made.id, zoom_join_url: made.join })
          .eq("id", bookingId)
          .select("id")
      );
      // Zoom's host link works for two hours only and signs in whoever opens it, so it is used once and not kept:
      // after that the tutor starts the meeting by its join link, as its host. Nobody else is signed in as them
      return callerUserId === now.tutor_id ? made.start : made.join;
    } finally {
      await dropLock(d, row.student_id, lock);
    }
  }
  throw new Error("the session stayed held");
}

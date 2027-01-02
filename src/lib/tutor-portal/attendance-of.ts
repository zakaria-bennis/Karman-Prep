import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { allPages, chunks } from "./paged";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Who was marked at these classes: every mark, however many students and weeks there are. Throws when a
 *  part cannot be read: with marks missing, taking attendance again would write absences over as here. */
export const attendanceOf = async (sessionIds: readonly string[]) =>
  (
    await Promise.all(
      chunks(sessionIds).map((ids) =>
        allPages<{
          session_id: string;
          student_user_id: string;
          present: boolean;
          marked_at: string | null;
          /** Null for a mark made by Zoom's record (attendance/rooms.ts). */
          marked_by?: string | null;
        }>(
          (from, to) =>
            db()
              .from("class_attendance")
              .select("session_id, student_user_id, present, marked_at, marked_by")
              .in("session_id", ids)
              .order("session_id")
              .order("student_user_id")
              .range(from, to),
          { strict: true }
        )
      )
    )
  ).flat();

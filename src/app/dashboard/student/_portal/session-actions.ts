"use server";

// Whether one of the signed-in student's own sessions, past its end, was ended by its tutor: Join stays until then.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { closedForGood } from "@/lib/attendance/closed";
import { safeAuth } from "@/lib/auth/dev-auth";
import { createAdminClient } from "@/lib/supabase/server";

/** Null when it could not be told. */
export async function sessionEnded(bookingId: string): Promise<boolean | null> {
  const { userId } = await safeAuth();
  if (!userId || !z.string().uuid().safeParse(bookingId).success) return null;
  const d = createAdminClient() as unknown as SupabaseClient;
  const { data } = await d
    .from("bookings")
    .select("id, student:users!bookings_student_id_fkey(clerk_id)")
    .eq("id", bookingId)
    .maybeSingle();
  const student = (data as { student: { clerk_id: string } | null } | null)?.student;
  if (student?.clerk_id !== userId) return null;
  return closedForGood(d, { booking: bookingId }).catch(() => null);
}

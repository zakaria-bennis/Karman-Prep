"use server";
/* Opens a private session's recording: for the student, a parent linked to them, that session's tutor, or an
 * admin. Asked again each time, and each time the pass runs out. */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { recordingPass } from "./door";
import { recordingsOn } from "./rules";

const input = z.string().uuid();

export interface OpenRecording {
  parts: { src: string; seconds: number }[];
}

/** Null for anyone else, and for one that is not there. Throws when it could not be read. */
export async function openRecordingAction(raw: unknown): Promise<OpenRecording | null> {
  const id = input.safeParse(raw);
  const secret = process.env.SESSION_RECORDINGS_SECRET;
  if (!recordingsOn() || !secret || !id.success) return null;
  const { userId } = await safeAuth();
  if (!userId) return null;
  const { clerkId } = await resolveEffectiveClerkId(userId);
  const db = untypedAdmin();
  const [me, row] = await Promise.all([
    db.from("users").select("id, role").eq("clerk_id", clerkId).maybeSingle(),
    db
      .from("session_recordings")
      .select("booking_id, state, parts, delete_after")
      .eq("id", id.data)
      .maybeSingle(),
  ]);
  if (me.error || row.error) throw new Error("the recording could not be read");
  const now = Date.now();
  const r = row.data as {
    booking_id: string | null;
    state: string;
    parts: { seconds: number }[];
    delete_after: string;
  } | null;
  if (!me.data || !r?.booking_id || r.state !== "ready" || Date.parse(r.delete_after) <= now)
    return null;
  const { data: booking, error } = await db
    .from("bookings")
    .select("student_id, tutor_id, cohort_id, status")
    .eq("id", r.booking_id)
    .maybeSingle();
  if (error) throw new Error("the recording could not be read");
  if (!booking || booking.cohort_id) return null;
  const outcome = (await outcomesOf(db, [r.booking_id], true)).get(r.booking_id);
  if (shownStatus(booking.status, outcome) !== "completed") return null;
  if (!(await may(db, me.data as Me, booking as Of))) return null;
  return {
    parts: r.parts.map((p, i) => ({
      src: `/api/recordings/${recordingPass(secret, id.data, i, now)}`,
      seconds: p.seconds,
    })),
  };
}

type Me = { id: string; role: string | null };
type Of = { student_id: string; tutor_id: string };
async function may(db: ReturnType<typeof untypedAdmin>, me: Me, of: Of): Promise<boolean> {
  switch (me.role) {
    case "admin":
      return true;
    case "student":
      return me.id === of.student_id;
    case "tutor":
      return me.id === of.tutor_id;
    case "parent": {
      const { data, error } = await db
        .from("parent_student_links")
        .select("student_user_id")
        .eq("parent_user_id", me.id)
        .eq("student_user_id", of.student_id)
        .limit(1);
      if (error) throw new Error("the recording could not be read");
      return !!data?.length;
    }
    default:
      return false;
  }
}

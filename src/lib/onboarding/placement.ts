// ============================================================
// Onboarding tutor matching for Private students, called from
// /api/onboarding/submit after the questionnaire (only tutors who can be
// booked; with none, the founder is told and pairs them by hand):
//   1. load-balance: fewest active tutor_assignments first
//   2. availability filter: overlap of days and times if both set
//   3. random tiebreak among the lowest-load candidates that pass
// A Cohort student is never placed here: the founder places each
// one in a class from admin (Classes, "To place").
// ============================================================

import { createAdminClient } from "@/lib/supabase/server";

interface TutorRow {
  id: string;
  available_days: string[] | null;
  available_times: string[] | null;
}

// ─────────────────────────────────────────────────────────────
// 1:1 tutor matching for Private + Elite
// ─────────────────────────────────────────────────────────────

export interface AssignTutorInput {
  studentUuid: string;
  availableDays?: string[];
  availableTimes?: string[];
}

export interface AssignTutorResult {
  tutorUuid: string;
  /** True if the tutor was picked from a strict availability match.
   *  False means we fell back to load-only because no availability
   *  intersection existed; admin may want to manually re-pair. */
  matchedAvailability: boolean;
}

export async function assignTutorOneToOne(
  input: AssignTutorInput
): Promise<AssignTutorResult | null> {
  const supabase = createAdminClient();

  const { data: tutorRows, error: tErr } = await supabase
    .from("users")
    .select("id, available_days, available_times")
    .eq("role", "tutor")
    // only one the student can book: a calendar connected and an event to book on it
    .not("cal_connected_at", "is", null)
    .not("cal_event_type_id", "is", null);
  if (tErr) throw tErr;
  const tutors = (tutorRows ?? []) as TutorRow[];
  if (tutors.length === 0) return null;

  const { data: assignmentRows } = await supabase
    .from("tutor_assignments")
    .select("tutor_user_id")
    .is("ended_at", null);
  const loadByTutor = new Map<string, number>();
  for (const a of (assignmentRows ?? []) as Array<{ tutor_user_id: string }>) {
    loadByTutor.set(a.tutor_user_id, (loadByTutor.get(a.tutor_user_id) ?? 0) + 1);
  }

  const studentDays = input.availableDays ?? [];
  const studentTimes = input.availableTimes ?? [];

  let candidates = tutors;
  let matched = false;

  if (studentDays.length > 0 && studentTimes.length > 0) {
    candidates = tutors.filter((t) => {
      const td = t.available_days ?? [];
      const tt = t.available_times ?? [];
      // Tutor with no availability set = treat as flexible (don't filter out).
      if (td.length === 0 || tt.length === 0) return true;
      const dayOverlap = studentDays.some((d) => td.includes(d));
      const timeOverlap = studentTimes.some((t2) => tt.includes(t2));
      return dayOverlap && timeOverlap;
    });
    matched = candidates.length > 0;
    // Fall back to all tutors if no overlap.
    if (candidates.length === 0) candidates = tutors;
  }

  // Pick lowest-loaded with random tiebreak.
  const minLoad = Math.min(...candidates.map((t) => loadByTutor.get(t.id) ?? 0));
  const tied = candidates.filter((t) => (loadByTutor.get(t.id) ?? 0) === minLoad);
  const picked = tied[Math.floor(Math.random() * tied.length)];

  // Insert the active assignment row.
  const { error: insErr } = await supabase
    .from("tutor_assignments")
    .insert({ tutor_user_id: picked.id, student_user_id: input.studentUuid });
  if (insErr && !insErr.message.toLowerCase().includes("duplicate")) {
    throw insErr;
  }

  return { tutorUuid: picked.id, matchedAvailability: matched };
}

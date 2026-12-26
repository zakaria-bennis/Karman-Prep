import "server-only";
/*
 * What an answer to a student is made with, beside the question itself: the notes that still stand (a
 * mix-up they have since got over is left out) and what their own answers say about this miss. The tutor
 * under a question and the after-hours assistant both ask here. It is never a reason to be slow or not to
 * answer: what cannot be read in time is left out.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDayKey } from "@/lib/dates/calendar-days";
import { tellAnswers } from "@/lib/student-profile/telling";
import { dayKey } from "@/lib/student/streak";
import { loadPlanAnswers } from "@/lib/study-plan/answers";
import { createAdminClient } from "@/lib/supabase/server";
import { NOTE_DAYS, openNotes, tellTutor } from "./notes";
import { readNotes } from "./store";

const WAIT_MS = 2_500;

async function answersOf(clerkId: string, today: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => (timer = setTimeout(() => done(null), WAIT_MS)));
  const read = (async () => {
    const db = createAdminClient() as unknown as SupabaseClient;
    const since = `${addDayKey(today, -NOTE_DAYS)}T00:00:00Z`;
    return (await loadPlanAnswers(db, clerkId, since)).answers;
  })().catch((error: unknown) => {
    console.error("[student-memory] answers were not read:", (error as Error)?.message);
    return null;
  });
  return Promise.race([read, late]).finally(() => clearTimeout(timer));
}

export async function knownOf(
  about: {
    clerkId: string;
    userId: string | null;
    skillId: string | null;
    /** The bank's question; null for one of their own new ones, which keeps no time. */
    questionId: string | null;
    runId?: string;
  },
  now = Date.now()
): Promise<string | null> {
  const today = dayKey(now);
  const [notes, answers] = await Promise.all([
    about.userId ? readNotes(about.userId) : [],
    answersOf(about.clerkId, today),
  ]);
  const told = [
    answers && tellAnswers(answers, about),
    tellTutor(
      answers ? openNotes(notes, answers, today) : notes.filter((n) => n.kind !== "taught"),
      about.skillId
    ),
  ].filter(Boolean);
  return told.length ? told.join("\n") : null;
}
